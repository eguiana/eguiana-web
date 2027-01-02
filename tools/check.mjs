import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PWC);
const [, , root, jobsFile, reportFile] = process.argv;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.zip': 'application/zip', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
function serve(port, prefix) {
  return new Promise((resolve) => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const send404 = () => fs.readFile(path.join(root, '404.html'), (e, d) => { res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' }); res.end(d || ''); });
      if (prefix) { if (!p.startsWith(prefix + '/')) return send404(); p = p.slice(prefix.length); }
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(root, p);
      fs.stat(f, (err, st) => {
        if (err || !st.isFile()) return send404();
        res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
        fs.createReadStream(f).pipe(res);
      });
    });
    s.listen(port, () => resolve(s));
  });
}
const servers = [await serve(8201, ''), await serve(8202, '/eguiana-web')];
const bases = { root: 'http://127.0.0.1:8201', prefix: 'http://127.0.0.1:8202/eguiana-web' };
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const jobs = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
const report = [];
{
  const files = [];
  const walk = (dir) => { for (const d of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) { if (d.name.startsWith('.') || d.name === 'out' || d.name === 'node_modules') continue; const rel = path.join(dir, d.name); if (d.isDirectory()) walk(rel); else if (/\.(html|md)$/.test(d.name)) files.push(rel); } };
  walk('.');
  const stale = [[/(?<![\w-])sb(?![\w-])/g, 'old command sb'], [/\bContract 16\b/gi, 'old contract 16']];
  const bad = [];
  for (const f of files) {
    const text = fs.readFileSync(path.join(root, f), 'utf8').replace(/<[^>]*>/g, ' ');
    for (const [re, label] of stale) for (const m of text.matchAll(re)) bad.push(f + ' ' + label + ': ' + text.slice(Math.max(0, m.index - 20), m.index + 30).replace(/\s+/g, ' '));
  }
  report.push({ job: 'old-command', url: '', mode: 'files', scheme: '', files: files.length, bad });
  console.log('job old-command', bad.length ? 'BAD ' + bad.length : 'ok', 'files ' + files.length);
}
for (const j of jobs) {
  const base = bases[j.mode || 'root'];
  const origin = new URL(base).origin;
  const ctx = await browser.newContext({ viewport: { width: j.width || 1440, height: j.height || 900 }, deviceScaleFactor: j.scale || 1, colorScheme: j.scheme || 'light', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const bad = [];
  const target = base + j.url;
  page.on('response', (r) => { if (r.status() >= 400 && !(j.expect404 && r.url() === target)) bad.push(r.status() + ' ' + r.url()); });
  page.on('requestfailed', (r) => bad.push('failed ' + r.url()));
  page.on('pageerror', (e) => bad.push('pageerror ' + String(e)));
  page.on('request', (r) => { if (j.mode === 'prefix' && r.url().startsWith(origin) && !r.url().startsWith(base + '/')) bad.push('escapes-prefix ' + r.url()); });
  const entry = { job: j.id, url: j.url, mode: j.mode || 'root', scheme: j.scheme || 'light' };
  try {
    if (j.imgPng) { await page.goto(base + '/robots.txt'); await page.setContent('<html><body style="margin:0;background:transparent"><img src="' + base + j.imgPng + '" style="display:block;width:' + (j.width) + 'px;height:' + (j.height) + 'px"></body></html>', { waitUntil: 'networkidle' }); } else await page.goto(target, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    if (j.full || j.links) {
      await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } window.scrollTo(0, 0); });
      await page.waitForLoadState('networkidle');
    }
    if (j.links) {
      const refs = await page.evaluate(() => [...document.querySelectorAll('a[href],link[href],img[src],script[src]')].map((e) => e.href || e.src).filter((u) => u && !u.startsWith('mailto:')));
      const uniq = [...new Set(refs.map((u) => u.split('#')[0]))].filter((u) => u.startsWith(origin));
      entry.refs = uniq.length;
      for (const u of uniq) {
        if (j.mode === 'prefix' && !u.startsWith(base + '/')) { bad.push('link-escapes-prefix ' + u); continue; }
        const st = await page.evaluate(async (x) => { try { const r = await fetch(x); return r.status; } catch (e) { return 0; } }, u);
        if (st !== 200) bad.push('link ' + st + ' ' + u);
      }
      const css = await page.evaluate(() => [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules].map((r) => r.cssText); } catch (e) { return []; } }).join(' '));
      entry.cssUrlsChecked = (css.match(/url\(/g) || []).length;
      if (j.iconsJson) {
        const st = await page.evaluate(async () => { const b = document.querySelector('button[data-name]'); if (!b) return 'nobutton'; b.click(); await new Promise((r) => setTimeout(r, 600)); return document.querySelector('[data-toast]').textContent; });
        entry.copyToast = st;
      }
    }
    if (j.contrast) {
      entry.contrast = await page.evaluate(() => {
        const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
        const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
        const over = (top, bot) => { const a = top[3]; return [top[0] * a + bot[0] * (1 - a), top[1] * a + bot[1] * (1 - a), top[2] * a + bot[2] * (1 - a), 1]; };
        const bgOf = (el) => { const layers = []; let e = el; while (e) { const cs = getComputedStyle(e); if (cs.backgroundImage && cs.backgroundImage !== 'none' && !cs.backgroundImage.startsWith('linear-gradient')) return { image: true }; const c = parse(cs.backgroundColor); if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; } e = e.parentElement; } let col = [255, 255, 255, 1]; for (let i = layers.length - 1; i >= 0; i--) col = over(layers[i], col); return { col }; };
        const out = { checked: 0, min: 99, fails: [], hex: {} };
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const seen = new Set();
        let n;
        while ((n = walker.nextNode())) {
          if (!n.textContent.trim()) continue;
          const el = n.parentElement;
          if (!el || seen.has(el)) continue;
          seen.add(el);
          if (el.closest('svg,script,style,noscript,[aria-hidden="true"] svg')) continue;
          const r = el.getClientRects();
          if (!r.length) continue;
          const cs = getComputedStyle(el);
          if (cs.visibility === 'hidden' || cs.display === 'none') continue;
          let op = 1; let e = el; while (e) { op *= parseFloat(getComputedStyle(e).opacity); e = e.parentElement; }
          const fg = parse(cs.color);
          const bg = bgOf(el);
          if (!fg || bg.image) continue;
          const fgc = over([fg[0], fg[1], fg[2], fg[3] * op], bg.col);
          const L1 = lum(fgc), L2 = lum(bg.col);
          const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
          const size = parseFloat(cs.fontSize), w = parseInt(cs.fontWeight, 10);
          const large = size >= 24 || (size >= 18.66 && w >= 700);
          const need = large ? 3 : 4.5;
          const toHex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
          const key = toHex(fgc) + ' on ' + toHex(bg.col);
          out.hex[key] = Math.min(out.hex[key] || 99, Math.round(ratio * 100) / 100);
          out.checked++;
          if (ratio < out.min) out.min = Math.round(ratio * 100) / 100;
          const disabled = !!el.closest('[disabled],[aria-disabled="true"],.dis,.disabled') || op < 1;
          if (ratio < need) out.fails.push({ text: n.textContent.trim().slice(0, 40), fg: toHex(fgc), bg: toHex(bg.col), ratio: Math.round(ratio * 100) / 100, need, size, disabled, cls: el.className && String(el.className).slice(0, 40) });
        }
        return out;
      });
    }
    if (j.logoBox) {
      entry.logoBox = await page.evaluate(([sel, clipSel]) => {
        const out = [];
        const clipSet = new Set(clipSel ? document.querySelectorAll(clipSel) : []);
        for (const s of document.querySelectorAll(sel)) {
          const vb = s.viewBox && s.viewBox.baseVal;
          if (!vb || !vb.width || !vb.height) continue;
          let target = s;
          let holder = null;
          const hidden = !s.getClientRects().length;
          if (hidden) {
            holder = document.createElement('div');
            holder.style.cssText = 'position:fixed;left:-10000px;top:0;visibility:hidden';
            target = s.cloneNode(true);
            target.style.display = 'block';
            holder.appendChild(target);
            document.body.appendChild(holder);
          }
          let b;
          try { b = target.getBBox(); } catch (e) { b = null; }
          const r = target.getBoundingClientRect();
          if (holder) holder.remove();
          if (!b || !b.width || !b.height) continue;
          const scale = Math.min(r.width / vb.width, r.height / vb.height);
          const tol = Math.max(vb.width, vb.height) * 0.002;
          const over = { top: vb.y - b.y, bottom: b.y + b.height - (vb.y + vb.height), left: vb.x - b.x, right: b.x + b.width - (vb.x + vb.width) };
          const clipped = Object.entries(over).filter(([, v]) => v > tol).map(([k, v]) => k + ' ' + Math.round(v));
          const boxH = Math.round(r.height * 10) / 10;
          const contentH = Math.round(b.height * scale * 10) / 10;
          const parentClip = [];
          if (clipSet.has(s) && !hidden) {
            for (let a = s.parentElement; a && a !== document.body; a = a.parentElement) {
              const cs = getComputedStyle(a);
              const ar = a.getBoundingClientRect();
              if (cs.overflowX !== 'visible' && (r.left < ar.left - 0.5 || r.right > ar.right + 0.5)) parentClip.push(a.tagName.toLowerCase() + '.' + String(a.className).split(' ')[0] + ' x');
              if (cs.overflowY !== 'visible' && (r.top < ar.top - 0.5 || r.bottom > ar.bottom + 0.5)) parentClip.push(a.tagName.toLowerCase() + '.' + String(a.className).split(' ')[0] + ' y');
            }
          }
          out.push({ cls: String(s.getAttribute('class') || ''), hidden, vb: [vb.x, vb.y, vb.width, vb.height], bbox: [b.x, b.y, b.width, b.height].map(Math.round), boxH, contentH, clipped, parentClip, short: r.height > 0 && contentH > boxH + 0.5 });
        }
        return out;
      }, [j.logoBox, j.clipSel || '']);
      for (const l of entry.logoBox) if (l.clipped.length || l.short || l.parentClip.length) bad.push('logo-clipped ' + (l.cls || 'svg') + (l.hidden ? ' (hidden)' : '') + ' vb ' + l.vb.join(' ') + ' content ' + l.bbox.join(' ') + ' ' + l.clipped.join(',') + (l.short ? ' box ' + l.boxH + ' < content ' + l.contentH : '') + (l.parentClip.length ? ' parent ' + l.parentClip.join(',') : ''));
    }
    if (j.pngPairs) {
      entry.pngPairs = await page.evaluate(async (pairs) => {
        const out = [];
        for (const [png, svg] of pairs) {
          const img = new Image();
          img.src = png;
          try { await img.decode(); } catch (e) { out.push({ png, error: 'png did not load' }); continue; }
          const txt = await (await fetch(svg)).text();
          const el = new DOMParser().parseFromString(txt, 'image/svg+xml').documentElement;
          const v = (el.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
          if (v.length !== 4 || !v[2] || !v[3]) { out.push({ png, error: 'svg has no viewBox' }); continue; }
          const pr = img.naturalWidth / img.naturalHeight, sr = v[2] / v[3];
          out.push({ png, size: img.naturalWidth + 'x' + img.naturalHeight, pngRatio: Math.round(pr * 1000) / 1000, svgRatio: Math.round(sr * 1000) / 1000, ok: Math.abs(pr - sr) / sr < 0.015 });
        }
        return out;
      }, j.pngPairs.map(([p, s]) => [base + p, base + s]));
      for (const p of entry.pngPairs) if (p.error || !p.ok) bad.push('png-ratio ' + p.png + ' ' + (p.error || p.size + ' ' + p.pngRatio + ' vs svg ' + p.svgRatio));
    }
    if (j.imgRatio) {
      entry.imgRatio = await page.evaluate(() => [...document.querySelectorAll('img[width][height]')].filter((i) => i.complete && i.naturalWidth).map((i) => ({ src: i.getAttribute('src'), attr: +i.getAttribute('width') / +i.getAttribute('height'), nat: i.naturalWidth / i.naturalHeight })).filter((x) => Math.abs(x.attr - x.nat) / x.nat >= 0.015));
      for (const x of entry.imgRatio) bad.push('img-ratio ' + x.src + ' attr ' + x.attr.toFixed(3) + ' file ' + x.nat.toFixed(3));
    }
    if (j.noOverflowX) {
      entry.scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      if (entry.scrollWidth > (j.width || 1440) + 1) bad.push('overflow-x ' + entry.scrollWidth + ' > ' + (j.width || 1440));
    }
    if (j.tabTo) {
      let ok = false;
      for (let i = 0; i < 120; i++) { await page.keyboard.press('Tab'); ok = await page.evaluate((s) => document.activeElement && document.activeElement.matches(s), j.tabTo); if (ok) break; }
      entry.tabbed = ok;
      entry.focusOutline = await page.evaluate(() => {
        const a = document.activeElement;
        const cs = getComputedStyle(a);
        const r = a.getBoundingClientRect();
        const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
        const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
        let bg = [255, 255, 255];
        for (let e = a.parentElement; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c[3] >= 1) { bg = c; break; } }
        const ring = parse(cs.outlineColor) || [0, 0, 0, 0];
        const L1 = lum(ring), L2 = lum(bg);
        return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), color: cs.outlineColor, offset: cs.outlineOffset, contrast: Math.round(((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)) * 100) / 100, outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor + ' off ' + cs.outlineOffset, rect: [r.x, r.y, r.width, r.height].map(Math.round) };
      });
      if (!ok) bad.push('focus-not-reached ' + j.tabTo);
      if (j.ring) {
        const f = entry.focusOutline;
        if (f.style === 'none' || f.style === 'hidden') bad.push('focus-ring-missing ' + j.tabTo + ' outline ' + f.outline);
        else {
          if (f.width < j.ring.width) bad.push('focus-ring-thin ' + j.tabTo + ' ' + f.width + 'px < ' + j.ring.width + 'px');
          if (f.color !== j.ring.color) bad.push('focus-ring-colour ' + j.tabTo + ' ' + f.color + ' expected ' + j.ring.color);
          if (f.contrast < j.ring.minContrast) bad.push('focus-ring-contrast ' + j.tabTo + ' ' + f.contrast + ' < ' + j.ring.minContrast);
        }
      }
    }
    if (j.scrollers) {
      entry.scrollers = await page.evaluate(() => [...document.body.querySelectorAll('*')].filter((e) => ['auto', 'scroll'].includes(getComputedStyle(e).overflowX) && e.getClientRects().length).map((e) => {
        const ref = e.getAttribute('aria-labelledby');
        const named = !!((e.getAttribute('aria-label') || '').trim() || (ref && ref.split(/\s+/).some((id) => document.getElementById(id) && document.getElementById(id).textContent.trim())));
        return { el: e.tagName.toLowerCase() + '.' + String(e.className).split(' ')[0], focusable: e.tabIndex >= 0, named, role: e.getAttribute('role') || '', label: (e.getAttribute('aria-label') || '').trim() };
      }));
      for (const s of entry.scrollers) if (!s.focusable || !s.named) bad.push('scroller-not-keyboard-reachable ' + s.el + (s.focusable ? '' : ' no tabindex') + (s.named ? '' : ' no accessible label'));
      for (const s of entry.scrollers) if (s.label && !['region', 'group', 'article', 'form', 'navigation', 'complementary', 'main', 'search', 'banner', 'contentinfo', 'list', 'table', 'figure', 'img', 'document', 'application'].includes(s.role)) bad.push('scroller-label-on-role-less-element ' + s.el + ' "' + s.label + '"');
      const seenLabels = {};
      for (const s of entry.scrollers) if (s.label) seenLabels[s.label] = (seenLabels[s.label] || 0) + 1;
      for (const [l, n] of Object.entries(seenLabels)) if (n > 1) bad.push('scroller-duplicate-label "' + l + '" x' + n);
    }
    if (j.shot) {
      fs.mkdirSync(path.dirname(j.shot), { recursive: true });
      if (j.selector) await page.locator(j.selector).first().screenshot({ path: j.shot });
      else if (j.clip) await page.screenshot({ path: j.shot, clip: j.clip });
      else await page.screenshot({ path: j.shot, fullPage: !!j.full, omitBackground: !!j.omitBg });
    }
  } catch (e) { bad.push('error ' + String(e).slice(0, 200)); }
  entry.bad = bad;
  report.push(entry);
  for (const b of bad) console.log('  ' + b);
  console.log('job', j.id, bad.length ? 'BAD ' + bad.length : 'ok', entry.contrast ? 'contrast ' + entry.contrast.checked + ' min ' + entry.contrast.min + ' fails ' + entry.contrast.fails.length : '');
  await ctx.close();
}
fs.mkdirSync(path.dirname(reportFile), { recursive: true });
fs.writeFileSync(reportFile, JSON.stringify(report, null, 1));
await browser.close();
servers.forEach((s) => s.close());
const failed = report.filter((e) => e.bad.length || (e.contrast && e.contrast.fails.some((f) => !f.disabled)));
console.log('jobs', report.length, 'failed', failed.length);
if (failed.length) process.exitCode = 1;
