"""显式执行小额联调，仅报告成功状态和计数，不打印上游内容或密钥。"""
import json
from urllib.request import Request, build_opener, ProxyHandler

opener = build_opener(ProxyHandler({}))


def post(name, data):
    request = Request("http://127.0.0.1:8765/api/" + name, json.dumps(data).encode(),
                      {"Content-Type": "application/json"})
    with opener.open(request, timeout=70) as response:
        return json.load(response)


def run():
    status = post("status", {})
    print("本机配置", status, flush=True)
    if status["web"]:
        try:
            places = post("places", {"city":"深圳","q":"深圳湾公园"})["places"]
            print("高德地点数", len(places))
            if places:
                route = post("route", {"a":[113.94562,22.51304],
                                       "b":places[0]["point"],"mode":"walking"})
                print("高德步行距离与时间有效", route["distance"] > 0 and route["duration"] > 0,
                      "折线点数",len(route["points"]))
        except Exception as error:
            print("高德服务未通过",type(error).__name__)
    if status["ai"]:
        try:
            plan = post("plan", {"city":"深圳","q":"深圳周六下午看海，希望人少"})
            print("DeepSeek 调查方向数",len(plan["views"]))
        except Exception as error:
            print("DeepSeek 未通过",type(error).__name__)


if __name__ == "__main__":
    run()
