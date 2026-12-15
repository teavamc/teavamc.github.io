# Teavamc · Engineering Notes

The [public GitHub Wiki](https://github.com/teavamc/engineering-notes/wiki) is the source of articles. Edit Home for contributions and Research-Notes for research. Each h2 links to a project page followed by a list of full Wiki links to articles. Keep the page IDs stable.

## Publish after a Wiki change

Use Python 3.10+, Playwright, Pillow, Chromium, fontconfig and Liberation Sans. Clone the Wiki with its history for RSS and structured article dates. Keep the source repository alongside the Wiki. Pull both before subsequent builds.

```sh
git clone https://github.com/teavamc/engineering-notes.git ../engineering-notes
git clone https://github.com/teavamc/engineering-notes.wiki.git ../engineering-notes.wiki
python -m pip install playwright pillow
python -m playwright install chromium
python _build/render.py ../engineering-notes.wiki ../engineering-notes
git status --short
```

The renderer copies referenced SVGs from docs/figures to /figures/ and fails on missing or malformed sources. Commit the local copies with the generated pages. Keep original Wiki URLs stable for GitHub readers and as a fallback if a local file fails.

The renderer uses the site's bundled Markdown-it with raw HTML disabled. Both sections use _build/reader.html, wiki/reader.css, wiki/reader.js and wiki/outline.js. Edit section labels in _build/render.py, the homepage in index.html, and page summaries in _build/descriptions.json. Check any custom slug in SLUGS before publishing. Review the generated HTML, social images, sitemap.xml and feed.xml together and push to main. Review obsolete URLs manually when removing or renaming an article.

Browsers can fetch newer Markdown between builds. Crawlers and link previews use the published snapshots. Share the clean article paths listed in [the sitemap](https://teavamc.github.io/sitemap.xml). Legacy /wiki/ and ?page= links use JavaScript redirects that preserve fragments and tracking parameters.

The default build starts a temporary loopback server and checks all illustrated pages with external requests blocked. It verifies image decoding, local zoom links, a single retry against a simulated original and the text fallback. A failed check stops the build. After deployment, the same checks can run against the live site with `python _build/check_figures.py https://teavamc.github.io`.
