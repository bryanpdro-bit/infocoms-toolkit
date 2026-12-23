# InfoComs Toolkit Studio

A free, browser-based companion to the Python CLI. Import RSS or Atom, filter and inspect headlines, and download a standalone HTML digest or structured JSON. It runs without accounts, JavaScript dependencies, analytics, backend APIs or persistent storage.

[Open the public Studio](https://bryanpdro-bit.github.io/infocoms-toolkit/studio/)

## Run locally

Serve this folder instead of opening the HTML file directly (browsers generally block ES modules on file URLs).

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory web
```

Open http://127.0.0.1:8000. The interface supports Spanish and English. Load fictional example data, import a UTF-8 XML file, paste a feed, or directly fetch a public HTTPS URL with CORS access. No account is needed.

## Privacy and network boundaries

Files and pasted XML are processed in memory in your browser; reloading clears the current session. The URL import mode explicitly sends a request to the feed host, not to a toolkit backend. Requests omit credentials and referrer, reject redirects, have a 15-second timeout, and read at most 2 MiB. Local hostnames and literal IPs are refused; this is not DNS or network security enforcement. For cross-origin feeds that disallow CORS, download XML from an authorized source and open the local file. No proxy or CORS bypass is supplied.

The parser rejects DTD/entity declarations, unsupported formats, and non-UTF-8 files. It uses text nodes for UI and HTML escaping for exports. A source may contain at most 5,000 entries; up to 20 sources can be loaded. Invalid entry metadata, dates or URLs are skipped. The imported data is not uploaded or stored by Studio. An exported HTML page has only content and CSS, and contains no JavaScript.

Use sources you have permission to reuse. External headline links navigate to their source when selected. The demo uses fictional data; links under the demo's source directory illustrate the result, not actual reporting.

## Tests

```sh
node --test web/tests/core.test.mjs
```

Browser integration tests use Playwright as a **test-only** dependency. They are included in CI. To run locally with Chromium:

```sh
npm install --no-save --no-package-lock playwright@1.56.1
npx playwright install chromium
node web/tests/browser.test.mjs
```

The browser test starts a local preview server and intercepts the HTTPS fixture; it does not fetch a live publisher.
