// reader.js: page navigation and notes for one dissertation page.
// Loaded by every page as <script type="module" src="../js/reader.js">.
// It adds the page-turn arrows, turns pages with the arrow keys and the scroll wheel,
// scales the sheet to fit small screens, and shows a pop-up on each marked phrase
// (tabbed, from its write-up page, or from an <aside class="note">). Right-clicking opens a small menu
// whose "Highlight annotations" shows every marked phrase in blue, or only the one
// the pointer is on.

import { pages } from './pages.js';
import { branch } from './branch.js';

const body = document.body;
const sheet = document.querySelector('.sheet');
const here = Number(body.dataset.pdfPage);
const fileName = decodeURIComponent(location.pathname.split('/').pop() || '');
let index = pages.findIndex((p) => p.file === fileName);
if (index < 0) index = pages.findIndex((p) => p.pdf === here);
const PAGE_PX = 11 * 96; // CSS pixels in 11 inches

/* ---------- page-turn arrows ---------- */
// Two large chevrons, one each side of the sheet: left = previous page,
// right = next page. They are links filling a strip beside the page, always
// visible, a little stronger when the pointer is over the strip.
// The cover has only "next"; the last page has only "previous".
const CHEVRON = {
  prev: '<path d="M38 6 L10 48 L38 90"/>',
  next: '<path d="M10 6 L38 48 L10 90"/>',
};
const turns = {};
function arrows() {
  for (const dir of ['prev', 'next']) {
    const href = turnHref(dir);
    let a = turns[dir];
    if (!href) { if (a) { a.remove(); delete turns[dir]; } continue; }
    if (!a) {
      a = turns[dir] = document.createElement('a');
      a.className = `turn turn-${dir}`;
      a.setAttribute('aria-label', dir === 'prev' ? 'Previous page' : 'Next page');
      a.innerHTML = `<svg viewBox="0 0 48 96" width="48" height="96" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${CHEVRON[dir]}</svg>`;
      if (dir === 'prev' && turns.next) turns.next.before(a); else body.append(a);
    }
    a.setAttribute('href', href);
  }
}
// Where each arrow goes: the next or previous page of this write-up if there is one,
// otherwise the next or previous file. Going back into a write-up lands on its last page.
function turnHref(dir) {
  if (parts.length) {
    if (dir === 'prev' && part > 0) return `#page-${part}`;
    if (dir === 'next' && part < parts.length - 1) return `#page-${part + 2}`;
  }
  const p = pages[index + (dir === 'prev' ? -1 : 1)];
  if (!p) return null;
  return p.file + (dir === 'prev' && p.writeup ? '#page-last' : '');
}
function prefetchNext() {
  const next = pages[index + 1];
  if (next) {
    const link = document.createElement('link');
    link.rel = 'prefetch'; link.href = next.file;
    document.head.append(link);
  }
}

// Keep each arrow's strip in the space beside the sheet, as tall as the sheet,
// so the chevron sits on the page's vertical centreline and scrolls with it.
function placeArrows() {
  const r = sheet.getBoundingClientRect();
  document.documentElement.style.setProperty('--turn-top', `${r.top + scrollY}px`);
  document.documentElement.style.setProperty('--turn-h', `${r.height}px`);
  const vw = document.documentElement.clientWidth;
  const strip = (gap) => Math.max(56, Math.min(gap, 120));
  const lw = strip(r.left), rw = strip(vw - r.right);
  document.documentElement.style.setProperty('--turn-prev-left', `${Math.max(0, r.left - lw)}px`);
  document.documentElement.style.setProperty('--turn-prev-w', `${lw}px`);
  document.documentElement.style.setProperty('--turn-next-left', `${Math.min(r.right, vw - rw)}px`);
  document.documentElement.style.setProperty('--turn-next-w', `${rw}px`);
}

function go(dir) { const href = turnHref(dir); if (href) location.assign(new URL(href, location.href).href); }

document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input, textarea, select, [contenteditable], .pop, dialog')) {
    if (e.key === 'Escape') hidePop();
    return;
  }
  if (e.key === 'ArrowLeft' || e.key === 'PageUp') { if (e.key === 'ArrowLeft' || atTop()) go('prev'); }
  else if (e.key === 'ArrowRight' || e.key === 'PageDown') { if (e.key === 'ArrowRight' || atBottom()) go('next'); }
  else if (e.key === 'Escape') { hidePop(); closeMenu(); }
  else if ((e.key === 'a' || e.key === 'A') && !e.shiftKey) setAnnotations(!annotationsOn());
});
const atTop = () => scrollY <= 0;
const atBottom = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 2;

// The scroll wheel turns pages too. Wheeling down when the page is already at its
// bottom (or fits the window) goes to the next page; wheeling up at the top goes to the
// previous one. A page taller than the window scrolls as usual until it reaches its
// edge, and then a fresh flick turns it. One flick, or a trackpad's coasting, turns
// only one page: a turn waits for a pause in the wheel (WHEEL_PAUSE), even across the
// new page's load. Wheeling over a pop-up or the menu scrolls that, never the page.
const WHEEL_PAUSE = 300;   // ms with no wheel events that ends a flick
const WHEEL_TURN = 50;     // how far (px) a flick must go at the edge to turn the page
const WHEEL_KEY = 'finton-wheel-turn';
let wheelLast = 0, flick = null;
try { // just arrived by the wheel: the rest of that flick turns nothing here
  const turned = Number(sessionStorage.getItem(WHEEL_KEY)) || 0;
  if (Date.now() - turned < 1500) { wheelLast = Date.now(); flick = { dir: 'next', done: true }; }
} catch { /* storage blocked */ }
addEventListener('wheel', (e) => {
  if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return; // zoom or sideways
  if (e.target.closest?.('.pop, .ctxmenu, dialog, input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return;
  const now = Date.now();
  const dir = e.deltaY > 0 ? 'next' : 'prev';
  if (now - wheelLast > WHEEL_PAUSE || !flick || flick.dir !== dir) {
    // a new flick: it can turn the page only if the page is already at that edge
    flick = { dir, sum: 0, done: now - wheelLast <= WHEEL_PAUSE, edge: dir === 'next' ? atBottom() : atTop() };
  }
  wheelLast = now;
  if (flick.done || !flick.edge) return;
  flick.sum += Math.abs(e.deltaY) * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
  if (flick.sum < WHEEL_TURN || !turnHref(dir)) return;
  flick.done = true;
  try { sessionStorage.setItem(WHEEL_KEY, String(now)); } catch { /* storage blocked */ }
  hidePop();
  go(dir);
}, { passive: true });

/* ---------- write-ups on dissertation-size pages ---------- */
// A write-up stays one HTML file, so its pop-up tabs and #anchors keep working and it
// is edited as one page. Once the fonts have loaded, its blocks (headings, paragraphs,
// list items) are dealt out onto pages the size of the dissertation's sheet, with the
// same margins, and one page is shown at a time. A section or list that runs over
// carries on overleaf; a heading never ends a page. #page-2 in the address shows the
// second page and #page-last the last; any other #id shows the page holding it.
const isWriteup = sheet.classList.contains('writeup');
let parts = [], part = 0, fileLabel = null;

function paginate(sheet) {
  const cs = getComputedStyle(sheet);
  const room = PAGE_PX - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
  // The blocks in reading order, each with the containers it sits in (a section, a list).
  const units = [];
  const walk = (el, path) => {
    for (const n of [...el.childNodes]) {
      if (n.nodeType === 3 && !n.textContent.trim()) continue;
      if (n.nodeType === 8) continue;
      if (n.nodeType === 1 && (n.tagName === 'SECTION' || n.tagName === 'UL' || n.tagName === 'OL')) walk(n, [...path, n]);
      else units.push({ node: n, path });
    }
  };
  walk(sheet, []);
  const containers = new Set(units.flatMap((u) => u.path));
  containers.forEach((c) => c.replaceChildren());
  sheet.replaceChildren();

  const used = new Set();      // containers already on an earlier page
  const placed = new Map();    // an ordered list's items placed so far
  let page, here, onPage;      // here: container -> its copy on this page
  const newPage = () => {
    page = document.createElement('div');
    page.className = 'wpage';
    sheet.append(page);
    here = new Map(); onPage = [];
  };
  const put = (u) => {
    let parent = page;
    for (const c of u.path) {
      let copy = here.get(c);
      if (!copy) {
        if (!used.has(c)) { copy = c; used.add(c); }
        else {
          copy = c.cloneNode(false);
          copy.removeAttribute('id');
          copy.setAttribute('data-cont', '');
          if (c.tagName === 'OL') copy.start = (c.start || 1) + (placed.get(c) || 0);
        }
        here.set(c, copy);
        parent.append(copy);
      }
      parent = copy;
    }
    parent.append(u.node);
    const list = u.path[u.path.length - 1];
    if (list && list.tagName === 'OL' && u.node.tagName === 'LI') placed.set(list, (placed.get(list) || 0) + 1);
    onPage.push(u);
  };
  const take = (u) => { // undo put(u), the last block on this page
    const parent = u.node.parentNode;
    u.node.remove();
    const list = u.path[u.path.length - 1];
    if (list && list.tagName === 'OL' && u.node.tagName === 'LI') placed.set(list, placed.get(list) - 1);
    for (let el = parent, i = u.path.length - 1; el !== page && !el.hasChildNodes(); i--) {
      const up = el.parentNode;
      el.remove();
      here.delete(u.path[i]);
      if (el === u.path[i]) used.delete(u.path[i]);
      el = up;
    }
    onPage.pop();
  };
  const isHeading = (n) => n.nodeType === 1 && /^H[1-6]$/.test(n.tagName);
  newPage();
  for (const u of units) {
    put(u);
    if (page.offsetHeight <= room || onPage.length === 1) continue;
    take(u);
    const carry = [];
    while (onPage.length > 1 && isHeading(onPage[onPage.length - 1].node)) {
      const h = onPage[onPage.length - 1]; take(h); carry.unshift(h);
    }
    newPage();
    carry.forEach(put);
    put(u);
  }
  return [...sheet.querySelectorAll(':scope > .wpage')];
}

/* ---------- the Commentary's page numbers ---------- */
// After the dissertation come a blank page, the Commentary's title page, its contents
// and the write-ups, whose pages are numbered C1, C2, ... straight through all of them.
// A write-up's pages are made when it opens, so the number its first page gets depends
// on how many pages the write-ups before it make. To find out, reader.js makes those
// pages too, out of sight, and counts them.
const commentaryFiles = pages.filter((p) => p.writeup).map((p) => p.file);
const counted = new Map(); // file -> Promise<number of pages>
function countPages(file) {
  if (!counted.has(file)) {
    counted.set(file, fetch(file).then((r) => {
      if (!r.ok) throw new Error(`${file}: ${r.status}`);
      return r.text();
    }).then((text) => {
      const src = new DOMParser().parseFromString(text, 'text/html').querySelector('main.sheet.writeup');
      const box = document.createElement('main');
      box.className = 'sheet writeup measure';
      box.setAttribute('aria-hidden', 'true');
      box.append(...[...src.childNodes].map((n) => document.importNode(n, true)));
      body.append(box);
      const n = paginate(box).length;
      box.remove();
      return n;
    }));
  }
  return counted.get(file);
}
// The C-number of a write-up's first page.
async function commentaryStart(file) {
  let n = 1;
  for (const f of commentaryFiles) {
    if (f === file) return n;
    n += f === fileName && parts.length ? parts.length : await countPages(f);
  }
  throw new Error(`${file} is not in js/pages.js`);
}
// Each page's foot carries its number at the right (C1, C2, ...). Every page after a
// write-up's first also has, centred on the same line, the write-up's title (its <h1>);
// the first page already shows that title at its top.
function numberParts() {
  const h1 = sheet.querySelector('h1');
  const article = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : '';
  commentaryStart(fileName).then((start) => {
    parts.forEach((p, i) => {
      const folio = document.createElement('div');
      folio.className = 'folio';
      folio.textContent = `C${start + i}`;
      p.prepend(folio);
      if (i === 0 || !article) return;
      const running = document.createElement('div');
      running.className = 'runfoot';
      running.textContent = article;
      p.prepend(running);
    });
  }).catch((e) => console.warn(`Couldn't number the Commentary's pages: ${e.message}`));
}
// On the Commentary's contents: <span class="toc-page" data-cstart="w01-....html">.
function fillContents() {
  for (const el of sheet.querySelectorAll('[data-cstart]')) {
    commentaryStart(el.dataset.cstart).then((n) => { el.textContent = `C${n}`; })
      .catch((e) => console.warn(`Couldn't find the first page of ${el.dataset.cstart}: ${e.message}`));
  }
}

function showPart(n, scroll) {
  part = Math.max(0, Math.min(parts.length - 1, n));
  parts.forEach((p, i) => { p.hidden = i !== part; });
  if (fileLabel) fileLabel.textContent = fileLabel.dataset.name + (parts.length > 1 ? ` (${part + 1} of ${parts.length})` : '');
  arrows();
  if (scroll) {
    const el = hashTarget();
    if (el) el.scrollIntoView({ block: 'start' }); else scrollTo(0, 0);
  }
}
function hashTarget() {
  const id = decodeURIComponent(location.hash.slice(1));
  return (id && !/^page-/.test(id) && document.getElementById(id)) || null;
}
function partFromHash() {
  const id = decodeURIComponent(location.hash.slice(1));
  const m = /^page-(\d+|last)$/.exec(id);
  if (m) return m[1] === 'last' ? parts.length - 1 : Number(m[1]) - 1;
  const el = hashTarget();
  const i = el ? parts.findIndex((p) => p.contains(el)) : -1;
  return i < 0 ? (id ? part : 0) : i;
}
if (isWriteup) {
  sheet.classList.add('paging');
  addEventListener('hashchange', () => { if (parts.length) showPart(partFromHash(), true); });
}

/* ---------- fit the sheet to small screens ---------- */
function fit() {
  const avail = document.documentElement.clientWidth - 24;
  const f = Math.min(1, avail / (8.5 * 96));
  sheet.style.setProperty('--fit', f.toFixed(4));
  if (foot) foot.style.setProperty('--fit', f.toFixed(4));
  return f;
}

/* ---------- marked phrases and their pop-ups ---------- */
// Two kinds of mark, both shown only as a pop-up (nothing is added to the page):
//  - <a class="term" href="w01-name.html">: a phrase with a full write-up on one of the
//    write-up pages after the dissertation. Its pop-up has tabs: one per <section> of
//    the write-up, named by the section's <h2>, Summary first. Clicking the phrase
//    opens the write-up page.
//    A context tab: href="w01-name.html#ce-ctx-name" adds one more tab after the usual
//    ones, from the write-up's <section id="ce-ctx-name" data-tab="context">, and
//    opens the pop-up on it. Such sections are never one of the usual tabs, so the
//    phrase elsewhere keeps the usual tabs only.
//  - <a class="term" href="#n-name"> or data-note="n-name" on a figure: a short note
//    kept in an <aside class="note" id="n-name"> in the page's notes section, which is
//    never shown on the page itself, only in the pop-up.
// On a touch screen the first tap shows the pop-up and a second tap follows the link.
const marks = new Map(); // key -> { kind: 'writeup' | 'note', url | aside, anchors[] }
function collectMarks() {
  const anchors = [...sheet.querySelectorAll('a.term[href], [data-note]')];
  for (const a of anchors) {
    const href = a.getAttribute('href') || '';
    let key, rec;
    if (a.dataset.note || href.startsWith('#')) {
      key = a.dataset.note || decodeURIComponent(href.slice(1));
      const aside = document.getElementById(key);
      if (!aside || !aside.matches('.note')) {
        console.warn(`Note "${key}" is marked on the page but there is no <aside class="note" id="${key}">.`, a);
        continue;
      }
      rec = marks.get(key) || { kind: 'note', aside, anchors: [] };
    } else {
      const [url, ctx] = new URL(href, location.href).href.split('#');
      key = ctx ? `${url}#${ctx}` : url;
      rec = marks.get(key) || { kind: 'writeup', url, ctx: ctx ? decodeURIComponent(ctx) : '', anchors: [] };
    }
    marks.set(key, rec);
    rec.anchors.push(a);
    if (!a.matches('a')) { a.tabIndex = 0; a.setAttribute('role', 'button'); }
    a.setAttribute('aria-haspopup', 'dialog');
    a.addEventListener('mouseenter', () => showSoon(key, a));
    a.addEventListener('mouseleave', hideSoon);
    a.addEventListener('focus', () => showPop(key, a));
    a.addEventListener('blur', hideSoon);
    const goes = rec.kind === 'writeup';
    a.addEventListener('click', (e) => {
      const open = pop.dataset.for === key && !pop.hidden;
      if (goes) {
        if (matchMedia('(hover: hover)').matches || open) return; // follow the link
        e.preventDefault(); showPop(key, a); return;
      }
      e.preventDefault();
      if (open && !matchMedia('(hover: hover)').matches) { hidePop(); return; }
      showPop(key, a);
    });
    if (a.matches('[data-note]:not(a)')) a.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); a.click(); }
    });
  }
  for (const note of document.querySelectorAll('.notes .note')) {
    if (!marks.has(note.id)) console.warn(`Note "${note.id}" is not marked anywhere on the page.`);
  }
}

// Lights the mark whose pop-up is open. A phrase (class="term") lights only where the
// pop-up was opened, so one hover doesn't turn every "representation" on the page
// blue; a marked figure lights wherever it is marked.
let popAnchor = null;
function light(key, on) {
  const rec = marks.get(key);
  if (rec) rec.anchors.forEach((a) => a.classList.toggle('on', on && (!a.classList.contains('term') || a === popAnchor)));
}

// A write-up's tabs, read once per page from the write-up page itself.
const writeups = new Map(); // url -> Promise<{ tabs: [{ name, nodes[] }], contexts: Map(id -> tab) }>
function loadWriteup(url) {
  if (!writeups.has(url)) {
    writeups.set(url, fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
      return r.text();
    }).then((text) => {
      const doc = new DOMParser().parseFromString(text, 'text/html');
      const base = new URL(url);
      const asTab = (sec) => {
        const h = sec.querySelector('h2');
        const nodes = [...sec.childNodes].filter((n) => n !== h).map((n) => document.importNode(n, true));
        // Keep the write-up's own relative links pointing where they did there.
        const holder = document.createElement('div'); holder.append(...nodes);
        for (const l of holder.querySelectorAll('a[href]')) {
          const raw = l.getAttribute('href');
          if (!/^[a-z]+:|^#/i.test(raw)) l.setAttribute('href', new URL(raw, base).href);
        }
        return { name: (h ? h.textContent : 'Section').replace(/\s+/g, ' ').trim(), nodes: [...holder.childNodes] };
      };
      const tabs = [...doc.querySelectorAll('.writeup > section:not([data-tab="no"]):not([data-tab="context"])')].map(asTab);
      const contexts = new Map([...doc.querySelectorAll('.writeup > section[data-tab="context"][id]')].map((sec) => [sec.id, asTab(sec)]));
      return { tabs, contexts };
    }));
  }
  return writeups.get(url);
}

/* ---------- pop-up ---------- */
const pop = document.createElement('div');
pop.className = 'pop'; pop.hidden = true; pop.setAttribute('role', 'dialog');
pop.addEventListener('mouseenter', () => clearTimeout(hideTimer));
pop.addEventListener('mouseleave', hideSoon);
pop.addEventListener('focusin', () => clearTimeout(hideTimer));
pop.addEventListener('focusout', (e) => { if (!pop.contains(e.relatedTarget)) hideSoon(); });
let hideTimer = 0, showTimer = 0, showing = 0;

function showSoon(key, a) { clearTimeout(hideTimer); clearTimeout(showTimer); showTimer = setTimeout(() => showPop(key, a), 120); }
function hideSoon() { clearTimeout(showTimer); clearTimeout(hideTimer); hideTimer = setTimeout(hidePop, 250); }

function showPop(key, a) {
  clearTimeout(hideTimer);
  const rec = marks.get(key);
  if (!rec) return;
  if (pop.dataset.for === key && !pop.hidden) {
    if (a !== popAnchor) { popAnchor = a; light(key, true); placePop(a); }
    return;
  }
  popAnchor = a;
  for (const other of marks.keys()) if (other !== key) light(other, false);
  pop.dataset.for = key;
  pop.hidden = false;
  light(key, true);
  const ticket = ++showing;
  if (rec.kind === 'note') {
    pop.classList.remove('tabbed');
    pop.setAttribute('aria-label', 'Note');
    pop.replaceChildren(...[...rec.aside.childNodes].map((n) => n.cloneNode(true)));
    placePop(a);
    return;
  }
  pop.classList.add('tabbed');
  pop.setAttribute('aria-label', a.textContent.trim());
  pop.replaceChildren(Object.assign(document.createElement('p'), { className: 'pop-wait', textContent: 'Loading…' }));
  placePop(a);
  loadWriteup(rec.url).then(({ tabs, contexts }) => {
    if (ticket !== showing || pop.hidden) return;
    const here = rec.ctx && contexts.get(rec.ctx);
    if (rec.ctx && !here) console.warn(`The write-up ${rec.url} has no <section id="${rec.ctx}" data-tab="context">.`);
    buildTabs(here ? [...tabs, here] : tabs, rec.url, here ? tabs.length : 0);
    placePop(a);
  }).catch((err) => {
    if (ticket !== showing || pop.hidden) return;
    console.warn(`Couldn't read the write-up ${rec.url}: ${err.message}`);
    const p = document.createElement('p');
    p.innerHTML = 'The write-up couldn’t be loaded here. <a></a>';
    Object.assign(p.querySelector('a'), { href: rec.url, textContent: 'Open the write-up' });
    pop.replaceChildren(p);
    placePop(a);
  });
}

function placePop(a) {
  const r = a.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const w = pop.offsetWidth;
  const left = Math.max(12, Math.min(r.left + scrollX, scrollX + vw - w - 12));
  let top = r.bottom + scrollY + 6;
  if (r.bottom + pop.offsetHeight + 12 > innerHeight && r.top > pop.offsetHeight + 12) top = r.top + scrollY - pop.offsetHeight - 6;
  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;
}

// Tabs: Summary first, then one per section, then a context tab if the phrase has
// one (and the pop-up opens on it). A name too long for its tab ends in
// "…"; pointing at it (or keyboard focus) lays the whole name over the tab, as wide
// as it needs. The Summary tab ends with a link to the write-up page.
function buildTabs(tabs, url, first = 0) {
  const list = document.createElement('div');
  list.className = 'tabs'; list.setAttribute('role', 'tablist');
  const panel = document.createElement('div');
  panel.className = 'tabpanel'; panel.setAttribute('role', 'tabpanel'); panel.tabIndex = 0;
  const full = document.createElement('div');
  full.className = 'tabfull'; full.hidden = true; full.setAttribute('aria-hidden', 'true');
  const buttons = tabs.map((t, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tab'; b.setAttribute('role', 'tab');
    b.textContent = t.name; b.id = `pop-tab-${i}`;
    b.addEventListener('click', () => select(i));
    b.addEventListener('mouseenter', () => showFull(b));
    b.addEventListener('mouseleave', () => { full.hidden = true; });
    b.addEventListener('focus', () => showFull(b));
    b.addEventListener('blur', () => { full.hidden = true; });
    return b;
  });
  list.append(...buttons);
  list.addEventListener('keydown', (e) => {
    const i = buttons.indexOf(document.activeElement);
    if (i < 0) return;
    let j = null;
    if (e.key === 'ArrowRight') j = (i + 1) % buttons.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + buttons.length) % buttons.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = buttons.length - 1;
    if (j === null) return;
    e.preventDefault(); e.stopPropagation();
    select(j); buttons[j].focus();
  });
  function select(i) {
    buttons.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
    panel.setAttribute('aria-labelledby', buttons[i].id);
    panel.replaceChildren(...tabs[i].nodes.map((n) => n.cloneNode(true)));
    if (i === 0) {
      const p = document.createElement('p'); p.className = 'see';
      p.append(Object.assign(document.createElement('a'), { href: url, textContent: 'Read the full write-up, with sources' }));
      panel.append(p);
    }
    panel.scrollTop = 0;
    if (!full.hidden) showFull(buttons[i]);
  }
  function showFull(b) {
    if (b.scrollWidth <= b.clientWidth + 1) { full.hidden = true; return; }
    full.textContent = b.textContent;
    full.classList.toggle('selected', b.getAttribute('aria-selected') === 'true');
    full.hidden = false;
    const pr = pop.getBoundingClientRect(), br = b.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    let left = br.left - pr.left;
    const w = Math.max(full.offsetWidth, br.width);
    full.style.minWidth = `${br.width}px`;
    if (pr.left + left + w > vw - 8) left = Math.max(8 - pr.left, vw - 8 - w - pr.left);
    full.style.left = `${left}px`;
    full.style.top = `${br.top - pr.top}px`;
    full.style.height = `${br.height}px`;
  }
  pop.replaceChildren(list, panel, full);
  select(first);
}

function hidePop() {
  if (pop.hidden) return;
  light(pop.dataset.for, false);
  popAnchor = null;
  pop.hidden = true;
  delete pop.dataset.for;
}
document.addEventListener('click', (e) => {
  if (!pop.hidden && !e.target.closest?.('.pop, .term, [data-note]')) hidePop();
});

/* ---------- warn when an edit has overfilled the page ---------- */
function checkFit() {
  if (isWriteup) return; // write-ups are dealt onto as many pages as they need
  const f = Number(sheet.style.getPropertyValue('--fit')) || 1;
  const tall = sheet.getBoundingClientRect().height / f;
  const over = tall > PAGE_PX + 1;
  sheet.classList.toggle('overfull', over);
  if (over) console.warn(`This page runs ${Math.round((tall - PAGE_PX) * 0.75)} pt past the bottom of the sheet (red line).`);
}

/* ---------- the line under the sheet ---------- */
// Left: the Git branch these pages are from (js/branch.js). Middle: the page's file
// name, such as "pages/p001.html". Both are read-only and appear when the pointer
// is over the line. Right: icons that go to the beginning, the Contents, the
// Commentary and the end, then a small note icon, amber while annotations are
// highlighted and dimmed grey while they're not; clicking it switches them.
const NOTE_ICON = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 3.5h12a1 1 0 0 1 1 1v8.5l-4.5 4.5H4a1 1 0 0 1-1-1v-12a1 1 0 0 1 1-1z"/><path d="M17 13h-3.5a1 1 0 0 0-1 1v3.5"/><path d="M6.5 7.5h7M6.5 10.5h4.5"/></svg>';
// Where the icons beside it go. To have the contents icon open the Commentary's
// contents instead, change CONTENTS_PAGE to 'commentary-contents.html'. FIRST_PAGE is
// the cover; LAST_PAGE is the very last page of the site (the last write-up's last page).
const CONTENTS_PAGE = 'p005.html';
const COMMENTARY_PAGE = 'commentary.html';
const FIRST_PAGE = pages[0].file;
const LAST_PAGE = pages[pages.length - 1].file + (pages[pages.length - 1].writeup ? '#page-last' : '');
const ICON = (d) => `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
const FIRST_ICON = ICON('<path d="M4 4v12"/><path d="M16.5 10H7.5"/><path d="M11 6.5 7.5 10l3.5 3.5"/>');
// A speech bubble with two lines of text in it, for the Commentary.
const COMMENTARY_ICON = ICON('<path d="M4.5 3.5h11a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H8l-3.5 3v-3a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z"/><path d="M6 7.5h8"/><path d="M6 11h5"/>');
const LAST_ICON = ICON('<path d="M16 4v12"/><path d="M3.5 10h9"/><path d="M9 6.5l3.5 3.5L9 13.5"/>');
const CONTENTS_ICON = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3.5 5.5h.01M3.5 10h.01M3.5 14.5h.01" stroke-width="2.6"/><path d="M7.5 5.5h9M7.5 10h9M7.5 14.5h6"/></svg>';
let foot = null, annButton = null;
function footLine() {
  const name = (pages[index] && pages[index].file) || location.pathname.split('/').pop();
  foot = document.createElement('div');
  foot.className = 'pagefoot';
  const b = document.createElement('span'); b.className = 'branch'; b.textContent = `branch: ${branch}`;
  showRevision(b);
  const f = fileLabel = document.createElement('span'); f.className = 'pagefile'; f.dataset.name = f.textContent = `pages/${name}`;
  annButton = document.createElement('button');
  annButton.type = 'button'; annButton.className = 'ann-icon'; annButton.innerHTML = NOTE_ICON;
  annButton.addEventListener('click', () => setAnnotations(!annotationsOn()));
  const iconLink = (href, svg, label, title) => {
    const a = document.createElement('a');
    a.className = 'foot-icon'; a.href = href; a.innerHTML = svg;
    a.setAttribute('aria-label', label); a.title = title;
    if (fileName === href.split('#')[0]) a.setAttribute('aria-current', 'page');
    return a;
  };
  const icons = document.createElement('span'); icons.className = 'foot-icons';
  icons.append(
    iconLink(FIRST_PAGE, FIRST_ICON, 'First page', 'Go to the beginning (the cover)'),
    iconLink(CONTENTS_PAGE, CONTENTS_ICON, 'Contents', 'Go to the Contents'),
    iconLink(COMMENTARY_PAGE, COMMENTARY_ICON, 'Commentary', 'Commentary'),
    iconLink(LAST_PAGE, LAST_ICON, 'Last page', 'Go to the end (the last page)'),
    annButton,
  );
  foot.append(b, f, icons);
  sheet.after(foot);
}

// The short commit hash after the branch, as in "branch: master (d88375c)".
// Run by ./launch, the server reads .git on each request (/_rev.json), so this is
// whatever is checked out right now, branch included. On GitHub Pages there is no
// .git, so it asks GitHub for the newest commit on the branch (kept for 5 minutes
// in this tab). Anywhere else, or if either fails, the line shows the branch alone.
async function showRevision(label) {
  const shown = (name, sha) => {
    const who = name === null ? 'detached HEAD' : `branch: ${name || branch}`;
    label.textContent = sha ? `${who} (${sha.slice(0, 7)})` : who;
  };
  if (!location.hostname.endsWith('.github.io')) {
    try {
      const r = await fetch('../_rev.json', { cache: 'no-store' });
      if (r.ok) {
        const rev = await r.json();
        if (rev && rev.sha) shown(rev.branch, rev.sha);
      }
    } catch { /* not served by ./launch */ }
    return;
  }
  const owner = location.hostname.split('.')[0];
  const repo = location.pathname.split('/')[1];
  if (!repo) return;
  const key = `finton-rev:${repo}:${branch}`;
  try {
    const kept = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (kept && Date.now() - kept.at < 5 * 60 * 1000) return shown(branch, kept.sha);
  } catch { /* storage blocked */ }
  try {
    const r = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits/${encodeURIComponent(branch)}`,
      { headers: { Accept: 'application/vnd.github.sha' } });
    const sha = r.ok ? (await r.text()).trim() : '';
    if (!/^[0-9a-f]{40,64}$/.test(sha)) return;
    try { sessionStorage.setItem(key, JSON.stringify({ sha, at: Date.now() })); } catch { /* storage blocked */ }
    shown(branch, sha);
  } catch { /* offline or rate-limited: branch alone */ }
}

/* ---------- ?pull: git pull, shown in a pop-up ---------- */
// With ./launch running, adding ?pull to a page's address asks the server to run
// git pull --ff-only (POST /_pull in launch.js) and shows what git printed in a pop-up
// in front of the page. ?pull comes off the address at once, so reloading doesn't pull
// again. Closing the pop-up (its button, Esc, or a click outside it) reloads the page if
// the pull brought anything new, and otherwise just closes it. On GitHub Pages there is
// no server to run git, so ?pull is left alone and nothing happens.
function pullFromAddress() {
  const asked = new URLSearchParams(location.search);
  if (!asked.has('pull') || location.hostname.endsWith('.github.io')) return;
  asked.delete('pull');
  const q = asked.toString();
  history.replaceState(history.state, '', location.pathname + (q ? `?${q}` : '') + location.hash);

  const dlg = document.createElement('dialog');
  dlg.className = 'pull-dialog';
  dlg.innerHTML = '<h2></h2><pre></pre><div class="pull-buttons"><button type="button" autofocus>Close</button></div>';
  const [title, out, button] = [dlg.querySelector('h2'), dlg.querySelector('pre'), dlg.querySelector('button')];
  title.textContent = 'Pulling from GitHub…';
  out.textContent = '$ git pull --ff-only';
  let changed = false;
  button.addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });   // outside the box
  dlg.addEventListener('close', () => { dlg.remove(); if (changed) location.reload(); });
  body.append(dlg);
  hidePop();
  if (dlg.showModal) dlg.showModal(); else dlg.open = true;

  fetch('../_pull', { method: 'POST', headers: { 'X-Finton-Pull': '1' }, cache: 'no-store' })
    .then((r) => r.json().catch(() => { throw new Error(r.status === 404 || r.status === 405
      ? 'This server can\'t run git. ?pull works only with ./launch.' : `The server answered ${r.status}.`); }))
    .then((res) => {
      changed = Boolean(res.changed);
      title.textContent = res.title || (res.ok ? 'Done.' : 'git pull failed.');
      dlg.classList.toggle('bad', !res.ok);
      out.textContent = `$ git pull --ff-only\n${res.output || '(git printed nothing)'}`;
      button.textContent = changed ? 'Close and reload' : 'Close';
    })
    .catch((e) => {
      title.textContent = e.message.startsWith('This server') ? e.message : `Couldn't reach the server: ${e.message}`;
      dlg.classList.add('bad');
    });
}

/* ---------- annotations highlighted or not ---------- */
// On: every marked phrase is shown in blue, and underlined when the pointer is on it;
// cross-references have their dotted underline. Off (body.annotations-off): marked
// phrases look like the printed text until the pointer is on one, and then it turns
// blue and underlined; cross-references look printed too. Pop-ups work either way.
// It starts off, and the choice is remembered across pages in this browser.
// (The key is new: under the old key, "on" meant marks shown only when pointed at.)
const ANN_KEY = 'finton-highlight';
const annotationsOn = () => !body.classList.contains('annotations-off');
function setAnnotations(on, remember = true) {
  body.classList.toggle('annotations-off', !on);
  menuItem.setAttribute('aria-checked', String(on));
  if (annButton) {
    annButton.setAttribute('aria-pressed', String(on));
    annButton.setAttribute('aria-label', 'Highlight annotations');
    annButton.title = on
      ? 'Annotations are highlighted: click (or press A) to show them only when pointed at'
      : 'Annotations show when pointed at: click (or press A) to highlight them all';
  }
  if (remember) try { localStorage.setItem(ANN_KEY, on ? 'on' : 'off'); } catch { /* storage blocked: just not remembered */ }
}
function savedAnnotations() {
  try { return localStorage.getItem(ANN_KEY) === 'on'; } catch { return false; }
}

/* ---------- trying out mark colours ---------- */
// Marked phrases are the browsers' own link blue (#0000ee). Add ?marks=site (the
// darker blue of the site's links), teal, green or amber to a page's address to try a
// different colour; it's remembered across pages in this browser. ?marks=bright goes
// back to the default. The looks are the body[data-marks] rules
// in css/reader.css.
const MARK_KEY = 'finton-marks';
const MARK_LOOKS = ['bright', 'site', 'teal', 'green', 'amber'];
function markLook() {
  const asked = new URLSearchParams(location.search).get('marks');
  if (MARK_LOOKS.includes(asked)) { try { localStorage.setItem(MARK_KEY, asked); } catch { /* not remembered */ } return asked; }
  try { const saved = localStorage.getItem(MARK_KEY); if (MARK_LOOKS.includes(saved)) return saved; } catch { /* storage blocked */ }
  return 'bright';
}
body.dataset.marks = markLook();

/* ---------- right-click menu ---------- */
// Replaces the browser's own menu with one entry, "Highlight annotations" (a tick
// when on). Shift+right-click still gives the browser's own menu.
const menu = document.createElement('div');
menu.className = 'ctxmenu'; menu.hidden = true; menu.setAttribute('role', 'menu');
menu.innerHTML = '<button type="button" class="ctxitem" role="menuitemcheckbox" aria-checked="true"><span class="tick" aria-hidden="true"></span><span>Highlight annotations</span><kbd>A</kbd></button>';
const menuItem = menu.querySelector('.ctxitem');
menuItem.addEventListener('click', () => { setAnnotations(!annotationsOn()); closeMenu(); });
menu.addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); closeMenu(); } });

function openMenu(x, y) {
  menu.hidden = false;
  const vw = document.documentElement.clientWidth, vh = innerHeight;
  menu.style.left = `${Math.max(4, Math.min(x, vw - menu.offsetWidth - 4))}px`;
  menu.style.top = `${Math.max(4, Math.min(y, vh - menu.offsetHeight - 4))}px`;
  menuItem.focus({ preventScroll: true });
}
function closeMenu() {
  if (menu.hidden) return;
  const hadFocus = menu.contains(document.activeElement);
  menu.hidden = true;
  if (hadFocus && opener && opener.isConnected) opener.focus({ preventScroll: true });
}
let opener = null;
document.addEventListener('contextmenu', (e) => {
  if (e.shiftKey || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  e.preventDefault();
  hidePop();
  opener = document.activeElement;
  let x = e.clientX, y = e.clientY;
  if (!x && !y) { // opened from the keyboard's menu key: put it by the focused thing or the page
    const r = (opener && opener !== body ? opener : sheet).getBoundingClientRect();
    x = r.left + 12; y = Math.max(r.top, 0) + 12;
  }
  openMenu(x, y);
});
document.addEventListener('pointerdown', (e) => { if (!menu.contains(e.target)) closeMenu(); }, true);
addEventListener('scroll', closeMenu, { passive: true });
addEventListener('blur', closeMenu);

/* ---------- start ---------- */
arrows();
prefetchNext();
footLine();
body.append(pop, menu);
setAnnotations(savedAnnotations(), false);
pullFromAddress();
collectMarks();
fit();
const relayout = () => { fit(); placeArrows(); checkFit(); };
placeArrows();
// Pictures loading or an overfull page change the sheet's height: keep the arrows centred on it.
if ('ResizeObserver' in window) new ResizeObserver(() => placeArrows()).observe(sheet);
// Pages are made only once the page's fonts are in, since their size sets where each
// page ends. document.fonts.ready alone can come before the fonts are even asked for.
const fontsIn = document.fonts
  ? Promise.all([...document.fonts].map((f) => f.load().catch(() => {}))).then(() => document.fonts.ready)
  : Promise.resolve();
fontsIn.then(() => {
  if (isWriteup) { // measure at full size, then show the page the address asks for
    sheet.style.setProperty('--fit', '1');
    parts = paginate(sheet);
    showPart(partFromHash(), Boolean(location.hash));
    sheet.classList.remove('paging');
    numberParts();
  }
  relayout();
  if (sheet.querySelector('[data-cstart]')) fillContents();
});
addEventListener('resize', () => { hidePop(); closeMenu(); relayout(); });
if (location.hash) {
  const id = location.hash.slice(1);
  if (marks.has(id)) requestAnimationFrame(() => showPop(id, marks.get(id).anchors[0]));
}

/* ---------- quoted sentences ---------- */
// A link such as p038.html#q-cognitive-economy opens that page with the sentence
// <span class="quote-target" id="q-cognitive-economy"> highlighted (CSS :target).
// The page is resized to fit after it loads, so scroll the sentence into view again
// once that's done, and whenever the address's #part changes.
function showQuote() {
  const id = decodeURIComponent(location.hash.slice(1));
  const el = id && document.getElementById(id);
  if (el && el.classList.contains('quote-target')) el.scrollIntoView({ block: 'center' });
}
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(showQuote));
addEventListener('hashchange', showQuote);
