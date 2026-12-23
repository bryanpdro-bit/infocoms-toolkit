# Deploying a digest

The output contains static HTML, CSS, XML, TXT and JSON files. No backend is required.

1. Set base_url in your config to the final public HTTPS address, including any path prefix.
2. Use only feeds whose publisher terms allow your use.
3. Run the build and verify its exit code.
4. Serve the generated output directory with a static host. Never publish your project root, private configuration, credentials or feed fixtures unless you intend to make them public.
5. Rebuild periodically. After publishing, verify canonical URLs and the sitemap.

## Local preview

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory dist/site
```

This server is intended for local preview, not production.

## GitHub Actions

The repository's CI workflow runs tests and builds the offline demo. To build your configured feeds on a six-hour schedule in your own repository, you can use the following job as a starting point. It does not publish anywhere; add the deployment integration of your choice. GitHub's schedule can be delayed, and your static host's deployment credentials must remain private.

```yaml
name: Build digest
on:
  workflow_dispatch:
  schedule:
    - cron: "0 */6 * * *"
permissions:
  contents: read
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - run: python -m pip install .
      - run: infocoms-toolkit build --config config.json --output dist/site
      - uses: actions/upload-artifact@v4
        with:
          name: static-digest
          path: dist/site/
```

A failed build must not deploy an empty or broken site. The default strict mode will stop the build if any configured feed cannot be fetched or parsed. Use --allow-partial only when that is a deliberate editorial choice.

## Cloudflare Pages and other static hosts

In your own site repository, configure the build command to install the toolkit and run the build, for example `python -m pip install . && infocoms-toolkit build --config config.json --output dist/site` when the repository includes the toolkit source. Use `dist/site` as the publish directory. Verify the build environment has Python 3.10 or later and network access to your configured feeds. No particular hosting provider account is required by the toolkit. The actual deployment is your responsibility.

## Build the project's public demo and Studio

From the repository root, run `python scripts/build_pages.py --output dist/pages`. This uses the included fictional feeds and copies the browser Studio source into the generated output. The build checks local links and preserves its output marker for safe rebuilds. Publish the result to a static host; the included sample base URL identifies this project's demo, so edit the example configuration before deploying a personal copy.
