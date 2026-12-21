# Teavamc · Engineering Notes

The [public GitHub Wiki](https://github.com/teavamc/engineering-notes/wiki) is the source of articles. Edit Home for contributions and Research-Notes for research. Each h2 links to a project page followed by a list of full Wiki links to articles. Keep the page IDs stable.

The [AgentTeams research note](https://github.com/teavamc/engineering-notes/blob/main/docs/agentteams-task-reliability.md) ships through the archive and site PRs. Until the Wiki lists it, the renderer reads the Markdown, figures and publication date from the archive checkout and includes it under Agent Infra. The Wiki checkout stays unchanged.

## Chinese and English

The default browser language is Simplified Chinese. The header switches between paired routes and remembers an explicit choice. English URLs and chapter IDs stay stable. Chinese pages live at /zh/, /zh/notes/ and /zh/contributions/. Both editions share the original article's analytics key. Rattle retains its own bilingual paths.

Use the [publication skill](https://github.com/teavamc/engineering-notes/blob/main/.agents/skills/site-publisher/SKILL.md) for changes. The agent writes translations before publication. The static builder and readers require no translation service. Run the preparation pass with TEAVAMC_PREPARE_ZH=1, then run `python _build/zh_render.py --pending` to get new paragraph keys and changed metadata. Fill _build/zh/ with the reviewed translations. Preserve every [K0] style token in order. Accept reviewed metadata with `python _build/zh_render.py --accept-metadata`. Always finish with the standard build and bilingual checks below. Only deploy the complete output.

## Publish after a Wiki change

Use Python 3.10+, Playwright, Pillow, Chromium, fontconfig and Liberation Sans. Clone the Wiki with its history for RSS and structured article dates. Keep the source repository alongside the Wiki. Pull both before subsequent builds.

```sh
git clone https://github.com/teavamc/engineering-notes.git ../engineering-notes
git clone https://github.com/teavamc/engineering-notes.wiki.git ../engineering-notes.wiki
python -m pip install playwright pillow beautifulsoup4==4.13.5 -r ../engineering-notes/requirements-content.txt
python ../engineering-notes/check_content.py --wiki ../engineering-notes.wiki
python -m playwright install chromium
python _build/render.py ../engineering-notes.wiki ../engineering-notes
python _build/check_zh.py
git status --short
```

The renderer copies referenced SVGs from docs/figures to /figures/ and fails on missing or malformed sources. Commit the local copies with the generated pages. Keep original Wiki URLs stable for GitHub readers and as a fallback if a local file fails.

The renderer uses the site's bundled Markdown-it with raw HTML disabled. All three sections use _build/reader.html, wiki/reader.css, wiki/reader.js and wiki/outline.js. Edit section labels in _build/render.py, the homepage in index.html, and page summaries in _build/descriptions.json. Check any custom slug in SLUGS before publishing. Review the generated HTML, social images, sitemap.xml and feed.xml together and push to main. Review obsolete URLs manually when removing or renaming an article.

Browsers can fetch newer Markdown between builds. Crawlers and link previews use the published snapshots. Share the clean article paths listed in [the sitemap](https://teavamc.github.io/sitemap.xml). Legacy /wiki/ and ?page= links use JavaScript redirects that preserve fragments and tracking parameters.

The default build starts a temporary loopback server and checks all illustrated pages with external requests blocked. It verifies image decoding, local zoom links, a single retry against a simulated original and the text fallback. A failed check stops the build. After deployment, the same checks can run against the live site with `python _build/check_figures.py https://teavamc.github.io`.

## Rattle Wiki

Edit the trusted article fragments in `_build/rattle-zh.html` and `_build/rattle-en.html`. Keep matching h2 IDs in both languages so chapter links and language switching work. The group starts are defined in `_build/render_rattle.py`. Run `python _build/render_rattle.py` to refresh the bilingual indexes, articles, sitemap and search without the external Wiki checkout. The full render includes this step. Only the cancellation demo and language links need Rattle-specific JavaScript. Use the shared reader template and CSS for the layout.

## Article search

Use Search or Ctrl/⌘ K on any reader page. The dialog starts in the current section and can search all three sections with All. Terms match across the project, PR number, title and article text. Arrow keys select a result, Enter opens it and Escape closes the dialog.

The renderer regenerates `search.json` from article pages. Publish it alongside the HTML on every rebuild. Search loads this file on first use and runs locally in the browser. Wiki edits appear in search after the next site build.
The local build also checks search scope, result links and keyboard navigation. Run `python _build/check_search.py https://teavamc.github.io` to check the published site.

The homepage counts accepted upstream contributions per original PR. The build refreshes merged PRs from GitHub and adds only the source PRs in `INTEGRATIONS` that are not already merged. [AgentTeams #1935](https://github.com/agentscope-ai/AgentTeams/pull/1935) credits five submissions, [AgentTeams #1953](https://github.com/agentscope-ai/AgentTeams/pull/1953) credits nine more from teavamc, and [Multica #13068](https://github.com/multica-ai/multica/pull/13068) credits #13040 with a revised implementation. Keep the maintainer PR as evidence, never as an extra contribution. Run `python _build/contributors.py` to refresh the row. Incomplete searches preserve the previous snapshot. Project marks are served locally, including the [AgentTeams logo](https://github.com/agentscope-ai/AgentTeams/blob/main/docs/assets/agentteams-logo.svg) adapted to monochrome.

## Readership

See [analytics setup and reporting](_analytics/README.md) for the optional Cloudflare Worker, D1, UTM attribution, and local verification. Article dates and reading estimates work without a statistics service.

## Homepage

The homepage shows Research Notes in feed order and the latest twelve numbered contributions in two rows of small notes. Use the [archive content standard](https://github.com/teavamc/engineering-notes/blob/main/CONTENT-STANDARD.md). The Wiki supplies article titles, dates, links and reading time. The research map supplies the project name, summary and mark for each stable page ID. Store new gold marks in `brands/notes/`. Use the Teavamc mark for cross-project articles. An archive-first article uses the same card as its eventual Wiki page. While staging a legacy article without a card, the existing project mapping and introductory paragraph supply a temporary paper. Paper links remain static and the reader adds paging, keyboard navigation and title fitting.

The render also writes `contribution-previews.json` in feed order. Entries use the original site's article paths and canonical PR URLs, including resubmissions with older page IDs. The public file contains measured comparisons or a qualitative outcome. Source quotations remain in the archive. Wiki-only investigations remain in the feed and do not generate numbered previews. The static homepage uses the first twelve entries. Select the numbered link to inspect the upstream PR or the body to read the report. The section heading opens the full archive. Without JavaScript both rows still scroll horizontally. Check the generated file with `python -m unittest discover -s _build -p 'test_preview_data.py'` before publishing.

Edit `_build/reader.html` for the shared header and search dialog, `wiki/header.css` for navigation styles and `wiki/theme.js` for site-wide appearance. A full render copies the header into the homepage. The build uses `_build/social-mark.html` for social images.

Layout history lives in Git. The [last bookshelf revision](https://github.com/teavamc/teavamc.github.io/commit/bb3cb42077b303e963ecd40287c5410f9d5ad92b) and [pre-shelf revision](https://github.com/teavamc/teavamc.github.io/commit/5ff201fb9ed1212e2d905fc343225c6b49c30def) include their respective homepage and renderer. For a rollback, restore the matching templates, assets and renderer on a branch, then regenerate previews from the current Wiki. Keep published articles and analytics intact.
