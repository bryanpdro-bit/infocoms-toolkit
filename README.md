# InfoComs Toolkit

An independent, open-source command-line tool that turns RSS and Atom feeds into lightweight, accessible news digest websites. It is designed for independent publishers, community organizations and developers who want a simple static site without a database, API keys or a framework.

[Español](docs/README.es.md) · [Configuration](docs/configuration.md) · [Deployment](docs/deployment.md) · [Contributing](CONTRIBUTING.md)

**[Live static demo (Spanish)](https://bryanpdro-bit.github.io/infocoms-toolkit/)** — a generated example using fictional RSS and Atom entries.

**[Try Studio in your browser](https://bryanpdro-bit.github.io/infocoms-toolkit/studio/)** — import, filter and export your own authorized feeds, without installation or accounts. Learn how it works in the [Studio documentation](web/README.md).

## What it does

- Reads RSS 2.0 and Atom 1.0 from configured URLs or local UTF-8 XML files.
- Filters by publication date, removes duplicate article links and strips common tracking parameters.
- Generates a responsive homepage and category pages in English or Spanish.
- Creates canonical URLs, an XML sitemap, robots.txt and a versioned JSON data export.
- Escapes untrusted feed text. Only headlines, source names, dates and article links are displayed; article bodies and images are not downloaded.
- Uses a staged output directory and stops on feed failures by default to avoid replacing a good site with an incomplete build.
- Runs entirely on Python's standard library at runtime.

The included sample feeds are fictional. This repository is an independent toolkit inspired by the practical publishing needs of InfoComs; it does not contain the private InfoComs site, its credentials or its production news.

## Quick start

Requirements: Python 3.10 or newer. No third-party runtime packages.

```sh
git clone https://github.com/bryanpdro-bit/infocoms-toolkit.git
cd infocoms-toolkit
python -m venv .venv
# Linux / macOS:
source .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1
python -m pip install -e .
infocoms-toolkit validate --config examples/config.json
infocoms-toolkit build --config examples/config.json --output dist/demo --offline --as-of 2026-12-22T00:00:00Z
python -m http.server 8000 --bind 127.0.0.1 --directory dist/demo
```

Visit http://127.0.0.1:8000 in your browser. The sample produces three fictional headlines; the duplicate and expired fixture are automatically excluded. The fixed clock makes the demonstration repeatable.

If you prefer not to install the package, run it directly from the source checkout:

```sh
# Linux / macOS
PYTHONPATH=src python -m infocoms_toolkit build --config examples/config.json --output dist/demo --offline --as-of 2026-12-22T00:00:00Z
# Windows PowerShell
$env:PYTHONPATH = "src"
python -m infocoms_toolkit build --config examples/config.json --output dist/demo --offline --as-of 2026-12-22T00:00:00Z
```

## Configure your own digest

Create a JSON file like this, replacing the example values with feeds you have permission to use:

```json
{
  "title": "My Community Digest",
  "description": "Latest local, technology and community updates",
  "base_url": "https://news.example.org/",
  "language": "en",
  "max_age_days": 7,
  "max_items": 100,
  "sources": [
    {"name": "Local desk", "category": "Community", "url": "https://news.example.org/rss.xml"}
  ]
}
```

```sh
infocoms-toolkit validate --config config.json
infocoms-toolkit build --config config.json --output dist/site
```

Publish the contents of the output folder with your chosen static host. See [deployment instructions](docs/deployment.md) for automation examples.

**Important:** The configured URLs and local files must be trusted. This is a local build tool, not a web service for accepting untrusted user-supplied URLs. Review each publisher's feed terms; public RSS availability does not grant unrestricted republication rights. Use the tool only for sources that allow your intended use.

## Command reference

| Command or option | Description |
| --- | --- |
| `validate --config PATH` | Validate JSON and source definitions, without accessing feeds. |
| `build --config PATH --output DIR` | Build a static digest; exit nonzero on failures. |
| `--offline` | Refuse network sources. |
| `--as-of TIME` | Set an explicit timezone-aware ISO 8601 clock. |
| `--timeout SECONDS` | Socket timeout (1–120 seconds; default 15). |
| `--allow-partial` | Build despite some source failures, but never when every source failed. |

The output directory must be new or a previously generated directory. Everything in a generated directory can be replaced on rebuild; do not store hand-written files or secrets there.

## Browser Studio

Studio runs entirely in your browser. Import an XML file, paste RSS or Atom, or fetch a public HTTPS feed if the publisher allows CORS. Preview the data and download a standalone HTML digest or JSON export. There are no external JavaScript libraries, tracking or account requirements. Direct URL imports are opt-in, contact the feed host and may be blocked by CORS; use an authorized local XML file if that happens. See [Studio details](web/README.md) and [Spanish instructions](web/README.es.md).

## Development and tests

```sh
# Linux / macOS, without installing anything:
PYTHONPATH=src python -m unittest discover -s tests -v
```

After editable installation, run `python -m unittest discover -s tests -v` on any operating system. Tests use local fixtures and temporary directories; they do not depend on live third-party feeds.

## Current limitations

This is an initial alpha release. It supports UTF-8 RSS 2.0 and Atom 1.0 feeds with dated entries. It does not scrape articles, translate content, provide a CMS, validate publisher licensing, handle every feed variant, or provide an HTTP server hardened for production. Remote feed fetching is sequential; large or slow sets may take time. Generated pages are snapshots, not an archive of previously seen articles. Run the build periodically using your own scheduler or CI.

Contributions and genuine feedback are welcome. Please open an issue if a public feed fails to parse; remove private URLs, credentials and personal information before posting.

## License

MIT. The software license covers this repository's original code and documentation, not external feed content.
