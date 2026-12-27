"""小红书仅允许只读工具。密钥、上游会话和笔记访问令牌不写入前端状态。"""
import hashlib
import json
import os
import re
import socket
import threading
import time
from pathlib import Path
from urllib.parse import urlparse
from . import vault
from urllib.request import Request, urlopen, build_opener, ProxyHandler

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "data/cache"
local = build_opener(ProxyHandler({}))
lock = threading.Lock()
tokens = {}
user_tokens = {}


def config():
    values = {}
    path = ROOT / ".env"
    if path.exists():
        for line in path.read_text(encoding="utf-8-sig").splitlines():
            k, sep, v = line.partition("=")
            if sep and not k.strip().startswith("#"):
                values[k.strip()] = v.strip().strip("'\"")
    return {**values, **os.environ, **vault.load()}


def mcp_url():
    url = config().get("XHS_MCP_URL") or "http://127.0.0.1:18060/mcp"
    if not re.fullmatch(r"http://(127\.0\.0\.1|localhost):\d+/mcp", url):
        raise ValueError("小红书 MCP 地址仅允许本机 /mcp")
    return url


def status():
    cfg = config()
    try:
        with socket.create_connection(("127.0.0.1", urlparse(mcp_url()).port), 0.5):
            running = True
    except (ValueError, OSError):
        running = False
    return dict(web=bool(cfg.get("AMAP_WEB_KEY")), js=bool(cfg.get("AMAP_JS_KEY")
                and cfg.get("AMAP_SECURITY_CODE")), ai=bool(cfg.get("DEEPSEEK_API_KEY")),
                xhs=running)


def fetch(url, data=None, headers=None, timeout=15):
    req = Request(url, data=None if data is None else json.dumps(data).encode(),
                  headers=headers or {"Content-Type": "application/json"})
    with urlopen(req, timeout=timeout) as r:
        return json.load(r)


def cached(key, ttl, factory):
    path = CACHE / (hashlib.sha256(key.encode()).hexdigest() + ".json")
    if path.exists() and time.time() - path.stat().st_mtime < ttl:
        try:
            return json.loads(path.read_text(encoding="utf-8")), True
        except ValueError:
            pass
    result = factory()
    if result:
        CACHE.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(f".{threading.get_ident()}.tmp")
        tmp.write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
        tmp.replace(path)
    return result, False


def rpc(tool, args):
    if tool not in ("check_login_status", "search_feeds", "get_feed_detail", "user_profile", "list"):
        raise ValueError("工具未开放")
    headers = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream"}

    def send(method, params, number=None):
        payload = dict(jsonrpc="2.0", method=method, params=params)
        if number is not None:
            payload["id"] = number
        with local.open(Request(mcp_url(), json.dumps(payload).encode(), headers), timeout=135) as r:
            if r.headers.get("Mcp-Session-Id"):
                headers["Mcp-Session-Id"] = r.headers["Mcp-Session-Id"]
            if number is None:
                return
            raw = r.read().decode()
            if "text/event-stream" in r.headers.get("Content-Type", ""):
                raw = next(line[5:] for line in raw.splitlines()
                           if line.startswith("data:") and '"id"' in line)
            result = json.loads(raw)
            if "error" in result:
                raise ValueError("小红书请求失败，请检查登录状态和本地服务")
            return result["result"]
    send("initialize", {"protocolVersion": "2024-11-05", "capabilities": {},
                         "clientInfo": {"name": "myTravelAgent", "version": "1.0"}}, 1)
    send("notifications/initialized", {})
    if tool == "list":
        return send("tools/list", {}, 2)["tools"]
    result = send("tools/call", {"name": tool, "arguments": args}, 2)
    if result.get("isError"):
        raise ValueError("小红书未返回资料，请检查登录或稍后重试")
    text = "\n".join(i["text"] for i in result["content"] if i.get("type") == "text")
    if tool == "check_login_status":
        return {"logged": ("已登录" in text or "登录成功" in text) and "未登录" not in text}
    try:
        return json.loads(text)
    except ValueError:
        raise ValueError("小红书没有返回可解析的内容，请检查登录状态") from None


def feeds(q):
    def run():
        raw = rpc("search_feeds", {"keyword": q})
        out = []
        for item in raw.get("feeds", []):
            card = item.get("noteCard") or {}
            if not card or not item.get("xsecToken") or not item.get("id"):
                continue
            user=card.get("user") or {}
            out.append(dict(id=item["id"], token=item["xsecToken"], uid=user.get("userId",""),
                            usertoken=user.get("xsecToken",""),
                            title=card.get("displayTitle") or "无标题笔记",
                            author=(card.get("user") or {}).get("nickname", "")))
        return out[:12]
    items, hit = cached("xhs-v1:"+q, 3600, run)
    for row in items:
        tokens[row["id"]] = row.pop("token")
        token=row.pop("usertoken","")
        if token and row.get("uid"):
            user_tokens[row["uid"]]=token
    return dict(items=items, cached=hit)


def detail(note_id):
    def run():
        if note_id not in tokens:
            raise ValueError("请重新搜索该笔记后再读取")
        raw = rpc("get_feed_detail", {"feed_id": note_id, "xsec_token": tokens[note_id]})
        data = raw.get("data") or raw
        note = data.get("note") or {}
        if not note:
            raise ValueError("未获取笔记详情，请打开原文确认")
        comments = (data.get("comments") or {}).get("list", [])
        user = note.get("user") or {}
        if user.get("userId") and user.get("xsecToken"):
            user_tokens[user["userId"]]=user["xsecToken"]
        return dict(title=note.get("title",""), body=note.get("desc","")[:3000],
                    comments=[c["content"][:500] for c in comments if c.get("content")][:15],
                    author=user.get("nickname",""), uid=user.get("userId",""),
                    images=len(note.get("imageList") or []),
                    link="https://www.xiaohongshu.com/explore/"+note_id)
    data, hit = cached("detail-v1:"+note_id, 3600, run)
    return {**data, "cached":hit}


def profile(uid):
    def run():
        if not user_tokens.get(uid):
            raise ValueError("未取得作者主页令牌，可手动填写公开资料")
        data = rpc("user_profile", {"user_id":uid,"xsec_token":user_tokens[uid]})
        data = data.get("data") or data
        basic = data.get("basicInfo") or {}
        fans = next((x.get("count") for x in data.get("interactions", [])
                     if x.get("type")=="fans" or x.get("name")=="粉丝"), None)
        return {"bio":basic.get("desc") or "", "fans":fans}
    return cached("profile-v1:"+uid, 86400, run)[0]
