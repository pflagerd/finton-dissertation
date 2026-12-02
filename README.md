# Dr. Finton's dissertation as hand-editable web pages

David J. Finton, *Cognitive Economy and the Role of Representation in On-Line Learning*,
PhD dissertation, University of Wisconsin–Madison, 2002.

Plain HTML, CSS, JavaScript and SVG. No PDF.js, no framework, no build step.
**One HTML file per PDF page**, so pagination matches the PDF.

## Layout (open the folder as a WebStorm project)

| Path | What it is |
|---|---|
| `index.html` | The way in: sends the browser straight to the cover, `pages/p001.html`. The printed Contents is `pages/p005.html`. |
| `launch`, `launch.js`, `package.json` | The launcher (`./launch`): serves the folder on a free port and opens it in your browser (see "Running it"). |
| `pages/commentary-blank.html`, `commentary.html`, `commentary-contents.html` | The Commentary, after the dissertation's last page: a blank page, its title page and its contents (see "The Commentary"). |
| `pages/w01-cognitive-economy.html` … | Write-up pages, after the last page: one full write-up each, for a phrase marked in the text (see "Marking a phrase"). |
| `pages/p001.html` … `pages/p265.html` | One file per PDF page, all 265. Edit these. PDF 1–2 are the title and copyright pages, 3–13 the front matter (printed i–xi), 14–265 printed pages 1–252. |
| `figures/` | Vector SVG cut-outs of figures, tables and display equations for PDF pages 46 onward (see below). |
| `css/dissertation.css` | The printed page: letter-size sheet, margins, Computer Modern type, headings, maths, tables. |
| `css/reader.css` | The desk around the page: page-turn arrows, marked phrases, pop-ups and their tabs, right-click menu, the line under the page. |
| `js/reader.js` | ES module loaded by every page: page-turn arrows, arrow-key paging, marked phrases and their pop-ups, the right-click menu and the annotations highlight switch, the line under the page, fit-to-screen, overfull-page warning. |
| `js/branch.js` | One line: the name of the Git branch, shown under every page when the live lookup isn't available. Change it on each branch. |
| `js/pages.js` | ES module: the page list and section headings. Generated; see below. |
| `fonts/` | CMU Serif and CMU Sans Serif (WOFF2), SIL Open Font License (`fonts/OFL.txt`). |
| `tools/convert.py` | Turns PDF pages into page files. Made every page except Chapter 1. |
| `tools/link_xrefs.py` | Turns "Figure 12", "Table 3", "Equation 44", "Section 5.2", "Chapter 6" and "[27]" into links. |
| `tools/make_pages_list.py` | Rebuilds `js/pages.js` after you add or remove page files. |
| `tools/mark_terms.py` | Marks the three title terms, "intelligent agent" and "reinforcement learning" throughout the running text, with their context tabs. Safe to re-run. |

## Running it

The pages load `js/reader.js` as an ES module, and browsers refuse modules from `file://`
pages, so serve the folder over HTTP. Any of these works:

- **The launcher**, from this folder:

  ```bash
  ./launch
  ```

  `launch` is a small bash script that runs `node launch.js` for you, so it works from
  any directory (`~/path/to/finton-dissertation/launch`) or through a symlink on your
  `PATH`. `node launch.js` does exactly the same thing.

  - `#!/usr/bin/env bash` (the first line) lets the file run as a program: `env` finds
    `bash` on your `PATH`. Docs: <https://www.gnu.org/software/coreutils/manual/html_node/env-invocation.html>
  - `readlink -f "${BASH_SOURCE[0]}"` gives the script's own full path, following
    symlinks, so it can find `launch.js` beside it. Docs:
    <https://www.gnu.org/software/coreutils/manual/html_node/readlink-invocation.html>,
    <https://www.gnu.org/software/bash/manual/html_node/Bash-Variables.html>
  - `exec node … "$@"` replaces the shell with Node and passes along any arguments you gave
    (such as `--no-open`), so Ctrl+C goes straight to the server. Docs:
    <https://www.gnu.org/software/bash/manual/html_node/Bourne-Shell-Builtins.html>

  - `node` runs the script with Node.js; `launch.js` uses only Node's built-in modules,
    so there's nothing to install.
  - It serves this folder on `127.0.0.1` (this computer only) at a port the operating
    system picks, prints the address, and opens it in your default browser with
    `xdg-open` (on macOS `open`, on Windows `start`). If no browser opens, open the
    printed address yourself.
  - `--no-open` (optional) serves without opening a browser.
  - Ctrl+C stops it. `npm start` does the same as `node launch.js`, and WebStorm lists it
    under *npm scripts* in `package.json`.

  Docs: port 0 means "pick a free port":
  <https://nodejs.org/api/net.html#serverlistenport-host-backlog-callback>;
  how the browser is started: <https://nodejs.org/api/child_process.html#child_processspawncommand-args-options>;
  `xdg-open`: <https://portland.freedesktop.org/doc/xdg-open.html>
  **`?pull`: update from GitHub without leaving the browser.** With `./launch` running,
  add `?pull` to any page's address, for example
  `http://127.0.0.1:PORT/pages/p100.html?pull`. The page opens as usual, and a pop-up in
  front of it shows the server running

  ```bash
  git pull --ff-only
  ```

  in this folder, then what git printed. `?pull` comes off the address straight away, so
  reloading doesn't pull again. Close the pop-up with its button, Esc, or a click outside
  it: if the pull brought anything new, the page reloads to show it (the button then reads
  **Close and reload**); otherwise it just closes.

  - `git pull` fetches the newest commits from GitHub (`origin`) and brings this copy up
    to date. Docs: <https://git-scm.com/docs/git-pull>
  - `--ff-only` only ever moves this copy forward to what GitHub has. If this copy has
    commits of its own that GitHub doesn't, git refuses instead of making a merge commit,
    the pop-up says "Not pulled", and nothing changes. Docs:
    <https://git-scm.com/docs/git-pull#Documentation/git-pull.txt---ff-only>
  - The page asks for the pull with `POST /_pull` (`pullFromAddress` in `js/reader.js`);
    the server (`pull` in `launch.js`) runs git directly (Node's `execFile`, no shell), in
    this folder, one pull at a time, stops it if it hasn't finished in 2 minutes
    (`PULL_TIMEOUT`), and answers with git's output as JSON. git uses the same SSH keys
    and credentials as the terminal that ran `./launch`; if your key needs a passphrase,
    the prompt appears in that terminal. Docs:
    <https://nodejs.org/api/child_process.html#child_processexecfilefile-args-options-callback>
  - Only these pages can ask: the server answers only on `127.0.0.1`, and `/_pull` takes
    only a POST from this same site (`Sec-Fetch-Site: same-origin`, or an `Origin` of this
    server) with the header `X-Finton-Pull: 1`, which another web site can't add without
    the server's leave, naming this server as its `Host`. Docs:
    <https://www.w3.org/TR/fetch-metadata/#sec-fetch-site-header>,
    <https://developer.mozilla.org/en-US/docs/Glossary/Preflight_request>
  - The pop-up is an HTML `<dialog>` (`.pull-dialog` in `css/reader.css`). Docs:
    <https://html.spec.whatwg.org/multipage/interactive-elements.html#the-dialog-element>
  - On GitHub Pages `?pull` does nothing. With WebStorm's or Python's server, there's
    nothing to run git, so the pop-up says `?pull` works only with `./launch`.
- **WebStorm**: right-click `index.html` → *Open in Browser*. WebStorm's built-in server
  serves the project (http://localhost:63342/…). Docs:
  <https://www.jetbrains.com/help/webstorm/configuring-browsers.html>
- **Terminal**, from this folder:

  ```bash
  python3 -m http.server 8000 --bind 127.0.0.1
  ```

  - `-m http.server` runs the small web server in Python's standard library.
  - `8000` is the port to listen on.
  - `--bind 127.0.0.1` listens on this computer only, so nobody else on the network can reach it.

  Then open <http://127.0.0.1:8000/>. Ctrl+C stops it.
  Docs: <https://docs.python.org/3/library/http.server.html>

Why modules need a server: <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules>

## Turning pages

Every page has two large chevrons, one each side of the sheet: the left one goes to the
previous page, the right one to the next. Each sits in a strip beside the page, as tall as
the page, so the chevron is on the page's vertical centreline and scrolls with it. They are
always visible and darken when the pointer is over their strip; clicking anywhere in the
strip turns the page. The cover has only the right one and the last page only the left one.
The keyboard's
left and right arrow keys turn pages too, as do Page Up at the top of a page and
Page Down at the bottom. So does the scroll wheel: wheeling down when the page is already
at its bottom (or fits the window) goes to the next page, and wheeling up at the top goes
to the previous one. A page taller than the window scrolls as usual until it reaches its
edge, and then a fresh flick turns it; one flick, or a trackpad's coasting, turns only one
page. Wheeling over a pop-up scrolls the pop-up. `WHEEL_PAUSE` and `WHEEL_TURN` in
`js/reader.js` set how long a pause ends a flick and how far a flick must go to turn. All of this is in `js/reader.js` (`arrows`, `placeArrows`) and the
`.turn` rules in `css/reader.css`.

## The line under each page

- **Left:** the Git branch and the first seven characters of its commit's SHA-1, such as
  `branch: master (d88375c)`.
  - **Run with `./launch`:** the server reads `.git` on every request (`/_rev.json` in
    `launch.js`), so the line shows whatever is checked out right now, branch included,
    with no restart. A detached HEAD shows as `detached HEAD (3a9ddba)`.
  - **On GitHub Pages:** there's no `.git`, so the page asks GitHub's API for the newest
    commit on the branch ([Get a commit](https://docs.github.com/en/rest/commits/commits#get-a-commit),
    with the `application/vnd.github.sha` media type) and keeps the answer for five minutes
    in that browser tab. Just after a push it can name the new commit a minute or so before
    Pages has finished publishing it.
  - **Anywhere else** (WebStorm's built-in server, say), or if either lookup fails, it
    shows the branch alone, from the one line in `js/branch.js`. On a new branch, change
    that line once and commit it there.
- **Middle:** the page's own file name (`pages/p001.html` and so on), so you know which
  file to open in WebStorm.
- **Right:** five icons, left to right:
  - **Go to the beginning** (a bar on the left with an arrow pointing to it) opens the
    cover. Its target is `FIRST_PAGE` in `js/reader.js`.
  - **Contents** (a short bulleted list) opens the dissertation's own Contents, `p005.html`.
    To have it open the Commentary's contents instead, set `CONTENTS_PAGE` in
    `js/reader.js` to `'commentary-contents.html'`.
  - **Commentary** (a speech bubble with lines in it) opens the Commentary's title page,
    `commentary.html`. Its target is `COMMENTARY_PAGE` in `js/reader.js`.
  - **Go to the end** (the mirror image) opens the very last page of the site, the last
    Commentary page. Its target is `LAST_PAGE` in `js/reader.js`.
  - **Annotations**, a small note card. It's amber while annotations are highlighted and
    dimmed grey while they're not; clicking it switches them (see below).

The branch and file name are plain text, not links, and appear when the pointer is over the
line. The code is `footLine` in `js/reader.js` and `.pagefoot` in `css/reader.css`.

## Highlighting annotations

The note-card icon under the page, the **A** key, or the right-click menu's one entry,
**Highlight annotations** (ticked while on), switches how marked phrases look:

- **On:** every marked phrase is in the bright link blue, and underlined while the pointer
  is on it. Cross-references have their dotted underline.
- **Off:** marked phrases look like the printed text until the pointer is on one; then it
  turns blue and underlined. Cross-references look printed too.

Pop-ups and links work either way. Off sets `class="annotations-off"` on `<body>`; the
markup stays in the page. It starts off, and the choice is remembered across pages in that
browser (`localStorage`, key `finton-highlight`). Shift+right-click gives the browser's own
menu. The code is under "annotations highlighted or not" and "right-click menu" in
`js/reader.js`; the looks are the `.term` rules in `css/reader.css`.

## Marking a phrase

Nothing is ever added to the look of a dissertation page: a marked phrase reads as plain
text until the pointer is over it, then turns bright blue (`#0000ee`) and underlined. What a
mark says shows only in a pop-up, on hover, tap or keyboard focus.

### With a full write-up (tabbed pop-up)

Write-ups are their own pages after the dissertation's last page, so the right-hand arrow on
page 265 leads to them: `pages/w01-cognitive-economy.html`, then `w02-…` and so on. In the
dissertation page, link the phrase to its write-up:

```html
<a class="term" href="w01-cognitive-economy.html">COGNITIVE ECONOMY</a>
```

Hovering shows a pop-up with one tab per `<section>` of the write-up, each named by the
section's `<h2>`; the first section is the **Summary** tab, which ends with a link to the full
write-up. Clicking the phrase opens the write-up page. On a touch screen the first tap shows the
pop-up and a second tap follows the link. A tab name too long for its tab ends in "…";
pointing at it shows the whole name over the tab. A section with `data-tab="no"` on its `<section>` stays on
the write-up page but gets no tab (in `w01`, Short definition, How Dr. Finton's dissertation
uses the term, and Source list).

A write-up page has `<body data-writeup="N">` and `<main class="sheet writeup">`, then an
`<h1>`, and one `<section>` per tab, each starting with its `<h2>`. Copy
`w01-cognitive-economy.html` to start a new one, then run `python3 tools/make_pages_list.py`
so the arrows include it. The pop-up reads the write-up page when it opens, so this needs
the site served over HTTP, as the pages already do.

Each write-up stays one file however long it gets: write it top to bottom and don't break it
into pages yourself. When it opens, `js/reader.js` deals its headings, paragraphs and list
items onto pages the size of the dissertation's sheet (8.5 × 11 inches, same margins) and
shows one at a time, so the arrows, the hover strips and the arrow keys turn through it like
any other page. A section or list that runs over carries on overleaf, and a heading never ends
a page. The name under the sheet says which page you're on, such as
`pages/w01-cognitive-economy.html (2 of 10)`. In the address, `#page-2` opens the second page
and `#page-last` the last (the left arrow from the next write-up uses it); any other `#id`,
such as `#ce-summary` or a context section's id, opens the page that holds it, so links into a
write-up need no page numbers. Printing a write-up prints all of it.

### The Commentary

Everything after the dissertation's last page (`p265.html`, printed page 252) is the
Commentary, in this order: a blank page (`commentary-blank.html`), the title page
`commentary.html` (COMMENTARY, set like the dissertation's title page), its contents
(`commentary-contents.html`), then the write-ups. Those three pages carry no page number.
The write-ups' pages are numbered C1, C2, C3 … straight through all of them. Each page's
number sits at the lower right. Every page after a write-up's first also has the
write-up's title (its `<h1>`) centred on the same line; the first page shows it at the top
already (`numberParts` in `js/reader.js`;
`.folio` and `.runfoot` in `css/dissertation.css`). Because a write-up's pages are made when it opens,
`js/reader.js` works out where each one starts by making the earlier write-ups' pages out of
sight and counting them; it fills in the numbers on the contents page the same way. So
editing a write-up renumbers everything after it by itself.

To add a write-up: make the file (see above), copy a line in `commentary-contents.html` and
change its file name and title, then run `python3 tools/make_pages_list.py`.

### A tab for a different sense (context tabs)

Where a term means something specifically different, add a hash naming a context section of
its write-up:

```html
<a class="term" href="w01-cognitive-economy.html#ce-ctx-storage">cognitive economy</a>
```

In the write-up, that section is `<section id="ce-ctx-storage" data-tab="context">` with its
own `<h2>` ("Here: storage in memory"). It's never one of the usual tabs: only a phrase whose
link names it gets it, as one more tab after the usual ones, and the pop-up opens on it.
Clicking the phrase opens the write-up at that section.

### The title terms throughout

`python3 tools/mark_terms.py` marks every "cognitive economy", "representation(s)",
"on-line" (with "learning" when it follows), "intelligent agent(s)" and "reinforcement learning" in the running text, and gives the context hashes
listed in its `CONTEXTS` table. It skips text already in a link, headings, the contents and
lists, the bibliography, the title and copyright pages and the hidden notes, and doesn't mark
"representational". Running it again changes nothing; `--dry-run` only counts.

### With a short note

For a few words only, wrap the phrase:

```html
<a class="term" href="#n-value-function">action value function</a>
```

and put the note in the `<section class="notes">` at the bottom of the same file. It's never
shown on the page, only in the pop-up:

```html
<aside class="note" id="n-value-function">
  <h3>Action value function</h3>
  <p>Plain-words explanation. Any HTML works here: links, <var>Q</var>(<var>s, a</var>), lists, images.</p>
</aside>
```

For a figure, table or equation, put `data-note="n-name"` on the element instead.
The browser console warns about a mark with no note, or a note with no mark.

### Trying mark colours

Marked phrases turn the browsers' own link blue (`#0000ee`), underlined, while the pointer
is over them. To try another colour, add `?marks=` and one of `site` (the darker blue
of the site's links, `#0b57a4`), `teal`, `green` or `amber` to a page's address, for example
`pages/p001.html?marks=site`. The choice is remembered across pages in that browser, and
`?marks=bright` goes back. The colours are the
`body[data-marks=…]` rules in `css/reader.css`; add or change one there and in `MARK_LOOKS`
in `js/reader.js`.


### Linking to a quoted sentence

To have a page reference open its page with the quoted sentence highlighted, wrap the
sentence on that page in `<span class="quote-target" id="q-…">…</span>` and add the id to
the link, for example `<a href="p038.html#q-cognitive-economy">p. 25</a>`. The sentence is
highlighted yellow (`.quote-target:target` in `css/reader.css`) and scrolled into view, from
a pop-up tab or a write-up page alike. Ids start with `q-` so they don't clash with the
headings' ids.

## Keeping a page to one sheet

Text reflows, so a long note *inside the text* or an edit can push words past the bottom.
The sheet then grows instead of hiding text, a red line marks where the paper ends, and the
browser console says by how much. Notes in the `<aside>`s never affect the page.

## Markup conventions

- `<p>` is an indented paragraph; `class="noindent"` follows a heading; `class="cont"` is a
  paragraph carried over from the previous page; `class="runs-on"` carries on overleaf
  (its last line stays justified).
- Maths is HTML: `<var>` for italic letters, `<sub>`/`<sup>`, and
  `<span class="ss"><sup>∗</sup><sub>1</sub></span>` for a superscript stacked over a subscript.
- `<span class="sf">up</span>` is the sans-serif type David uses for action names.
- Paragraphs are written one sentence per line so edits and diffs stay readable;
  a line break in HTML is just a space.
- Figures 1 and 2 are inline SVG drawn from the PDF's own coordinates (1 SVG unit = 1 pt).
  Tables 1 and 2 are HTML tables, generated from the rules in the text and checked
  against the PDF.

## How the pages were made

- **Chapter 1 (PDF 14–45)** was converted and then finished by hand: Figures 1 and 2 are
  inline SVG and Tables 1 and 2 are HTML tables. Don't regenerate these pages.
- **Everything else** came from `tools/convert.py`. Running text is plain HTML as in Chapter 1.
  Anything plain HTML text can't carry well (figures, tables, the algorithm boxes, display
  equations) is cut out of the PDF as a vector SVG in `figures/` and placed with an `<img>`
  at the printed position and size. Each `<img>` has the text it contains as `alt` text.
  Replace any of them with hand-written HTML or inline SVG whenever you like.
- Figures and tables are `<figure class="pdf figure" id="figure-23">` (or `table`, `id="table-10"`)
  with a `<figcaption>`; display equations are `<div class="math" id="eq-58">`.
- **Contents, List of Tables, List of Figures** (PDF 5–13) are generated lists: each entry
  links to its page and heading, figure or table, with dot leaders drawn by CSS.
- **Cross-references** in the text are `<a class="xref">` links. They read like the printed
  text, with a dotted underline. `tools/link_xrefs.py` adds them and is safe to re-run.

### Regenerating pages

Needs poppler-utils, Python 3, Pillow, NumPy and pdfminer.six (all open source). On Kubuntu:

```bash
sudo apt install poppler-utils python3-pil python3-numpy python3-pdfminer
```

- `poppler-utils` gives `pdftohtml`, `pdftotext`, `pdftoppm` and `pdftocairo`, which read the
  text, its positions and fonts, render pages, and cut out the SVGs. <https://poppler.freedesktop.org/>
- `python3-pil` is Pillow (image reading): <https://pillow.readthedocs.io/>
- `python3-numpy` is NumPy (finding drawn ink on the page): <https://numpy.org/doc/stable/>
- `python3-pdfminer` should be pdfminer.six, used to put back symbols `pdftohtml` drops
  (most of the ε's). I'm going from memory on the Ubuntu package name, so check with
  `apt show python3-pdfminer` first. Its docs: <https://pdfminersix.readthedocs.io/>

Then, from this folder:

```bash
python3 tools/convert.py ~/Downloads/dissertation.pdf 46 265 --force
python3 tools/convert.py ~/Downloads/dissertation.pdf 1 13 --force
python3 tools/link_xrefs.py
python3 tools/make_pages_list.py
```

- `tools/convert.py PDF FIRST LAST` converts PDF pages FIRST to LAST; it runs the poppler tools
  itself. Without `--force` it skips pages that already exist, so your edits are safe;
  `--force` overwrites them. Run the chapters before 1–13 so the contents can find its anchors.
- `tools/link_xrefs.py` links cross-references on PDF pages 46–265 (give `FIRST LAST` to change that).
- `tools/make_pages_list.py` rebuilds `js/pages.js`.

## Where it differs from the PDF

- Line breaks and hyphenation are the browser's, not TeX's, so lines end at different words.
  Page breaks are kept, because each page is its own file.
- CMU Serif is the 10 pt design of Computer Modern; David's PDF used the 12 pt design, which is a
  little narrower. The type is set at 11.5 pt so the lines hold about the same text; it looks
  very slightly smaller than the print. Change `--size` in `css/dissertation.css` to taste.
- Maths uses the ordinary italic rather than TeX's maths italic, so spacing and a few letter shapes in formulas differ slightly.
- Figure labels use Nimbus Sans or Liberation Sans in place of Helvetica.
- Figures, tables, algorithm boxes and display equations on pages 46 onward are pictures
  (vector SVG cut from the PDF), not text: they're sharp at any zoom but can't be searched or
  restyled until replaced by hand. A few plots are large (`p230-1.svg` is about 3 MB).
- About 1 in 4 of the converted pages (62 of 233, measured in WeasyPrint) set their last line
  lower than the PDF does, because the browser's type sets slightly looser than TeX's. The worst
  ends 10.75 in down the 11 in sheet, so it eats into the bottom margin but nothing is cut off.
  If an edit pushes a page past the paper, the sheet grows and the reader shows a red line.
- A handful of symbols with accents or slashes inside cut-outs' alt text may read oddly
  (`¨ θ`); the pictures themselves are exact.
