"""Strict JSON configuration and URL validation."""
from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlsplit


class ConfigError(ValueError):
    """Invalid configuration."""


def web_url(value: str, *, https_only: bool = False) -> str:
    """Accept absolute HTTP(S) URLs without credentials or control characters."""
    if not isinstance(value, str) or not value or any(c.isspace() or ord(c) < 32 for c in value):
        raise ValueError("URL must be a nonempty absolute HTTP(S) URL without whitespace")
    try:
        parts = urlsplit(value)
        _ = parts.port
        host = parts.hostname
    except ValueError as exc:
        raise ValueError("invalid URL") from exc
    if parts.scheme not in ({"https"} if https_only else {"http", "https"}) or not host:
        raise ValueError("unsupported or missing URL scheme/host")
    if parts.username is not None or parts.password is not None or "\\" in value:
        raise ValueError("credentials and backslashes are not allowed in URLs")
    return value


def _string(obj: dict, key: str, limit: int, default: str | None = None) -> str:
    val = obj.get(key, default)
    if not isinstance(val, str) or not val.strip() or len(val) > limit or any(ord(c) < 32 for c in val):
        raise ConfigError(f"{key} must be a nonempty string of at most {limit} characters")
    return val.strip()


def _integer(obj: dict, key: str, default: int, low: int, high: int) -> int:
    val = obj.get(key, default)
    if type(val) is not int or not low <= val <= high:
        raise ConfigError(f"{key} must be an integer between {low} and {high}")
    return val


def _fields(obj: dict, allowed: set[str]) -> None:
    unknown = set(obj) - allowed
    if unknown:
        raise ConfigError("unknown configuration fields: " + ", ".join(sorted(unknown)))


@dataclass(frozen=True)
class Source:
    name: str
    category: str
    url: str | None = None
    file: Path | None = None


@dataclass(frozen=True)
class Config:
    title: str
    description: str
    base_url: str
    language: str
    sources: tuple[Source, ...]
    max_age_days: int
    max_items: int
    path: Path


def load_config(path: Path) -> Config:
    try:
        cfg = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise ConfigError(f"cannot read configuration: {exc}") from exc
    if not isinstance(cfg, dict):
        raise ConfigError("configuration must be a JSON object")
    _fields(cfg, {"title", "description", "base_url", "language", "sources", "max_age_days", "max_items"})
    title = _string(cfg, "title", 100)
    description = _string(cfg, "description", 300)
    try:
        base_url = web_url(_string(cfg, "base_url", 400), https_only=True).rstrip("/") + "/"
    except ValueError as exc:
        raise ConfigError(f"base_url: {exc}") from exc
    parts = urlsplit(base_url)
    if parts.query or parts.fragment:
        raise ConfigError("base_url cannot contain a query or fragment")
    language = _string(cfg, "language", 20, "en")
    if not re.fullmatch(r"(?:en|es)(?:-[A-Za-z]{2})?", language):
        raise ConfigError("language must be en, es, or a regional variant like es-PE")
    raw = cfg.get("sources")
    if not isinstance(raw, list) or not 1 <= len(raw) <= 100:
        raise ConfigError("sources must contain between 1 and 100 feeds")
    seen: set[str] = set()
    sources = []
    for i, source in enumerate(raw, 1):
        if not isinstance(source, dict):
            raise ConfigError(f"source {i} must be a JSON object")
        _fields(source, {"name", "category", "url", "file"})
        name = _string(source, "name", 100)
        if name.casefold() in seen:
            raise ConfigError(f"duplicate source name: {name}")
        seen.add(name.casefold())
        category = _string(source, "category", 70)
        if ("url" in source) == ("file" in source):
            raise ConfigError(f"source {name}: specify exactly one of url or file")
        if "url" in source:
            try:
                url = web_url(source["url"])
            except ValueError as exc:
                raise ConfigError(f"source {name}: {exc}") from exc
            sources.append(Source(name, category, url=url))
        else:
            value = _string(source, "file", 500)
            file = Path(value)
            if file.is_absolute() or ".." in file.parts:
                raise ConfigError(f"source {name}: file must be relative to configuration directory")
            root = path.resolve().parent
            resolved = (root / file).resolve()
            if not resolved.is_relative_to(root):
                raise ConfigError(f"source {name}: file escapes configuration directory")
            sources.append(Source(name, category, file=resolved))
    return Config(
        title, description, base_url, language, tuple(sources),
        _integer(cfg, "max_age_days", 7, 1, 365),
        _integer(cfg, "max_items", 100, 1, 1000), path.resolve()
    )
