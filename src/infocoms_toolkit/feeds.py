"""Fetch, parse and deduplicate RSS 2.0 and Atom 1.0 entries."""
from __future__ import annotations

import codecs
import http.client
import re
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from urllib.parse import parse_qsl, urljoin, urlsplit, urlunsplit

from .config import Config, Source, web_url

MAX_FEED_BYTES = 2 * 1024 * 1024
MAX_ENTRIES = 5000
ATOM = "{http://www.w3.org/2005/Atom}"
XML_BASE = "{http://www.w3.org/XML/1998/namespace}base"
TRACKING = {"fbclid", "gclid", "mc_cid", "mc_eid"}


class FeedError(ValueError):
    """A feed could not be safely read or parsed."""


@dataclass(frozen=True)
class Entry:
    title: str
    url: str
    published: datetime
    source: str
    category: str


@dataclass(frozen=True)
class Collection:
    entries: tuple[Entry, ...]
    warnings: tuple[str, ...]
    failed_sources: tuple[str, ...]


class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        try:
            web_url(newurl)
        except ValueError as exc:
            raise FeedError("redirect target is not a valid HTTP(S) URL") from exc
        if urlsplit(req.full_url).scheme == "https" and urlsplit(newurl).scheme != "https":
            raise FeedError("HTTPS downgrade redirect refused")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def read_feed(source: Source, *, timeout: float = 15) -> tuple[bytes, str | None]:
    try:
        if source.file is not None:
            with source.file.open("rb") as handle:
                data = handle.read(MAX_FEED_BYTES + 1)
            final_url = None
        elif source.url:
            req = urllib.request.Request(source.url, headers={
                "User-Agent": "InfoComsToolkit/0.1 (+https://github.com/bryanpdro-bit/infocoms-toolkit)",
                "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml",
                "Accept-Encoding": "identity",
            })
            with urllib.request.build_opener(SafeRedirect()).open(req, timeout=timeout) as res:
                data = res.read(MAX_FEED_BYTES + 1)
                final_url = web_url(res.geturl())
        else:
            raise FeedError("source must contain a feed URL or file")
    except (OSError, urllib.error.URLError, http.client.HTTPException, ValueError) as exc:
        raise FeedError(f"read failed: {exc}") from exc
    if len(data) > MAX_FEED_BYTES:
        raise FeedError("feed exceeds 2 MiB limit")
    return data, final_url


def _safe_xml(data: bytes) -> ET.Element:
    if len(data) > MAX_FEED_BYTES:
        raise FeedError("feed exceeds 2 MiB limit")
    # Limit accepted encodings to UTF-8 so the DTD check operates on the same
    # characters the XML parser sees. XML declarations cannot override decoding.
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise FeedError("only UTF-8 XML feeds are supported") from exc
    if "\x00" in text or re.search(r"<!\s*(?:DOCTYPE|ENTITY)\b", text, re.I):
        raise FeedError("DTD, entities and NUL bytes are not permitted")
    declaration = re.match(r"\s*<\?xml\s+[^?]*?encoding\s*=\s*(['\"])(.*?)\1", text, re.I)
    if declaration:
        try:
            encoding = codecs.lookup(declaration.group(2)).name
        except LookupError as exc:
            raise FeedError("unknown XML encoding") from exc
        if encoding != "utf-8":
            raise FeedError("only UTF-8 XML feeds are supported")
    try:
        return ET.fromstring(text)
    except ET.ParseError as exc:
        raise FeedError(f"invalid XML: {exc}") from exc


def _text(node: ET.Element | None) -> str:
    return " ".join("".join(node.itertext()).split()) if node is not None else ""


def parse_date(value: str) -> datetime:
    try:
        try:
            date = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            date = parsedate_to_datetime(value)
        if date.tzinfo is None:
            raise ValueError("missing timezone")
        return date.astimezone(timezone.utc)
    except (ValueError, TypeError, OverflowError) as exc:
        raise ValueError("invalid or timezone-free publication date") from exc


def clean_url(url: str) -> str:
    parts = urlsplit(web_url(url))
    # Preserve the original path, query order and unknown params.
    # Remove only fragments and common analytics keys.
    query = "&".join(
        pair for pair in parts.query.split("&")
        if not any(k.casefold().startswith("utm_") or k.casefold() in TRACKING
                   for k, _ in parse_qsl(pair, keep_blank_values=True))
    )
    netloc = parts.netloc.lower()
    if (parts.scheme == "https" and parts.port == 443) or (parts.scheme == "http" and parts.port == 80):
        netloc = netloc.rsplit(":", 1)[0]
    return urlunsplit((parts.scheme, netloc, parts.path or "/", query, ""))


def parse_feed(data: bytes, source: Source, final_url: str | None = None) -> tuple[list[Entry], list[str]]:
    root = _safe_xml(data)
    if root.tag == "rss" and root.find("channel") is not None:
        nodes = root.findall("./channel/item")
        atom = False
    elif root.tag == ATOM + "feed":
        nodes = root.findall(ATOM + "entry")
        atom = True
    else:
        raise FeedError("unsupported feed format (expected RSS 2.0 or Atom 1.0)")
    warnings = []
    entries = []
    if len(nodes) > MAX_ENTRIES:
        raise FeedError(f"feed exceeds {MAX_ENTRIES} entries")
    feed_base = urljoin(final_url or source.url or "", root.get(XML_BASE, ""))
    for idx, node in enumerate(nodes, 1):
        try:
            if atom:
                title = _text(node.find(ATOM + "title"))
                link_node = next((link for link in node.findall(ATOM + "link")
                                  if link.get("rel", "alternate") == "alternate" and link.get("href")), None)
                if link_node is None:
                    raise ValueError("missing alternate link")
                base = urljoin(feed_base, node.get(XML_BASE, ""))
                base = urljoin(base, link_node.get(XML_BASE, ""))
                url = urljoin(base, link_node.get("href", ""))
                published = _text(node.find(ATOM + "published")) or _text(node.find(ATOM + "updated"))
            else:
                title = _text(node.find("title"))
                link = _text(node.find("link"))
                if not link:
                    raise ValueError("missing link")
                url = urljoin(final_url or source.url or "", link)
                published = _text(node.find("pubDate")) or _text(node.find("{http://purl.org/dc/elements/1.1/}date"))
            if not title or len(title) > 500:
                raise ValueError("missing or oversized title")
            if not url:
                raise ValueError("missing link")
            entries.append(Entry(title, clean_url(url), parse_date(published), source.name, source.category))
        except ValueError as exc:
            warnings.append(f"{source.name}: entry {idx} skipped ({exc})")
    return entries, warnings


def collect(config: Config, as_of: datetime, *, offline: bool = False, timeout: float = 15) -> Collection:
    cutoff = as_of - timedelta(days=config.max_age_days)
    entries: list[Entry] = []
    warnings: list[str] = []
    failures: list[str] = []
    for source in config.sources:
        try:
            if offline and source.url:
                raise FeedError("remote source blocked in offline mode")
            data, url = read_feed(source, timeout=timeout)
            parsed, notes = parse_feed(data, source, url)
            warnings.extend(notes)
            entries.extend(e for e in parsed if cutoff <= e.published <= as_of)
        except FeedError as exc:
            failures.append(source.name)
            warnings.append(f"{source.name}: {exc}")
    # Deterministic: newest first, then URL, then configured source order.
    entries.sort(key=lambda e: (-e.published.timestamp(), e.url))
    unique: dict[str, Entry] = {}
    for entry in entries:
        unique.setdefault(entry.url, entry)
    return Collection(tuple(list(unique.values())[:config.max_items]), tuple(warnings), tuple(failures))
