"""Offline public-build checks. Run this file in a fresh Python process."""
import io
import os
import secrets
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

from PIL import Image


def setUpModule():
    global studio, server, providers, designer, source_audit, brief
    folder = tempfile.TemporaryDirectory()
    unittest.addModuleCleanup(folder.cleanup)
    env = patch.dict(os.environ, BCW_DATA=folder.name, BCW_LIBRARY="", BCW_PORT="17852")
    env.start()
    unittest.addModuleCleanup(env.stop)
    import studio, server, providers, designer, source_audit, brief


def text_project(ratio="3:4"):
    text = f"共 1 张，{ratio} 文字宣言，标题：品牌图文创作工作台，副标题：从一句话开始"
    draft = server.call("plan", {"text": text})
    return server.call("build", {"draft": draft})


class Workbench(unittest.TestCase):
    def test_blank(self):
        project = server.call("empty", {})
        self.assertEqual(project["pages"], [])
        self.assertFalse(project["brand"]["logo"])
        self.assertFalse(project["assets"])
        self.assertFalse(server.call("db", {})["notes"])
        self.assertEqual(server.HOST, "127.0.0.1")

    def test_local_models(self):
        state = server.call("model-status", {})
        self.assertEqual(set(state["active"].values()), {"local"})
        self.assertFalse(state["online"])
        with self.assertRaises(ValueError):
            server.call("model-send", {"kind": "copy"})

    @unittest.skipUnless(os.name == "nt", "Windows only")
    def test_windows_encryption(self):
        raw = secrets.token_bytes(32)
        protected = providers._protect(raw, True)
        self.assertNotIn(raw, protected)
        self.assertEqual(providers._protect(protected, False), raw)

    def test_questions(self):
        draft = server.call("plan", {"text": "文字宣言，时间待定"})
        self.assertIn("画幅", [q["label"] for q in draft["missing"]])
        self.assertTrue(any(f["status"] == "pending" for f in draft["fields"]))

    def test_word(self):
        doc = io.BytesIO()
        with ZipFile(doc, "w") as z:
            z.writestr("word/document.xml", "<document><body><p><r><t>Aa</t></r></p></body></document>")
        self.assertEqual(brief.docx_text(doc.getvalue()).strip(), "Aa")

    def test_version_and_copy(self):
        p = text_project()
        server.call("save", {"p": p, "label": "v1"})
        self.assertEqual(server.call("load", {"id": p["id"]}), p)
        self.assertEqual(len(server.call("angles", {"p": p})["angles"]), 3)

    def test_import(self):
        buf = io.BytesIO()
        Image.new("RGB", (32, 32), "white").save(buf, "PNG")
        record = studio.ingest(buf.getvalue())
        self.assertEqual(studio.ingest(buf.getvalue())["id"], record["id"])
        self.assertTrue(studio.asset(record["id"]).is_file())
        with self.assertRaises(ValueError):
            studio.asset("../README.md")

    def test_ratios(self):
        self.assertEqual(len(studio.SIZES), 5)
        for ratio, size in studio.SIZES.items():
            with self.subTest(ratio=ratio):
                p = text_project(ratio)
                im, _ = server.render(p, 0, export=True)
                self.assertEqual(im.size, size)

    def test_collage_layers(self):
        import sources
        p = text_project()
        q = p["pages"][0]
        q.update(kind=6, style="collage", slots=[])
        q["layout"][p["ratio"]]["style"] = "collage"
        for color in ("#174b3b", "#f5e9c8"):
            buf = io.BytesIO()
            Image.new("RGB", (240, 160), color).save(buf, "PNG")
            asset = studio.ingest(buf.getvalue())
            p["assets"].append(dict(asset, checked=True, name="PNG"))
            q["slots"].append(dict(id=asset["id"], x=50, y=50, zoom=100))
        packet = io.BytesIO(designer.bundle(p))
        page = source_audit.packet(packet)["pages"][0]
        self.assertEqual(page["compositeMax"], 0)
        self.assertGreaterEqual(len(page["layers"]), 4)
        with self.assertRaisesRegex(ValueError, "未独立分层"):
            sources.build_page(p, 0, None, {}, [
                dict(type="text", key="title"),
                dict(type="photo", key="slot1"),
                dict(type="photo", key="slot1"),
            ])

    def test_handoff(self):
        p = text_project()
        source = io.BytesIO(designer.bundle(p))
        result = source_audit.packet(source)
        self.assertEqual(result["validated"], 1)
        page = result["pages"][0]
        self.assertGreaterEqual(len(page["layers"]), 3)
        self.assertTrue(page["moved"] and page["toggled"])
        self.assertEqual(page["compositeMax"], 0)
        with ZipFile(source) as design, ZipFile(io.BytesIO(server.bundle(p))) as publish:
            self.assertEqual(len(publish.namelist()), 2)
            a = Image.open(io.BytesIO(design.read("初稿/01.png")))
            b = Image.open(io.BytesIO(publish.read("待发布/01.png")))
            self.assertEqual(a.tobytes(), b.tobytes())


if __name__ == "__main__":
    unittest.main(verbosity=2)
