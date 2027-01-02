import fs from 'node:fs';
import path from 'node:path';
const root = process.argv[2] || '.';
const list = (dir, re) => (fs.existsSync(path.join(root, dir)) ? fs.readdirSync(path.join(root, dir)).filter((f) => re.test(f)).sort().map((f) => dir + '/' + f) : []);
const pages = ['/', ...fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.') && fs.existsSync(path.join(root, d.name, 'index.html'))).map((d) => '/' + d.name + '/').sort()];
const boards = [...list('design/boards', /\.html$/), ...list('brand/boards', /\.html$/)].map((b) => '/' + b);
const logos = [...list('assets/brand/logo', /\.svg$/), 'favicon.svg'].map((f) => '/' + f);
const pngPairs = list('assets/brand/logo/png', /\.png$/).map((p) => ['/' + p, '/assets/brand/logo/' + path.basename(p, '.png') + '.svg']).filter(([, s]) => fs.existsSync(path.join(root, s)));
const missing = ['/nope/deep/x', '/missing', '/brand/nope/x'];
const name = (u) => (u === '/' ? 'home' : u.replace(/\//g, ''));
const jobs = [];
const ring = (scheme) => ({ color: scheme === 'light' ? 'rgb(0, 122, 127)' : 'rgb(213, 250, 25)', width: 2, minContrast: 3 });
for (const u of pages) for (const width of [1440, 390]) jobs.push({ id: 'scrollers-' + width + '-' + u, url: u, width, height: 900, scrollers: true });
for (const mode of ['root', 'prefix']) {
  for (const u of [...pages, ...boards]) jobs.push({ id: 'links-' + mode + '-' + u, url: u, mode, links: true, imgRatio: mode === 'root' });
  for (const u of missing) jobs.push({ id: 'links-' + mode + '-' + u, url: u, mode, links: true, expect404: true });
}
for (const scheme of ['light', 'dark']) for (const u of [...pages, '/missing']) jobs.push({ id: 'contrast-' + scheme + '-' + u, url: u, scheme, contrast: true, full: true, expect404: u === '/missing' });
for (const u of boards) jobs.push({ id: 'contrast-board-' + u, url: u, contrast: true, width: 1600, height: 1000 });
for (const u of [...pages, '/missing']) jobs.push({ id: 'logo-' + u, url: u, logoBox: 'svg', clipSel: '.brand svg, .site-f svg', expect404: u === '/missing' });
for (const u of [...pages]) jobs.push({ id: 'logo-390-' + u, url: u, width: 390, height: 844, logoBox: 'svg', clipSel: '.brand svg, .site-f svg' });
for (const u of [...boards, ...logos]) jobs.push({ id: 'logo-' + u, url: u, logoBox: 'svg' });
jobs.push({ id: 'png-pairs', url: '/', pngPairs });
for (const scheme of ['light', 'dark']) {
  for (const u of [...pages, '/missing']) {
    const n = u === '/missing' ? '404' : name(u);
    jobs.push({ id: 'shot-' + n + '-d-' + scheme, url: u, scheme, full: true, noOverflowX: true, width: 1440, height: 900, shot: 'out/site/' + n + '-desktop-' + scheme + '.png', expect404: u === '/missing' });
    jobs.push({ id: 'shot-' + n + '-m-' + scheme, url: u, scheme, full: true, noOverflowX: true, width: 390, height: 844, shot: 'out/site/' + n + '-mobile-' + scheme + '.png', expect404: u === '/missing' });
  }
  jobs.push({ id: 'focus-head-1440-' + scheme, url: '/', scheme, width: 1440, height: 900, ring: ring(scheme), tabTo: '.nav a[href="./docs/"]', shot: 'out/focus/header-1440-' + scheme + '.png', clip: { x: 0, y: 0, width: 1440, height: 90 } });
  jobs.push({ id: 'focus-head-390-' + scheme, url: '/bridge/', scheme, width: 390, height: 844, ring: ring(scheme), tabTo: '.nav a[href="../bridge/"]', shot: 'out/focus/header-390-' + scheme + '.png', clip: { x: 0, y: 0, width: 390, height: 130 } });
  jobs.push({ id: 'focus-head-zoom-' + scheme, url: '/', scheme, width: 720, height: 900, scale: 2, ring: ring(scheme), tabTo: '.nav a[href="./bridge/"]', shot: 'out/focus/header-zoom200-' + scheme + '.png', clip: { x: 0, y: 0, width: 720, height: 130 } });
  jobs.push({ id: 'focus-foot-1440-' + scheme, url: '/bridge/', scheme, width: 1440, height: 900, ring: ring(scheme), tabTo: '.site-f a[href="../icons/"]', shot: 'out/focus/footer-1440-' + scheme + '.png', selector: '.site-f' });
  jobs.push({ id: 'focus-foot-390-' + scheme, url: '/bridge/', scheme, width: 390, height: 844, ring: ring(scheme), tabTo: '.site-f a[href="../brand/"]', shot: 'out/focus/footer-390-' + scheme + '.png', selector: '.site-f' });
  jobs.push({ id: 'focus-foot-404-' + scheme, url: '/missing', scheme, width: 390, height: 844, ring: ring(scheme), tabTo: '.site-f a[href="icons/"]', shot: 'out/focus/footer-404-390-' + scheme + '.png', selector: '.site-f', expect404: true });
}
process.stdout.write(JSON.stringify(jobs));
