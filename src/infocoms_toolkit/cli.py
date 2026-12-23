"""Command-line interface."""
from __future__ import annotations

import argparse
import sys
from datetime import datetime, timezone
from pathlib import Path

from . import __version__
from .config import ConfigError, load_config
from .feeds import collect, parse_date
from .site import check_destination, publish


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Generate a static RSS/Atom news digest.")
    parser.add_argument("--version", action="version", version=__version__)
    sub = parser.add_subparsers(dest="command", required=True)
    validate = sub.add_parser("validate", help="check configuration without network requests")
    validate.add_argument("--config", required=True, type=Path)
    build = sub.add_parser("build", help="fetch feeds and render a static site")
    build.add_argument("--config", required=True, type=Path)
    build.add_argument("--output", required=True, type=Path)
    build.add_argument("--offline", action="store_true", help="refuse remote feeds")
    build.add_argument("--as-of", help="timezone-aware ISO 8601 clock for reproducible builds")
    build.add_argument("--timeout", type=float, default=15, help="network socket timeout in seconds (1–120)")
    build.add_argument("--allow-partial", action="store_true",
                       help="publish even if some sources fail (never if every source failed)")
    args = parser.parse_args(argv)
    try:
        configuration = load_config(args.config)
        if args.command == "validate":
            print(f"Valid configuration: {len(configuration.sources)} source(s).")
            return 0
        if not 1 <= args.timeout <= 120:
            raise ValueError("timeout must be between 1 and 120 seconds")
        as_of = parse_date(args.as_of) if args.as_of else datetime.now(timezone.utc)
        output = check_destination(configuration, args.output)
        result = collect(configuration, as_of, offline=args.offline, timeout=args.timeout)
        for warning in result.warnings[:50]:
            print("Warning:", warning, file=sys.stderr)
        if len(result.warnings) > 50:
            print(f"Warning: {len(result.warnings) - 50} additional warnings omitted.", file=sys.stderr)
        if result.failed_sources and (not args.allow_partial or len(result.failed_sources) == len(configuration.sources)):
            print("Build stopped; existing site unchanged. Correct failed feeds and retry.", file=sys.stderr)
            return 1
        publish(configuration, result.entries, as_of, output)
        print(f"Built {len(result.entries)} entries from {len(configuration.sources) - len(result.failed_sources)} source(s) at {output}")
        return 0
    except (ConfigError, ValueError, OSError, OverflowError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2
