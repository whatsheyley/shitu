"""仅使用临时数据、模拟服务和回环网络，测试不会请求平台。"""
import http.client
import json
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

from app import providers as p, server as s


class AppTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        for mock in (patch.object(p, "CACHE", Path(folder.name)),
                     patch.object(p, "config", return_value={})):
            mock.start()
            self.addCleanup(mock.stop)
        p.tokens.clear()
        p.user_tokens.clear()

    def test_no_remote_mcp(self):
        p.config.return_value = {"XHS_MCP_URL":"https://example.org/mcp"}
        with self.assertRaises(ValueError):
            p.mcp_url()
        with self.assertRaises(ValueError):
            p.rpc("publish_content", {})

    def test_mcp_cache_and_redaction(self):
        feed = {"feeds":[{"id":"abcde", "xsecToken":"private",
                          "noteCard":{"user":{"userId":"user1", "xsecToken":"authorprivate"}}}]}
        detail = {"data":{"note":{"desc":"正文", "imageList":[{}]},
                          "comments":{"list":[{"content":"排队"}]}}}
        profile = {"basicInfo":{"desc":"探店"}, "interactions":[{"name":"粉丝","count":"5001"}]}
        with patch.object(p, "rpc", side_effect=[feed, detail, profile]) as mock:
            result = p.feeds("深圳")
            self.assertNotIn("private", json.dumps(result))
            self.assertTrue(p.feeds("深圳")["cached"])
            self.assertEqual(p.detail("abcde")["comments"], ["排队"])
            self.assertEqual(p.profile("user1")["fans"], "5001")
            self.assertEqual(mock.call_count, 3)

    def test_missing_profile_is_unknown(self):
        with self.assertRaises(ValueError):
            p.profile("unknown")

    def test_no_concurrent_reads(self):
        with p.lock, self.assertRaises(ValueError):
            s.handle("/api/xhs/search", {"q":"深圳"})

    def test_no_keys(self):
        with self.assertRaises(ValueError):
            s.places("深圳","公园")
        with self.assertRaises(ValueError):
            s.ai("plan",{"q":"深圳"})

    def test_map_public_config(self):
        p.config.return_value = {"AMAP_WEB_KEY":"private1","AMAP_SECURITY_CODE":"private2",
                                 "DEEPSEEK_API_KEY":"private3","AMAP_JS_KEY":"public"}
        self.assertEqual(s.handle("/api/map",{}),{"key":"public"})
        self.assertNotIn("private",json.dumps(p.status()))

    def test_proxy_safety(self):
        p.config.return_value = {"AMAP_SECURITY_CODE":"private"}
        for path,query in [("/v3/../admin",""),("//host",""),("/v3/test","%6Ascode=test")]:
            with self.assertRaises(ValueError):
                s.map_proxy(path,query,"")
        with patch.object(s,"build_opener") as opener:
            reply = opener.return_value.open.return_value.__enter__.return_value
            reply.read.return_value = b"private"
            with self.assertRaises(ValueError):
                s.map_proxy("/v4/map/styles","key=public","")
            url = opener.return_value.open.call_args.args[0].full_url
            self.assertEqual(url,"https://webapi.amap.com/v4/map/styles?key=public&jscode=private")

    def test_map_init_content_type(self):
        p.config.return_value = {"AMAP_SECURITY_CODE":"private"}
        with patch.object(s,"build_opener") as opener:
            reply = opener.return_value.open.return_value.__enter__.return_value
            reply.read.return_value = b'cb_1({"infocode":"10000"});'
            reply.headers.get_content_type.return_value = "application/octet-stream"
            data, kind = s.map_proxy("/v3/log/init","callback=cb_1","")
            self.assertEqual(kind, "application/javascript")
            self.assertEqual(data, b'cb_1({"infocode": "10000"});')
            self.assertEqual(s.map_proxy("/v3/other","callback=cb_1","")[1],
                             "application/octet-stream")

    def test_map_init_rejects_invalid_callbacks(self):
        for query, body in (("callback=a&callback=b", b"a({})"),
                            ("callback=a", b"b({})"),
                            ("callback=a", b"a({});other({})"),
                            ("callback=a.b", b"a.b({})")):
            with self.assertRaises(ValueError):
                s.init_script(query, body)

    def test_geo_validation(self):
        for invalid in ("NaN,23","500,22","x",[],[1,95]):
            with self.assertRaises(ValueError):
                s.coord(invalid)
        with self.assertRaises(ValueError):
            s.route([1,2],[2,3],"bogus")

    def test_routes(self):
        path = {"cost":{"duration":"300"},"distance":"1200",
                "steps":[{"polyline":"113.1,22.3;113.2,22.1"}]}
        with patch.object(s,"amap",return_value={"route":{"paths":[path]}}):
            row = s.route([113,22],[113.2,22.1],"driving")
            self.assertEqual(row["duration"],300)
            self.assertEqual(row["points"][-1],[113.2,22.1])

    def test_poi_city_limit(self):
        poi = {"id":"test","name":"公园","location":"113.2,22.1"}
        with patch.object(s,"amap",return_value={"pois":[poi]}) as amap:
            self.assertEqual(s.places("深圳","公园")[0]["id"],"amap-test")
            self.assertEqual(amap.call_args.args[1]["city_limit"],"true")

    def test_extraction_rejects_invented_quotes(self):
        rows = [{"quote":"人很多","stance":"劝退"},{"quote":"免费","stance":"支持"}]
        with patch.object(s,"ask",return_value={"items":rows}):
            result=s.ai("extract",{"content":"周末人很多"})
        self.assertEqual([x["text"] for x in result["items"]], ["人很多"])

    def test_semantic_bounds(self):
        data = {"entries":["排队一小时"],"q":"人少","views":[{"query":"排队","backups":["等位"]}]}
        row = dict(index=0, view=0, original=90, main=80, backup=70)
        with patch.object(s,"ask",return_value={"scores":[row]}):
            self.assertEqual(s.ai("score",data)["scores"][0]["parts"],[90,80,70])
            row["backup"]=101
            with self.assertRaises(ValueError):
                s.ai("score",data)

    def test_edit_allowlist(self):
        with patch.object(s,"ask",return_value={"action":"publish"}):
            self.assertEqual(s.ai("edit",{})["action"],"review")

    def test_http_local_boundaries(self):
        with s.ThreadingHTTPServer(("127.0.0.1",0),s.Handler) as http:
            th=threading.Thread(target=http.serve_forever,daemon=True)
            th.start()
            try:
                def status(path,origin=None):
                    with http_client(http.server_port) as client:
                        if origin:
                            client.request("POST",path,"{}",{"Origin":origin,"Content-Type":"application/json"})
                        else:
                            client.request("GET",path)
                        return client.getresponse().status
                self.assertEqual(status("/"),200)
                self.assertEqual(status("/../.env"),404)
                self.assertEqual(status("/data/cache/anything.json"),404)
                self.assertEqual(status("/api/status","https://example.org"),403)
            finally:
                http.shutdown()
                th.join()


def http_client(port):
    from contextlib import closing
    return closing(http.client.HTTPConnection("127.0.0.1",port,timeout=3))


if __name__ == "__main__":
    unittest.main()
