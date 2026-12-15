# TEAVAMC

- The homepage is the link map.
- Legacy /wiki/ links forward to /contributions/ and preserve page and section links.
- The reader at /contributions/ reads the [public GitHub Wiki](https://github.com/teavamc/engineering-notes/wiki) as Markdown. Update its Home page with second-level project headings and report lists to update the reader's index. No report files are duplicated here.
- If the reader cannot load a page, it links to the original on GitHub.
- The reader bundles Markdown-it 15.1.0 under the MIT license, with raw HTML disabled.

## Research Notes

The [Research Notes](https://teavamc.github.io/notes/) reader uses [the Research Notes index](https://github.com/teavamc/engineering-notes/wiki/Research-Notes) in the same GitHub Wiki. It does not read the contributions index or duplicate any note content.

- Create a Wiki page for the project and one Wiki page per note. Prefer an ASCII slug such as `Agent-Harness-Notes` for the page address; the link text and article title can be in any language.
- In `Research-Notes`, add each project as a second-level heading linked to its Wiki page. Under that heading, link the project's notes as a list. Use the full GitHub Wiki page links.
