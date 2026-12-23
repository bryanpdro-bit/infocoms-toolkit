# Configuration reference

JSON configuration is strict: unknown keys and invalid types are rejected.

| Field | Type | Meaning |
| --- | --- | --- |
| title | string (1–100 chars) | Site name |
| description | string (1–300 chars) | Site description |
| base_url | absolute HTTPS URL | Final site root, including any subdirectory; no query/fragment |
| language | string | en or es, optionally with region code; defaults to en |
| max_age_days | integer (1–365) | Days before the build time to keep, inclusive; default 7 |
| max_items | integer (1–1000) | Global cap on unique current entries; default 100 |
| sources | array (1–100) | Source definitions |

Each source has a unique `name` (up to 100 characters), a `category` (up to 70 characters), and **exactly one** of `url` (HTTP(S) URL) or `file` (UTF-8 XML file relative to the config file's directory). Absolute local paths and paths escaping the configuration directory are rejected. Do not include credentials in source URLs.

## Feed handling

RSS items require title, link and pubDate (or Dublin Core date). Atom entries require title, an alternate link, and published (or updated). Dates must include timezone information. Invalid entries are skipped with warnings. Missing/invalid feeds produce a nonzero result unless partial builds were explicitly allowed.

Only source feed documents are fetched, with a 2 MiB payload cap per feed, a 5,000-entry cap, and a socket timeout. DTD/entity declarations and non-UTF-8 files are rejected. HTTPS-to-HTTP redirects are refused. This does not prevent every network risk: only configure trusted feeds; never expose the build command as an untrusted URL-fetching API.

Entries with publication dates later than the build clock or older than the configured age are omitted. Duplicate URLs are compared after removing fragments, explicitly listed tracking parameters and default ports. Unknown query parameters and their order are preserved. The newest unique URL is kept; only the configured maximum number of entries is published. Category pages and sitemap entries exist even when an individual category is empty.

## Output contract

- `index.html`: digest
- `categories/*.html`: category pages; file names contain a stable hash for collision resistance
- `style.css`: styling
- `sitemap.xml`: canonical page URLs
- `robots.txt`: crawler directives and sitemap link
- `entries.json`: versioned data export with title, original URL, publication time (UTC), source and category
- `.infocoms-toolkit-output`: marker permitting safe rebuilds

**Do not store extra files in generated output.** A successful build replaces it. Use a separate source directory for content and assets. A staging or recovery directory may remain if the process is interrupted; inspect before deleting. Concurrent builds to the same path are not supported.
