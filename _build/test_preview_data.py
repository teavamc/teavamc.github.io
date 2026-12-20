"""Exercise the homepage data path without fetching the Wiki."""
import json
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch
from xml.etree import ElementTree

from memos import memo_rows
from papers import archive_paper, paper_row
from preview_data import Previews

ROOT = Path(__file__).resolve().parents[1]


class PreviewTests(unittest.TestCase):
    def test_checked_in_snapshot(self):
        rows = json.loads((ROOT / "contribution-previews.json").read_text(encoding="utf-8"))
        self.assertTrue(rows)
        html = (ROOT / 'index.html').read_text(encoding='utf-8')
        section = html.split('data-previews="contributions">', 1)[1].split('</ul>', 1)[0]
        self.assertEqual(section.strip(), '\n'.join(memo_rows(rows)))
        feed = ElementTree.parse(ROOT / "feed.xml")
        urls = [item.findtext("link").removeprefix("https://teavamc.github.io")
                for item in feed.findall("./channel/item")]
        expected = [url for url in urls if url.startswith("/contributions/") and "-pr-" in url]
        self.assertEqual(expected, [row["url"] for row in rows])
        self.assertEqual(len(rows), len({r["pr_url"] for r in rows}))
        for row in rows:
            self.assertNotIn("evidence", row)
            self.assertNotEqual("outcome" in row, "metric" in row)
            self.assertTrue(row["pr_url"].endswith("/pull/" + str(row["pr"])))
            article = ROOT / row["url"].strip("/") / "index.html"
            self.assertIn('href="' + row["pr_url"] + '"', article.read_text(encoding="utf-8"))

    def test_replacement_and_local_investigation(self):
        row = next(x for x in json.loads((ROOT / "contribution-previews.json").read_text())
                   if x["url"] == "/contributions/deer-flow-pr-9341/")
        url = row["pr_url"]
        self.assertTrue(url.endswith("/9345"))
        with patch("preview_data.read_map", side_effect=[{}, {url: {"outcome": row["outcome"]}}]):
            previews = Previews(None, ROOT)
        previews.report("/local/", "Deep Agents", None, "", "")
        previews.report(row["url"], row["project"], str(row["pr"]), url, "")
        result = json.loads(previews.render(["/local/", row["url"]]))
        self.assertEqual([url], [x["pr_url"] for x in result])
        with self.assertRaises(ValueError):
            previews.report(row["url"], row["project"], str(row["pr"]), url, "")

    def test_changed_evidence_blocks_export(self):
        url = "https://github.com/agentscope-ai/AgentTeams/pull/1944"
        data = {url: {"evidence": ["42 stale reports", "0 stale reports"]}}
        with patch("preview_data.read_map", side_effect=[{}, data]):
            previews = Previews(None, ROOT)
        with self.assertRaises(ValueError):
            previews.report("/test/", "AgentTeams", "1944", url, "42 stale reports")

    def test_staged_article_keeps_a_paper_before_wiki_publication(self):
        summary = "A" * 70
        card = archive_paper("/notes/dubbo-agent-tools/", ["Figure 1. " + summary, summary])
        self.assertEqual(card, dict(project="Dubbo", mark="dubbo", summary=summary))
        with self.assertRaises(ValueError):
            archive_paper("/notes/dubbo-agent-tools/", [])

    def test_paper_uses_escaped_summary(self):
        card = dict(project="A & B", mark="teavamc", summary="Before < after")
        with patch("preview_data.read_map", side_effect=[{"original-id": card}, {}]):
            previews = Previews(None, ROOT)
        with self.assertRaises(ValueError):
            previews.render([])
        row = paper_row("/notes/public-slug/", "One & two", previews.paper("original-id"),
                        date(2026, 12, 17), 5)
        self.assertIn("Before &lt; after", row)
        self.assertIn("A &amp; B", row)
        self.assertIn("One &amp; two", row)
        self.assertIn("5 min", row)
        with self.assertRaises(ValueError):
            previews.paper("original-id")


if __name__ == "__main__":
    unittest.main()
