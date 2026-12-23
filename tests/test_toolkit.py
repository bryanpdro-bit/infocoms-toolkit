from __future__ import annotations

import contextlib
import io
import json
import tempfile
import unittest
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from unittest.mock import patch

from infocoms_toolkit.cli import main
from infocoms_toolkit.config import ConfigError, Source, load_config, web_url
from infocoms_toolkit.feeds import (
    MAX_FEED_BYTES, FeedError, clean_url, collect, parse_date, parse_feed, read_feed,
)
from infocoms_toolkit.site import MARKER, category_slug, check_destination, publish

ROOT = Path(__file__).resolve().parents[1]
CLOCK = datetime(2026, 12, 22, tzinfo=timezone.utc)
CLOCK_STRING = "2026-12-22T00:00:00Z"
SOURCES = Source("Test", "Tech", url="https://feed.example/rss")
RSS = b"""<rss version="2.0"><channel><item>
<title>Example</title><link>https://example.org/story</link>
<pubDate>Mon, 21 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>"""


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.scripts = 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag in {"a", "link"} and "href" in attrs:
            self.links.append(attrs["href"])
        if tag == "script":
            self.scripts += 1


class ConfigTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.path = self.root / "config.json"
        self.data = {
            "title": "Test", "description": "Example", "base_url": "https://example.org",
            "sources": [{"name": "Example", "category": "General", "file": "feed.xml"}],
        }

    def config(self, **changes):
        self.path.write_text(json.dumps(self.data | changes), encoding="utf-8")
        return load_config(self.path)

    def test_valid_defaults(self):
        config = self.config()
        self.assertEqual(config.base_url, "https://example.org/")
        self.assertEqual(config.max_age_days, 7)
        self.assertEqual(config.sources[0].file, self.root / "feed.xml")

    def test_invalid_fields(self):
        for changes in ({"typo": 1}, {"sources": []}, {"max_items": True},
                        {"max_age_days": 0}, {"language": "xx"}, {"base_url": "http://example.org"},
                        {"base_url": "https://example.org/?v=1"}):
            with self.subTest(changes=changes), self.assertRaises(ConfigError):
                self.config(**changes)

    def test_invalid_sources(self):
        for source in (
            {"name": "a", "category": "b"},
            {"name": "a", "category": "b", "file": "feed.xml", "url": "https://x.com"},
            {"name": "a", "category": "b", "file": "../secrets.xml"},
            {"name": "a", "category": "b", "url": "file:///etc/passwd"},
            {"name": "a", "category": "b", "url": "https://u:p@example.org/"},
        ):
            with self.subTest(source=source), self.assertRaises(ConfigError):
                self.config(sources=[source])

    def test_duplicate_source_names(self):
        with self.assertRaises(ConfigError):
            self.config(sources=[self.data["sources"][0], self.data["sources"][0] | {"name": "EXAMPLE"}])

    def test_source_symlink_escape(self):
        (self.root / "feed.xml").symlink_to("/etc/passwd")
        with self.assertRaises(ConfigError):
            self.config()

    def test_url_validation(self):
        for url in ("javascript:alert(1)", "https://example.org:99999", "https://example.org/a b",
                    "https://example.org\\@evil.org/", "//example.org", "https:///"):
            with self.subTest(url=url), self.assertRaises(ValueError):
                web_url(url)


class ParserTests(unittest.TestCase):
    def test_rss(self):
        items, warnings = parse_feed(RSS, SOURCES)
        self.assertEqual(len(items), 1)
        self.assertEqual(warnings, [])
        self.assertEqual(items[0].title, "Example")

    def test_atom_relative(self):
        atom = b"""<feed xmlns="http://www.w3.org/2005/Atom" xml:base="https://example.org/news/">
        <entry><title>Local</title><link rel="self" href="feed"/><link href="story"/>
        <updated>2026-12-21T10:00:00-05:00</updated></entry></feed>"""
        items, warnings = parse_feed(atom, SOURCES)
        self.assertEqual(warnings, [])
        self.assertEqual(items[0].url, "https://example.org/news/story")
        self.assertEqual(items[0].published.hour, 15)

    def test_rss_relative(self):
        items, _ = parse_feed(RSS.replace(b"https://example.org/story", b"story"), SOURCES)
        self.assertEqual(items[0].url, "https://feed.example/story")

    def test_reject_dtd(self):
        xml = b'<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///etc/passwd">]>' + RSS
        with self.assertRaises(FeedError):
            parse_feed(xml, SOURCES)

    def test_reject_utf16(self):
        with self.assertRaises(FeedError):
            parse_feed(RSS.decode().encode("utf-16"), SOURCES)

    def test_reject_invalid_xml(self):
        with self.assertRaises(FeedError):
            parse_feed(b"<broken", SOURCES)

    def test_reject_wrong_root(self):
        with self.assertRaises(FeedError):
            parse_feed(b"<html/>", SOURCES)

    def test_reject_large_payload(self):
        with self.assertRaises(FeedError):
            parse_feed(b" " * (MAX_FEED_BYTES + 1), SOURCES)

    def test_reject_invalid_entries(self):
        for xml in (
            RSS.replace(b"https://example.org/story", b"javascript:alert(1)"),
            RSS.replace(b"https://example.org/story", b""),
            RSS.replace(b"Mon, 21 Dec 2026 10:00:00 GMT", b"invalid"),
            RSS.replace(b"<title>Example</title>", b"<title></title>"),
        ):
            with self.subTest(xml=xml):
                items, warnings = parse_feed(xml, SOURCES)
                self.assertEqual(items, [])
                self.assertEqual(len(warnings), 1)

    def test_dates(self):
        self.assertEqual(parse_date("2026-12-21T08:00:00-05:00").hour, 13)
        with self.assertRaises(ValueError):
            parse_date("2026-12-21T08:00:00")

    def test_url_dedup(self):
        value = clean_url("https://EXAMPLE.org:443/a?utm_campaign=x&edition=2&q=a%20b#frag")
        self.assertEqual(value, "https://example.org/a?edition=2&q=a%20b")
        self.assertNotEqual(clean_url("https://example.org/a?edition=1"), value)

    def test_file_read_limit(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "huge.xml"
            path.write_bytes(b" " * (MAX_FEED_BYTES + 1))
            with self.assertRaises(FeedError):
                read_feed(Source("Huge", "Tech", file=path))


class BuildTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.config = load_config(ROOT / "examples/config.json")
        self.output = self.root / "site"

    def test_collect_sort_dedupe_expire(self):
        result = collect(self.config, CLOCK, offline=True)
        self.assertEqual(len(result.entries), 3)
        self.assertFalse(result.failed_sources)
        self.assertEqual(result.entries[0].published.day, 21)
        self.assertTrue(all("utm_" not in e.url for e in result.entries))
        self.assertFalse(any("Expired" in e.title for e in result.entries))

    def test_future_excluded(self):
        result = collect(self.config, datetime(2026, 12, 19, 23, tzinfo=timezone.utc), offline=True)
        self.assertEqual(len(result.entries), 2)

    def test_build_complete_and_local_links(self):
        result = collect(self.config, CLOCK, offline=True)
        publish(self.config, result.entries, CLOCK, self.output)
        expected = {"index.html", "style.css", "sitemap.xml", "robots.txt", "entries.json", MARKER}
        self.assertTrue(expected.issubset(p.name for p in self.output.iterdir()))
        for html in self.output.rglob("*.html"):
            parser = Links()
            parser.feed(html.read_text())
            self.assertEqual(parser.scripts, 0)
            for href in parser.links:
                if href.startswith(("https://", "http://", "#")):
                    continue
                self.assertTrue((html.parent / href).exists(), f"Broken link {href}")
        root = ET.parse(self.output / "sitemap.xml").getroot()
        locations = root.findall(".//{http://www.sitemaps.org/schemas/sitemap/0.9}loc")
        self.assertEqual(len(locations), 3)
        self.assertTrue(all(loc.text.startswith(self.config.base_url) for loc in locations))
        self.assertEqual(len(json.loads((self.output / "entries.json").read_text())["entries"]), 3)
        self.assertNotIn("Not copied to the generated digest", (self.output / "index.html").read_text())

    def test_html_escaping(self):
        malicious = RSS.replace(b"Example</title>", b"&lt;script&gt;alert(1)&lt;/script&gt;</title>")
        items, _ = parse_feed(malicious, SOURCES)
        publish(self.config, tuple(items), CLOCK, self.output)
        page = (self.output / "index.html").read_text()
        self.assertIn("&lt;script&gt;alert(1)&lt;/script&gt;", page)
        self.assertNotIn("<script>", page)

    def test_stable_slug_distinct(self):
        self.assertNotEqual(category_slug("Tecnología"), category_slug("Tecnologia"))
        self.assertEqual(category_slug("News"), category_slug("News"))

    def test_existing_arbitrary_directory_not_replaced(self):
        self.output.mkdir()
        original = self.output / "notes.txt"
        original.write_text("Important")
        with self.assertRaises(ValueError):
            publish(self.config, (), CLOCK, self.output)
        self.assertEqual(original.read_text(), "Important")

    def test_protected_directory(self):
        with self.assertRaises(ValueError):
            check_destination(self.config, self.config.path.parent)

    def test_symlink_output(self):
        self.output.symlink_to(self.root / "target")
        with self.assertRaises(ValueError):
            check_destination(self.config, self.output)

    def test_rebuild_removes_stale_files_and_is_repeatable(self):
        items = collect(self.config, CLOCK, offline=True).entries
        publish(self.config, items, CLOCK, self.output)
        original = {p.relative_to(self.output): p.read_bytes() for p in self.output.rglob("*") if p.is_file()}
        (self.output / "stale.html").write_text("stale")
        publish(self.config, items, CLOCK, self.output)
        current = {p.relative_to(self.output): p.read_bytes() for p in self.output.rglob("*") if p.is_file()}
        self.assertEqual(original, current)

    def test_render_failure_retains_existing(self):
        publish(self.config, (), CLOCK, self.output)
        previous = (self.output / "index.html").read_bytes()
        with patch("infocoms_toolkit.site.render", side_effect=OSError("disk error")):
            with self.assertRaises(OSError):
                publish(self.config, (), CLOCK, self.output)
        self.assertEqual(previous, (self.output / "index.html").read_bytes())

    def test_cli_validation_and_build(self):
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(main(["validate", "--config", str(self.config.path)]), 0)
            self.assertEqual(main(["build", "--config", str(self.config.path), "--output",
                                   str(self.output), "--offline", "--as-of", CLOCK_STRING]), 0)

    def test_cli_failed_feed_leaves_site(self):
        publish(self.config, (), CLOCK, self.output)
        original = (self.output / "index.html").read_bytes()
        config = self.root / "bad.json"
        config.write_text(json.dumps({
            "title": "New", "description": "Example", "base_url": "https://example.com",
            "sources": [{"name": "Missing", "category": "General", "file": "missing.xml"}],
        }))
        with contextlib.redirect_stderr(io.StringIO()):
            result = main(["build", "--config", str(config), "--output", str(self.output),
                           "--offline", "--allow-partial", "--as-of", CLOCK_STRING])
        self.assertEqual(result, 1)
        self.assertEqual((self.output / "index.html").read_bytes(), original)

    def test_offline_refuses_network(self):
        config = self.root / "remote.json"
        config.write_text(json.dumps({
            "title": "Test", "description": "Example", "base_url": "https://example.com",
            "sources": [{"name": "Remote", "category": "General", "url": "https://example.com/feed"}],
        }))
        with patch("infocoms_toolkit.feeds.read_feed") as reader:
            result = collect(load_config(config), CLOCK, offline=True)
        reader.assert_not_called()
        self.assertEqual(result.failed_sources, ("Remote",))

    def test_spanish_page(self):
        from dataclasses import replace
        publish(replace(self.config, language="es-PE"), (), CLOCK, self.output)
        html = (self.output / "index.html").read_text()
        self.assertIn('lang="es-PE"', html)
        self.assertIn("Últimas noticias", html)
        self.assertIn("No hay entradas recientes", html)


if __name__ == "__main__":
    unittest.main()
