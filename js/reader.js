// reader.js: page navigation and notes for one dissertation page.
// Loaded by every page as <script type="module" src="../js/reader.js">.
// It adds the page-turn arrows, turns pages with the arrow keys, scales the sheet to fit
// small screens, and shows each <aside class="note"> as a pop-up on its marked
// phrase and as a margin note beside the page. Right-clicking opens a small menu
// whose "Show annotations" switches all of that on and off.

import { pages } from './pages.js';
import { branch } from './branch.js';

const body = document.body;
const sheet = document.querySelector('.sheet');
const notesBox = document.querySelector('.notes');
const here = Number(body.dataset.pdfPage);
const index = pages.findIndex((p) => p.pdf === here);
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
function arrows() {
  const made = [];
  for (const [dir, p] of [['prev', pages[index - 1]], ['next', pages[index + 1]]]) {
    if (!p) continue;
    const a = document.createElement('a');
    a.className = `turn turn-${dir}`;
    a.href = p.file;
    a.setAttribute('aria-label', dir === 'prev' ? 'Previous page' : 'Next page');
    a.innerHTML = `<svg viewBox="0 0 48 96" width="48" height="96" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${CHEVRON[dir]}</svg>`;
    body.append(a);
    made.push(a);
  }
  const next = pages[index + 1];
  if (next) {
    const link = document.createElement('link');
    link.rel = 'prefetch'; link.href = next.file;
    document.head.append(link);
  }
  return made;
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

function go(p) { if (p) location.href = p.file; }

document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (e.key === 'ArrowLeft' || e.key === 'PageUp') { if (e.key === 'ArrowLeft' || atTop()) go(pages[index - 1]); }
  else if (e.key === 'ArrowRight' || e.key === 'PageDown') { if (e.key === 'ArrowRight' || atBottom()) go(pages[index + 1]); }
  else if (e.key === 'Escape') { hidePop(); closeMenu(); }
  else if ((e.key === 'a' || e.key === 'A') && !e.shiftKey) setAnnotations(!annotationsOn());
});
const atTop = () => scrollY <= 0;
const atBottom = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 2;

/* ---------- fit the sheet to small screens ---------- */
function fit() {
  const avail = document.documentElement.clientWidth - 24;
  const f = Math.min(1, avail / (8.5 * 96));
  sheet.style.setProperty('--fit', f.toFixed(4));
  if (foot) foot.style.setProperty('--fit', f.toFixed(4));
  return f;
}

/* ---------- notes ---------- */
const noteFor = new Map(); // aside id -> { aside, anchors[] }
function collectNotes() {
  const anchors = [...sheet.querySelectorAll('a.term[href^="#"], [data-note]')];
  let n = 0;
  for (const a of anchors) {
    const id = a.dataset.note || decodeURIComponent(a.getAttribute('href').slice(1));
    const aside = document.getElementById(id);
    if (!aside || !aside.matches('.note')) {
      console.warn(`Note "${id}" is marked on the page but there is no <aside class="note" id="${id}">.`, a);
      continue;
    }
    if (!noteFor.has(id)) {
      noteFor.set(id, { aside, anchors: [] });
      const h = aside.querySelector('h3');
      if (h && !h.querySelector('.n')) h.insertAdjacentHTML('afterbegin', `<span class="n">${++n}</span>`);
      aside.tabIndex = -1;
    }
    noteFor.get(id).anchors.push(a);
    if (!a.matches('a')) { a.tabIndex = 0; a.setAttribute('role', 'button'); }
    a.setAttribute('aria-describedby', id);
    a.addEventListener('mouseenter', () => showSoon(id, a));
    a.addEventListener('mouseleave', hideSoon);
    a.addEventListener('focus', () => showPop(id, a));
    a.addEventListener('blur', hideSoon);
    // A term whose href is another page (not "#note") shows its note on hover and
    // goes to that page on click. On a touch screen the first tap shows the note
    // and a second tap follows the link.
    const goes = a.matches('a[href]') && !a.getAttribute('href').startsWith('#');
    a.addEventListener('click', (e) => {
      if (!annotationsOn()) { e.preventDefault(); return; }
      if (goes) {
        if (matchMedia('(hover: hover)').matches || (pop.dataset.for === id && !pop.hidden)) return;
        e.preventDefault(); showPop(id, a); return;
      }
      e.preventDefault();
      // A mouse already opened it on hover or focus; a tap toggles it.
      if (pop.dataset.for === id && !pop.hidden && !matchMedia('(hover: hover)').matches) { hidePop(); return; }
      showPop(id, a);
      if (wide()) aside.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    if (a.matches('[data-note]:not(a)')) a.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); a.click(); }
    });
  }
  for (const note of notesBox ? notesBox.querySelectorAll('.note') : []) {
    if (!noteFor.has(note.id)) console.warn(`Note "${note.id}" is not marked anywhere on the page.`);
    note.addEventListener('mouseenter', () => light(note.id, true));
    note.addEventListener('mouseleave', () => light(note.id, false));
  }
}

function light(id, on) {
  const rec = noteFor.get(id);
  if (!rec) return;
  rec.aside.classList.toggle('on', on);
  rec.anchors.forEach((a) => a.classList.toggle('on', on));
}

const wide = () => matchMedia('(min-width: 1360px)').matches;

// Beside the page: put each note level with its first marked phrase, pushing
// later notes down so they never overlap.
function placeMargin() {
  if (!notesBox) return;
  const items = [...noteFor.values()];
  if (!wide()) { items.forEach(({ aside }) => { aside.style.top = ''; }); notesBox.style.minHeight = ''; return; }
  const base = notesBox.getBoundingClientRect().top;
  let floor = 0;
  items
    .map((r) => ({ ...r, y: r.anchors[0].getBoundingClientRect().top - base - 8 }))
    .sort((a, b) => a.y - b.y)
    .forEach((r) => {
      const top = Math.max(r.y, floor);
      r.aside.style.top = `${top}px`;
      floor = top + r.aside.offsetHeight + 12;
    });
  notesBox.style.minHeight = `${floor}px`;
}

/* ---------- popover ---------- */
const pop = document.createElement('div');
pop.className = 'pop'; pop.hidden = true; pop.setAttribute('role', 'tooltip');
pop.addEventListener('mouseenter', () => clearTimeout(hideTimer));
pop.addEventListener('mouseleave', hideSoon);
let hideTimer = 0, showTimer = 0;

function showSoon(id, a) { clearTimeout(hideTimer); clearTimeout(showTimer); showTimer = setTimeout(() => showPop(id, a), 120); }
function hideSoon() { clearTimeout(showTimer); clearTimeout(hideTimer); hideTimer = setTimeout(hidePop, 250); }

function showPop(id, a) {
  if (!annotationsOn()) return;
  clearTimeout(hideTimer);
  const rec = noteFor.get(id);
  if (!rec) return;
  for (const other of noteFor.keys()) if (other !== id) light(other, false);
  pop.replaceChildren(...[...rec.aside.childNodes].map((n) => n.cloneNode(true)));
  pop.dataset.for = id;
  pop.hidden = false;
  light(id, true);
  const r = a.getBoundingClientRect();
  const w = pop.offsetWidth;
  const left = Math.max(12, Math.min(r.left + scrollX, scrollX + document.documentElement.clientWidth - w - 12));
  let top = r.bottom + scrollY + 6;
  if (r.bottom + pop.offsetHeight + 12 > innerHeight && r.top > pop.offsetHeight + 12) top = r.top + scrollY - pop.offsetHeight - 6;
  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;
}
function hidePop() {
  if (pop.hidden) return;
  light(pop.dataset.for, false);
  pop.hidden = true;
  delete pop.dataset.for;
}
document.addEventListener('click', (e) => {
  if (!pop.hidden && !e.target.closest?.('.pop, .term, [data-note]')) hidePop();
});

/* ---------- warn when an edit has overfilled the page ---------- */
function checkFit() {
  const f = Number(sheet.style.getPropertyValue('--fit')) || 1;
  const tall = sheet.getBoundingClientRect().height / f;
  const over = tall > PAGE_PX + 1;
  sheet.classList.toggle('overfull', over);
  if (over) console.warn(`This page runs ${Math.round((tall - PAGE_PX) * 0.75)} pt past the bottom of the sheet (red line).`);
}

/* ---------- the line under the sheet ---------- */
// Left: the Git branch these pages are from (js/branch.js). Middle: the page's file
// name, such as "pages/p001.html". Both are read-only and appear when the pointer
// is over the line. Right: a small note icon, amber while annotations are on and
// dimmed grey while they're off; clicking it switches them.
const NOTE_ICON = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 3.5h12a1 1 0 0 1 1 1v8.5l-4.5 4.5H4a1 1 0 0 1-1-1v-12a1 1 0 0 1 1-1z"/><path d="M17 13h-3.5a1 1 0 0 0-1 1v3.5"/><path d="M6.5 7.5h7M6.5 10.5h4.5"/></svg>';
let foot = null, annButton = null;
function footLine() {
  const name = (pages[index] && pages[index].file) || location.pathname.split('/').pop();
  foot = document.createElement('div');
  foot.className = 'pagefoot';
  const b = document.createElement('span'); b.className = 'branch'; b.textContent = `branch: ${branch}`;
  const f = document.createElement('span'); f.className = 'pagefile'; f.textContent = `pages/${name}`;
  annButton = document.createElement('button');
  annButton.type = 'button'; annButton.className = 'ann-icon'; annButton.innerHTML = NOTE_ICON;
  annButton.addEventListener('click', () => setAnnotations(!annotationsOn()));
  foot.append(b, f, annButton);
  sheet.after(foot);
}

/* ---------- annotations on and off ---------- */
// "Annotations" are everything added on top of the printed page: highlighted
// terms, outlined figures, their pop-ups and notes, and the dotted underline on
// cross-reference links (the links still work). Off = body.annotations-off; the
// markup stays in the page. The choice is remembered across pages in this browser.
const ANN_KEY = 'finton-annotations';
const annotationsOn = () => !body.classList.contains('annotations-off');
function setAnnotations(on, remember = true) {
  body.classList.toggle('annotations-off', !on);
  menuItem.setAttribute('aria-checked', String(on));
  if (annButton) {
    annButton.setAttribute('aria-pressed', String(on));
    annButton.setAttribute('aria-label', 'Show annotations');
    annButton.title = on ? 'Annotations are on: click (or press A) to hide them' : 'Annotations are off: click (or press A) to show them';
  }
  if (!on) hidePop();
  else requestAnimationFrame(placeMargin);
  if (remember) try { localStorage.setItem(ANN_KEY, on ? 'on' : 'off'); } catch { /* storage blocked: just not remembered */ }
}
function savedAnnotations() {
  try { return localStorage.getItem(ANN_KEY) !== 'off'; } catch { return true; }
}

/* ---------- trying out mark colours ---------- */
// Add ?marks=teal (or amber, blue, green, underline) to a page's address to try a
// different look for marked phrases; it's remembered across pages in this browser.
// ?marks=amber goes back to the default. The looks are the body[data-marks] rules
// in css/reader.css.
const MARK_KEY = 'finton-marks';
const MARK_LOOKS = ['amber', 'teal', 'blue', 'green', 'underline'];
function markLook() {
  const asked = new URLSearchParams(location.search).get('marks');
  if (MARK_LOOKS.includes(asked)) { try { localStorage.setItem(MARK_KEY, asked); } catch { /* not remembered */ } return asked; }
  try { const saved = localStorage.getItem(MARK_KEY); if (MARK_LOOKS.includes(saved)) return saved; } catch { /* storage blocked */ }
  return 'amber';
}
body.dataset.marks = markLook();

/* ---------- right-click menu ---------- */
// Replaces the browser's own menu with one entry, "Show annotations" (a tick
// when on). Shift+right-click still gives the browser's own menu.
const menu = document.createElement('div');
menu.className = 'ctxmenu'; menu.hidden = true; menu.setAttribute('role', 'menu');
menu.innerHTML = '<button type="button" class="ctxitem" role="menuitemcheckbox" aria-checked="true"><span class="tick" aria-hidden="true"></span><span>Show annotations</span><kbd>A</kbd></button>';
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
footLine();
body.append(pop, menu);
setAnnotations(savedAnnotations(), false);
collectNotes();
fit();
const relayout = () => { fit(); placeMargin(); placeArrows(); checkFit(); };
placeArrows();
// Pictures loading or an overfull page change the sheet's height: keep the arrows centred on it.
if ('ResizeObserver' in window) new ResizeObserver(() => placeArrows()).observe(sheet);
(document.fonts ? document.fonts.ready : Promise.resolve()).then(relayout);
addEventListener('resize', () => { hidePop(); closeMenu(); relayout(); });
if (location.hash) {
  const id = location.hash.slice(1);
  if (noteFor.has(id) && annotationsOn()) requestAnimationFrame(() => showPop(id, noteFor.get(id).anchors[0]));
}
