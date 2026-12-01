#!/usr/bin/env node
// Serve this folder on a free port on this computer and open it in the default browser.
//
//   node launch.js        (or: npm start)
//
// Uses only Node's built-in modules, so there is nothing to install. The operating
// system picks the port (listen on port 0), the server answers only on 127.0.0.1, and
// Ctrl+C stops it. The browser is opened with xdg-open on Linux, open on macOS and
// start on Windows; if that fails, open the printed address yourself. Adding ?pull to
// a page's address runs git pull (see "?pull" below).
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn, execFile } = require('child_process');

const ROOT = path.resolve(__dirname);
const HOST = '127.0.0.1';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

// ---- the current Git revision, read straight from .git on every request ----
// Answers /_rev.json with {"branch": "master", "sha": "d88375c..."} for whatever is
// checked out right now, so the line under each page stays current after a
// commit, a switch or a checkout, with no restart. Reads the files Git keeps
// (HEAD, refs/heads/..., packed-refs); git itself isn't needed. A detached HEAD
// gives branch null. Anything unreadable gives {} and the page shows js/branch.js.
function readText(p) { try { return fs.readFileSync(p, 'utf8'); } catch { return null; } }

function gitDirs() {
  let dir = path.join(ROOT, '.git');
  const asFile = readText(dir);                     // a worktree's .git is a file: "gitdir: <path>"
  if (asFile !== null && asFile.startsWith('gitdir:')) dir = path.resolve(ROOT, asFile.slice(7).trim());
  const common = readText(path.join(dir, 'commondir'));
  return { dir, common: common ? path.resolve(dir, common.trim()) : dir };
}

function resolveRef(ref, { dir, common }) {
  for (let hops = 0; hops < 10; hops++) {           // a ref can point at another ref
    const loose = readText(path.join(dir, ref)) ?? readText(path.join(common, ref));
    let value = loose && loose.trim();
    if (!value) {
      const packed = readText(path.join(common, 'packed-refs')) || '';
      const line = packed.split('\n').find((l) => l.endsWith(' ' + ref) && /^[0-9a-f]{40,64} /.test(l));
      value = line && line.split(' ')[0];
    }
    if (!value) return null;
    if (!value.startsWith('ref:')) return /^[0-9a-f]{40,64}$/.test(value) ? value : null;
    ref = value.slice(4).trim();
  }
  return null;
}

function gitRev() {
  const dirs = gitDirs();
  const head = (readText(path.join(dirs.dir, 'HEAD')) || '').trim();
  if (/^[0-9a-f]{40,64}$/.test(head)) return { branch: null, sha: head };   // detached HEAD
  if (!head.startsWith('ref:')) return {};
  const ref = head.slice(4).trim();
  const sha = resolveRef(ref, dirs);                // null on a new branch with no commits yet
  return { branch: ref.replace(/^refs\/heads\//, ''), sha };
}

function send(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(text);
}

// ---- ?pull: bring this folder up to date with git pull ----
// Adding ?pull to any page's address (http://127.0.0.1:PORT/pages/p100.html?pull) runs
// `git pull --ff-only` in this folder, shows what git printed, and then reloads the
// page without ?pull. --ff-only means it only ever moves forward to what's on GitHub; if
// your copy has commits of its own that GitHub doesn't, git refuses and says so, and
// nothing changes. It runs git directly (execFile, no shell), one pull at a time, and
// only for the address typed in this browser or a link on these pages: a request that
// another web site makes (Sec-Fetch-Site: cross-site, or a Referer from elsewhere) or
// one that names another host is refused. git uses the same SSH keys and credentials as
// the terminal that ran ./launch; a passphrase prompt, if any, appears in that terminal.
// On GitHub Pages there is no server of ours, so ?pull there does nothing.
const PULL_TIMEOUT = 120000;   // ms: give up on a pull that hangs (for example on a prompt)
let pulling = false;

function escapeHtml(t) {
  return String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function sameSite(req) {
  const port = server.address().port;
  const ours = [`${HOST}:${port}`, `localhost:${port}`];
  if (!ours.includes(req.headers.host)) return false;            // DNS rebinding and the like
  const site = req.headers['sec-fetch-site'];
  if (site) return site === 'none' || site === 'same-origin';    // typed, or from our own pages
  const from = req.headers.origin || req.headers.referer;
  if (!from) return true;                                        // curl and other plain clients
  try { return ours.includes(new URL(from).host); } catch { return false; }
}

function pullPage(res, url, { ok, title, output }) {
  url.searchParams.delete('pull');
  const back = url.pathname + url.search + url.hash;   // same page, on this server only
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${ok ? `<meta http-equiv="refresh" content="3;url=${escapeHtml(back)}">` : ''}
<title>git pull</title>
<style>
  body { font: 15px/1.5 system-ui, sans-serif; margin: 2rem auto; max-width: 52rem; padding: 0 1rem; color: #1d2026; background: #f6f4ef; }
  h1 { font-size: 1.2rem; } pre { background: #fff; border: 1px solid #bfbab0; border-radius: 6px; padding: 0.8rem 1rem; overflow: auto; font: 13px/1.45 ui-monospace, "DejaVu Sans Mono", monospace; }
  .bad { color: #a11; } a { color: #0b57a4; }
</style></head><body>
<h1 class="${ok ? '' : 'bad'}">${escapeHtml(title)}</h1>
<pre>$ git pull --ff-only\n${escapeHtml(output || '(git printed nothing)')}</pre>
<p>${ok ? 'Going back to the page in 3 seconds, or ' : ''}<a href="${escapeHtml(back)}">${ok ? 'go now' : 'Back to the page'}</a>.</p>
</body></html>
`;
  res.writeHead(ok ? 200 : 500, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(html);
}

function pull(req, res, url) {
  if (req.method !== 'GET' || !sameSite(req)) return send(res, 403, 'Refused: ?pull works only from this computer\'s own pages or address bar.\n');
  if (pulling) return pullPage(res, url, { ok: false, title: 'A pull is already running. Try again in a moment.' });
  pulling = true;
  console.log('git pull --ff-only …');
  execFile('git', ['pull', '--ff-only'], {
    cwd: ROOT, timeout: PULL_TIMEOUT, maxBuffer: 1024 * 1024,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },          // never wait on an HTTPS password prompt
  }, (err, stdout, stderr) => {
    pulling = false;
    const output = (stdout + stderr).trim();
    console.log(output || '(git printed nothing)');
    let title = 'Pulled from GitHub.';
    if (err) {
      title = err.code === 'ENOENT' ? "Couldn't run git: it isn't installed or isn't on the PATH."
        : err.killed ? `git pull didn't finish in ${PULL_TIMEOUT / 1000} seconds and was stopped.`
        : /not possible to fast-forward|diverg/i.test(output) ? 'Not pulled: your copy and GitHub have both changed, so git won\'t fast-forward. Nothing was changed.'
        : `git pull failed (exit code ${err.code}). Nothing was changed.`;
    }
    pullPage(res, url, { ok: !err, title, output });
  });
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed\n');

  let url, urlPath;
  try {
    url = new URL(req.url, `http://${HOST}`);
    urlPath = decodeURIComponent(url.pathname);
  } catch {
    return send(res, 400, 'Bad request\n');
  }
  if (urlPath.includes('\0')) return send(res, 400, 'Bad request\n');
  if (url.searchParams.has('pull')) return pull(req, res, url);

  if (urlPath === '/_rev.json') {
    const body = JSON.stringify(gitRev());
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(req.method === 'HEAD' ? undefined : body);
  }

  // Resolve inside ROOT only; anything that climbs out (../) is refused.
  let file = path.resolve(ROOT, '.' + urlPath);
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return send(res, 403, 'Forbidden\n');

  fs.stat(file, (err, st) => {
    if (!err && st.isDirectory()) {
      if (!urlPath.endsWith('/')) {          // /pages -> /pages/ so relative links work
        res.writeHead(301, { Location: urlPath + '/' });
        return res.end();
      }
      file = path.join(file, 'index.html');
    }
    fs.stat(file, (err2, st2) => {
      if (err2 || !st2.isFile()) return send(res, 404, 'Not found\n');
      res.writeHead(200, {
        'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'Content-Length': st2.size,
        'Cache-Control': 'no-cache',         // edits show up on a plain reload
      });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
    });
  });
});

function openBrowser(url) {
  const [cmd, args] =
    process.platform === 'darwin' ? ['open', [url]] :
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url]] :
    ['xdg-open', [url]];
  try {
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore' });
    child.on('error', () => console.log(`Couldn't run ${cmd}; open ${url} in your browser.`));
    child.unref();
  } catch {
    console.log(`Couldn't run ${cmd}; open ${url} in your browser.`);
  }
}

server.listen(0, HOST, () => {
  const url = `http://${HOST}:${server.address().port}/`;
  console.log(`Serving ${ROOT}`);
  console.log(`at ${url}  (Ctrl+C stops it)`);
  if (!process.argv.includes('--no-open')) openBrowser(url);
});

function stop() {
  console.log('\nStopping.');
  server.close(() => process.exit(0));
  server.closeAllConnections();               // don't wait for the browser's idle keep-alive
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
