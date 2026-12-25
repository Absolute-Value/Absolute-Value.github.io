{
const W = 2 ** 22, $ = i => document.getElementById(i), cv = $('map'); let cx = cv.getContext('2d');
const KINDS = [['k1', '国道1〜58号'], ['k3', '3桁の国道'], ['ex', '高速道路'], ['uh', '都市高速'], ['shin', '新幹線'], ['jr', 'JR在来線'], ['sub', '地下鉄'], ['pri', '私鉄など']];
const COL = { ex: '#067a45', uh: '#067a45', shin: '#0a7d4f', jr: '#1f8f3a', sub: '#6a3fa0', pri: '#b3541e' };
const KEY = 'urooboe1';
let save = { rec: {}, set: {} };
try { save = Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
const set = Object.assign({ map: 'white', kind: ['k1'], range: 'pref', hint: 'no' }, save.set);

let index, japan, screen = 'home', q = null, pref = 0, mapd = null, strokes = [], cur = null, view = { x: 3725000, y: 1650000, s: .001 };
let fitS = .001, maxS = 0, names = true, pool = null, ptr = new Map(), pinch = null, res = null, token = 0, demo = null;

/* ---- データ ---- */
const cache = {};
const get = u => cache[u] ||= fetch(u).then(r => { if (!r.ok) throw Error(u); return r.json(); }).catch(e => { delete cache[u]; throw e; });
const dec = g => { const o = []; let x = 0, y = 0; for (let i = 0; i < g.length; i += 2) o.push([x += g[i], y += g[i + 1]]); return o; };
const pp = n => String(n).padStart(2, '0');
function path(rs, ox, oy, open) { // 原点をずらして桁落ちを防ぐ
  const p = new Path2D();
  for (const g of rs) { let x = g[0] - ox, y = g[1] - oy; p.moveTo(x, y); for (let i = 2; i < g.length; i += 2) p.lineTo(x += g[i], y += g[i + 1]); if (!open) p.closePath(); }
  return p;
}
const layer = (rs, x, y, open) => ({ p: path(rs, x, y, open), x, y });
async function loadMap(p) {
  if (!p) return null;
  const m = await get(`data/map-${pp(p)}.json`);
  if (!m.L) { const [x, y] = m.land[0]; m.L = layer(m.land, x, y); m.M = layer(m.muni, x, y); m.R = (m.river || []).map(r => layer(r, x, y, true)); }
  return m;
}
let alias = {}; // 鉄道の愛称 {問題ID: 愛称}
const formal = n => `（${n.replace(/\(.*\)$/, '')}）`;
const full = (id, n) => alias[id] ? alias[id] + formal(n) : n;
const kmu = y => 40075.017 / W / Math.cosh(Math.PI * (1 - 2 * y / W));

/* ---- 航空写真・標高図 ---- */
const SHEET = window.PHOTO === 'sheet', mans = {}, imgs = new Map(), wait = []; let busy = 0;
function manifest(d) { // 同梱画像の並び。使うときに読む
  if (mans[d] === undefined) {
    mans[d] = null; get(d + '/manifest.json').then(m => { const o = new Map(); for (const z in m) for (let i = 0; i < m[z].length; i += 2) o.set(`${z}/${m[z][i]}/${m[z][i + 1]}`, i / 2); o.z = Object.keys(m).map(Number).sort((a, b) => a - b); mans[d] = o; draw(); }).catch(() => { setTimeout(() => delete mans[d], 5000); });
  }
  return mans[d];
}
const big = u => u.endsWith('.webp');
function img(u) {
  let o = imgs.get(u);
  if (o) { imgs.delete(u); imgs.set(u, o); return o.ok ? o.i : null; }
  o = { ok: false, i: new Image() }; imgs.set(u, o); wait.push([u, o]); pump();
  let n = 0; for (const k of imgs.keys()) if (big(k) === big(u)) n++;
  if (n > (big(u) ? 40 : 700)) for (const [k, v] of imgs) { if (v.ok && big(k) === big(u)) { imgs.delete(k); break; } }
  return null;
}
function pump() { // 同時接続は6本まで。新しい要求を優先
  while (busy < 6 && wait.length) {
    const [u, o] = wait.pop(); if (imgs.get(u) !== o) continue;
    busy++; const end = ok => { busy--; o.ok = ok; pump(); if (ok) draw(); };
    o.i.onload = () => end(true); o.i.onerror = () => end(false); o.i.src = u;
  }
  if (wait.length > 60) for (const [u] of wait.splice(0, wait.length - 60)) imgs.delete(u);
}
function raster(w, h, dpr, dir) { // dir: photo | relief
  const { x, y, s } = view, L = x - w / 2 / s, T = y - h / 2 / s, R = x + w / 2 / s, B = y + h / 2 / s, zf = Math.log2(s * W / 256 * Math.min(dpr, 2));
  cx.fillStyle = dir === 'photo' ? '#0a1c3a' : '#c4ddee'; cx.fillRect(0, 0, w, h);
  const put = (im, sx, sy, sw, ux, uy, us) => cx.drawImage(im, sx + .5, sy + .5, sw - 1, sw - 1, (ux - L) * s, (uy - T) * s, us * s + .6, us * s + .6);
  if (SHEET || dir !== 'photo') {
    const man = manifest(dir); if (!man) return;
    const m = dir === 'relief' ? 8 : 0, c = 256 + 2 * m, top = man.z.find(z => z >= zf - .4) || man.z.at(-1);
    for (const z of man.z) { // 粗い順に重ねる
      if (z > top) break;
      const t = W / 2 ** z;
      for (let X = Math.floor(L / t); X * t < R; X++) for (let Y = Math.floor(T / t); Y * t < B; Y++) {
        const i = man.get(`${z}/${X}/${Y}`); if (i === undefined) continue;
        const im = img(`${dir}/${z}-${i >> 6}.webp`); if (im) put(im, (i & 7) * c + m, (i >> 3 & 7) * c + m, 256, X * t, Y * t, t);
      }
    }
  } else {
    const z = Math.max(5, Math.min(17, Math.round(zf - .15))), t = W / 2 ** z;
    for (let X = Math.floor(L / t); X * t < R; X++) for (let Y = Math.floor(T / t); Y * t < B; Y++) {
      const u = (z, x, y) => `https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/${z}/${x}/${y}.jpg`;
      const im = img(u(z, X, Y)); if (im) { put(im, 0, 0, 256, X * t, Y * t, t); continue; }
      for (let k = 1; k < 6; k++) { // 読み込み中は粗い画像で埋める
        const o = imgs.get(u(z - k, X >> k, Y >> k)), n = 256 >> k;
        if (o?.ok) { put(o.i, (X & 2 ** k - 1) * n, (Y & 2 ** k - 1) * n, n, X * t, Y * t, t); break; }
      }
    }
  }
}

/* ---- 描画 ---- */
let raf = 0; const draw = () => raf ||= requestAnimationFrame(() => { raf = 0; paint(); });
const scr = (a, w, h) => [(a[0] - view.x) * view.s + w / 2, (a[1] - view.y) * view.s + h / 2];
const unscr = (x, y) => [(x - cv.clientWidth / 2) / view.s + view.x, (y - cv.clientHeight / 2) / view.s + view.y];
function line(pts, w, h, passes) {
  if (pts.length < 1) return;
  cx.beginPath(); pts.forEach((p, i) => { const [a, b] = scr(p, w, h); i ? cx.lineTo(a, b) : cx.moveTo(a, b); });
  cx.lineJoin = cx.lineCap = 'round';
  for (const [c, t, d] of passes) { cx.strokeStyle = c; cx.lineWidth = t; cx.setLineDash(d || []); cx.stroke(); } cx.setLineDash([]);
}
function shape(l, w, h, dpr, fill, stroke, t) {
  const s = view.s * dpr; cx.setTransform(s, 0, 0, s, ((l.x - view.x) * view.s + w / 2) * dpr, ((l.y - view.y) * view.s + h / 2) * dpr);
  if (fill) { cx.fillStyle = fill; cx.fill(l.p, 'evenodd'); }
  if (stroke) { cx.strokeStyle = stroke; cx.lineWidth = t / view.s; cx.lineJoin = 'round'; cx.stroke(l.p); }
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function rivers(m, w, h, dpr) { // 主要な川は太め、ほかは拡大したときだけ
  const z = Math.max(0, Math.log2(view.s / .003)), [a, b] = m.R, rl = set.map === 'relief'; if (!a) return;
  if (b && view.s > .004) shape(b, w, h, dpr, null, rl ? '#7db0d4' : '#a9cfe6', Math.min(2.2, .7 + z * .25)); shape(a, w, h, dpr, null, rl ? '#68a3cd' : '#9cc7e2', Math.min(5, 1 + z * .5));
}
const FONT = '"M PLUS 1p","Hiragino Sans","Noto Sans JP",sans-serif';
function plate(t, x, y, w, boxes) {
  cx.font = `800 15px ${FONT}`; const tw = cx.measureText(t).width + 18, X = Math.max(4, Math.min(w - tw - (y > 60 && y < 370 ? 76 : 4), x - tw / 2));
  let Y = y + 14; if (boxes.some(b => X < b[2] && X + tw > b[0] && Y < b[3] && Y + 28 > b[1])) Y = y - 42;
  cx.fillStyle = '#fff'; cx.strokeStyle = '#10233d'; cx.lineWidth = 2; cx.beginPath(); cx.roundRect(X, Y, tw, 28, 6); cx.fill(); cx.stroke();
  cx.fillStyle = '#10233d'; cx.textBaseline = 'middle'; cx.textAlign = 'left'; cx.fillText(t, X + 9, Y + 15); boxes.push([X, Y, X + tw, Y + 28], [x - 12, y - 12, x + 12, y + 12]);
}
const ROAD = [['#fff', 9], ['#0b4ea2', 6]], HWY = [['#fff', 9.5], ['#067a45', 7], ['#fff', 1.2]], RAIL = [['#fff', 7], ['#10233d', 4.5], ['#fff', 1.5, [7, 7]]]; // 国道=標識の青、高速=標識の緑に中央線、鉄道=白黒の縞
const road = x => x.k === 'k1' || x.k === 'k3', hwy = x => x.k === 'ex' || x.k === 'uh';
const SEA = [['#fff', 7], ['#2a8fd6', 4, [2, 9]]], ALT = [['#fff', 6], ['#6f9fd8', 3.5]];
function real(x, w, h, t) { // 本物の線: 別経路(旧道など)→本線→海上区間の順
  if (x.ap && t >= 1) line(x.ap, w, h, ALT);
  const n = Math.ceil(x.p.length * t); let i = 0;
  for (const [a, b] of [...(x.w || []), [n, n]]) { line(x.p.slice(i, Math.min(a + 1, n)), w, h, road(x) ? ROAD : hwy(x) ? HWY : RAIL); if (a < n) line(x.p.slice(a, Math.min(b + 1, n)), w, h, SEA); i = b; if (b >= n) break; }
}
/* 周りの県の市町村境。線が多いので別の画布に描いておき、動かしている間は前の絵をずらして使う */
const near = { c: document.createElement('canvas'), key: '', v: null, t: 0 }, asked = {};
function around(w, h) { // 画面に入る県。引いた表示では細かすぎるので出さない
  if (view.s < .0025) return [];
  const o = []; japan.B ||= Object.entries(japan.land).map(([p, rs]) => { const a = rs.flatMap(dec), b = [1e9, 1e9, 0, 0]; for (const [x, y] of a) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } return [+p, b]; });
  const X = w / 2 / view.s, Y = h / 2 / view.s;
  for (const [p, b] of japan.B) {
    if (p === pref || b[0] > view.x + X || b[2] < view.x - X || b[1] > view.y + Y || b[3] < view.y - Y) continue;
    const m = asked[p]; if (m === undefined) { asked[p] = null; loadMap(p).then(m => { asked[p] = m; draw(); }).catch(() => { setTimeout(() => delete asked[p], 5000); }); } else if (m) o.push([p, m]);
  }
  return o;
}
function nearby(w, h, dpr) {
  const ms = around(w, h); if (!ms.length) return;
  const rl = set.map === 'relief', line = names && !blind(), mode = rl + '' + (rl && line), key = [w, h, dpr, view.x, view.y, view.s, pref, mode, ms.map(m => m[0])].join(), c = near.c;
  const render = () => {
    c.width = cv.width; c.height = cv.height; const g = cx; cx = c.getContext('2d'); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const [, m] of ms) { if (!rl) shape(m.L, w, h, dpr, mapd ? '#f1eee6' : '#fff'); rivers(m, w, h, dpr); cx.globalAlpha = Math.min(1, view.s / .006); if (!rl || line) shape(m.M, w, h, dpr, null, rl ? '#5f718750' : mapd ? '#cfcdc4' : '#c3cdd7', .8); cx.globalAlpha = 1; }
    for (const [, m] of ms) shape(m.L, w, h, dpr, null, rl ? '#5f7187' : '#8fa0b3', 1);
    cx = g; near.key = key; near.v = { ...view, w, h, pref, mode };
  };
  clearTimeout(near.t);
  if (near.key !== key) {
    const v = near.v; if (!v || v.w !== w || v.h !== h || v.pref !== pref || v.mode !== mode) render();
    else if (v.x === view.x && v.y === view.y && v.s === view.s) render();
    else near.t = setTimeout(() => { near.v = null; draw(); }, 90);
  }
  const v = near.v, k = view.s / v.s; cx.drawImage(c, (v.x - view.x) * view.s + w / 2 - w / 2 * k, (v.y - view.y) * view.s + h / 2 - h / 2 * k, w * k, h * k);
}
const mine = () => { const a = strokes.flat(); return cur ? a.concat(cur) : a; };
function paint() {
  const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(devicePixelRatio || 1, 3); if (!w || !h) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); const ph = set.map === 'photo', rl = set.map === 'relief';
  if (ph || rl) raster(w, h, dpr, set.map); else { cx.fillStyle = '#c4ddee'; cx.fillRect(0, 0, w, h); }
  if (japan) {
    if (ph) shape(japan.L, w, h, dpr, null, '#ffffff8c', 1); else if (rl) { if (screen === 'home' || view.s < .0025) shape(japan.L, w, h, dpr, null, '#5f7187', .8); } else shape(japan.L, w, h, dpr, mapd ? '#f1eee6' : '#fff', '#8fa0b3', .8);
    if (!ph && screen !== 'home') nearby(w, h, dpr);
    if (mapd && rl) { rivers(mapd, w, h, dpr); if (names && !blind()) shape(mapd.M, w, h, dpr, null, '#5f718766', .9); shape(mapd.L, w, h, dpr, null, '#ffffffb0', 4); shape(mapd.L, w, h, dpr, null, '#33475f', 1.7); }
    if (mapd && !ph && !rl) { shape(mapd.L, w, h, dpr, '#fff', '#5f7187', 1.6); rivers(mapd, w, h, dpr); shape(mapd.M, w, h, dpr, null, '#b9c5d1', .9); shape(mapd.L, w, h, dpr, null, '#5f7187', 1.4); }
    if (mapd && ph && names && !blind()) shape(mapd.M, w, h, dpr, null, '#ffffff50', .8);
    if (!ph) shape(japan.K, w, h, dpr, '#9cc7e2');
  }
  const boxes = [], A = demo || (q && screen !== 'home' ? q : null);
  if (A && !blind()) for (const e of A.e) { const [x, y] = scr(e.slice(1), w, h); boxes.push([x - 14, y - 14, x + 14, y + 14]); }
  const marks = A && !blind() ? A.e.map(e => [e[0], ...scr(e.slice(1), w, h)]) : [];
  if (names && screen !== 'home' && !blind()) { // 地名。全線では、拡大して入りきる大きさになった市町村から出る
    cx.textAlign = 'center'; cx.textBaseline = 'middle'; const used = marks.map(([, x, y]) => [x - 60, y - 44, x + 60, y + 44]);
    for (const [n, X, Y, z, k] of mapd ? mapd.names : around(w, h).flatMap(m => m[1].names)) {
      const px = z * view.s, f = k === 1 ? 14 : 12; if (px < (k === 2 ? 46 : k === 1 ? 34 : 24) || (k === 1 && px > 260)) continue;
      const [x, y] = scr([X, Y], w, h); if (x < 0 || y < 0 || x > w || y > h) continue;
      const tw = n.length * f / 2 + 3, b = [x - tw, y - f * .7, x + tw, y + f * .7];
      if (used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1])) continue; used.push(b);
      cx.font = `${k === 1 ? 800 : 700} ${f}px ${FONT}`; cx.lineWidth = 3; cx.strokeStyle = ph ? '#0a1c3acc' : '#fff'; cx.strokeText(n, x, y); cx.fillStyle = ph ? '#fff' : rl ? '#43556b' : '#66778b'; cx.fillText(n, x, y);
    }
  }
  if (demo) { real(demo, w, h, 1); line(demo.wob, w, h, [['#fff', 8], ['#d2503c', 5]]); }
  else if (A) {
    const m = mine();
    if (res) { line(m, w, h, [['#fff', 8], ['#d2503c', 5]]); real(q, w, h, res.t); }
    else line(m, w, h, [['#fff', 9], ['#d2503c', 5.5]]);
    if (set.hint === 'yes' || res) for (const v of q.v) {
      const [x, y] = scr(v.slice(1), w, h); cx.beginPath(); cx.arc(x, y, 5, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.strokeStyle = '#10233d'; cx.lineWidth = 2; cx.stroke();
      cx.font = `700 13px ${FONT}`; cx.textAlign = 'center'; cx.lineWidth = 4; cx.strokeStyle = '#fff'; cx.strokeText(v[0], x, y - 14); cx.fillStyle = '#10233d'; cx.fillText(v[0], x, y - 14);
    }
  }
  for (const [n, x, y] of marks) { cx.beginPath(); cx.arc(x, y, 9, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.strokeStyle = '#10233d'; cx.lineWidth = 5; cx.stroke(); }
  for (const [n, x, y] of marks) if (!demo) plate(n + (q.o ? '（一周）' : ''), x, y, w, boxes);
  if (!$('inset').hidden) inset();
}
function inset() {
  const c = $('inset').getContext('2d'), g = mapd?.L ? mapd.land.reduce((a, b) => b.length > a.length ? b : a) : null; if (!g || !japan) return;
  const p = g.P ||= dec(g), X = p.map(a => a[0]), Y = p.map(a => a[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
  const s = 150 / Math.max(x1 - x0, y1 - y0), ox = 88 - (x0 + x1) / 2 * s, oy = 88 - (y0 + y1) / 2 * s;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#c4ddee'; c.fillRect(0, 0, 176, 176);
  for (const [l, f] of [[japan.L, '#e4e0d5'], [mapd.L, '#fff']]) { c.setTransform(s, 0, 0, s, l.x * s + ox, l.y * s + oy); c.fillStyle = f; c.fill(l.p, 'evenodd'); c.strokeStyle = '#8fa0b3'; c.lineWidth = 1.5 / s; c.stroke(l.p); }
  c.setTransform(1, 0, 0, 1, 0, 0); const w = cv.clientWidth / view.s * s, h = cv.clientHeight / view.s * s; c.strokeStyle = '#d2503c'; c.lineWidth = 4; c.strokeRect(view.x * s + ox - w / 2, view.y * s + oy - h / 2, w, h);
}

/* ---- 視点 ---- */
function fit(pts, t, r, b, l) {
  let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = cv.clientWidth, h = cv.clientHeight, s = Math.min(Math.max(60, w - l - r) / (x1 - x0 + 40), Math.max(60, h - t - b) / (y1 - y0 + 40));
  view = { s, x: (x0 + x1) / 2 - (l + (w - l - r) / 2 - w / 2) / s, y: (y0 + y1) / 2 - (t + (h - t - b) / 2 - h / 2) / s }; fitS = s; draw();
}
const blind = () => set.hint === 'none' && screen === 'draw'; // 起点・終点も地名も出さない
const main = rs => dec(rs.reduce((a, b) => b.length > a.length ? b : a));
const area = () => pref ? (mapd.A ||= main(mapd.land)) : (japan.A ||= Object.values(japan.land).flatMap(main)); // 表示範囲で場所が分からないよう県・全国の全体
const wide = () => innerWidth >= 860;
function refit() {
  if (screen === 'home' && demo) wide() ? fit(demo.g, 60, 60, 60, 490) : fit(demo.g, 36, 40, $('home').offsetHeight + 24, 40);
  else if (q && blind()) { fit(q.p, 130, 84, 150, 50); maxS = fitS * 6; fit(area(), 100, 76, 130, 16); }
  else if (q && screen === 'draw') fit(q.p.concat(q.e.map(e => e.slice(1))), 130, 84, 200, 50);
  else if (q && screen === 'result') wide() ? fit(q.p.concat(mine()), 110, 110, 60, 500) : fit(q.p.concat(mine()), 110, 84, $('result').offsetHeight + 40, 40);
}
function zoom(f, x = cv.clientWidth / 2, y = cv.clientHeight / 2) {
  const [a, b] = unscr(x, y), s = Math.max(fitS * .5, Math.min(screen === 'result' ? 4 : blind() ? Math.max(maxS, fitS * 6) : fitS * 6, view.s * f)); view.s = s;
  view.x = a - (x - cv.clientWidth / 2) / s; view.y = b - (y - cv.clientHeight / 2) / s; draw();
}

/* ---- 採点 ---- */
function resample(p, n) {
  const d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const L = d.at(-1), o = []; if (!L) return Array(n).fill(p[0]);
  for (let i = 0, j = 1; i < n; i++) { const t = L * i / (n - 1); while (j < p.length - 1 && d[j] < t) j++; const k = (t - d[j - 1]) / (d[j] - d[j - 1] || 1); o.push([p[j - 1][0] + (p[j][0] - p[j - 1][0]) * k, p[j - 1][1] + (p[j][1] - p[j - 1][1]) * k]); }
  return o;
}
function follow(a, b) { // 2本を端から順に対応づけたときの平均距離(DTW)。往復や描き残しも減点になる
  const n = b.length; let D = null, N = null;
  for (let i = 0; i < a.length; i++) {
    const d = new Float64Array(n), c = new Uint16Array(n);
    for (let j = 0; j < n; j++) {
      let v = i || j ? Infinity : 0, k = 0;
      if (i && j) { v = D[j - 1]; k = N[j - 1]; } if (i && D[j] < v) { v = D[j]; k = N[j]; } if (j && d[j - 1] < v) { v = d[j - 1]; k = c[j - 1]; }
      d[j] = v + Math.hypot(a[i][0] - b[j][0], a[i][1] - b[j][1]); c[j] = k + 1;
    } D = d; N = c;
  } return D[n - 1] / N[n - 1];
}
function grade(truth, me, loop) {
  const a = resample(truth, 200), b = resample(me, 200), X = a.map(p => p[0]), Y = a.map(p => p[1]);
  const size = Math.hypot(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)); let d = Infinity;
  for (const r of [a, a.slice().reverse()]) for (let k = 0; k < (loop ? 200 : 1); k += 10) d = Math.min(d, follow(r.slice(k).concat(r.slice(0, k)), b)); // 環状線はどこから描いてもよい
  return { score: Math.round(100 * Math.exp(-((d / size / .075) ** 1.6))), km: d * kmu(a[100][1]) };
}
const WORDS = [[95, 'もう地図はいりません'], [85, 'ほぼ現地の人です'], [70, 'かなり覚えています'], [50, '方向は合っています'], [30, 'うろおぼえです'], [10, '新しいルートの提案です'], [0, '別の土地に着きました']];

/* ---- 画面 ---- */
function show(s) {
  screen = s; document.body.dataset.screen = s;
  for (const [i, on] of [['home', 'home'], ['pick', 'pick'], ['result', 'result'], ['bar', 'draw']]) $(i).hidden = s !== on;
  const play = s === 'draw' || s === 'result'; $('card').hidden = $('tools').hidden = !play; $('inset').hidden = !play || !pref; $('tip').hidden = s !== 'draw';
  $('credit').hidden = s === 'pick'; $('credit').style.bottom = s === 'result' && !wide() ? $('result').offsetHeight + 4 + 'px' : ''; credit(); draw();
}
const NEXT = { white: ['relief', '標高図'], relief: ['photo', '写真'], photo: ['white', '白地図'] };
function credit() {
  $('credit').textContent = { photo: '写真: 地理院タイル（全国最新写真）を加工。', relief: '標高: 地理院タイル（標高タイル）を加工。' }[set.map] || ''; $('credit').append('路線・県境: 国土数値情報（国土交通省）を加工して作成');
  $('legend').hidden = set.map !== 'relief' || screen === 'home' || screen === 'pick'; $('tmap').textContent = NEXT[set.map][1]; $('tmap').setAttribute('aria-label', NEXT[set.map][1] + 'に切り替える'); $('tname').hidden = blind(); $('tname').setAttribute('aria-pressed', names);
}
function sign(k, n) {
  const m = n.match(/^国道(\d+)号$/);
  return m ? `<svg viewBox="0 0 100 92" aria-hidden="true"><path d="M16 3H84Q99 5 97 21C93 50 78 74 60 87Q50 93 40 87C22 74 7 50 3 21Q1 5 16 3Z" fill="#0b4ea2" stroke="#fff" stroke-width="5"/><text x="50" y="20" text-anchor="middle" fill="#fff" font-size="13" font-weight="800">国道</text><text x="50" y="${m[1].length > 2 ? 52 : 55}" text-anchor="middle" fill="#fff" font-size="${m[1].length > 2 ? 34 : 42}" font-weight="800" font-family="Overpass,sans-serif">${m[1]}</text><text x="50" y="69" text-anchor="middle" fill="#fff" font-size="11" font-weight="800">ROUTE</text></svg>`
    : COL[k] === COL.ex ? `<svg viewBox="0 0 60 60" aria-hidden="true"><rect width="60" height="60" rx="10" fill="${COL.ex}"/><rect x="3.5" y="3.5" width="53" height="53" rx="7" fill="none" stroke="#fff" stroke-width="2"/><path d="M23 48L27 13M37 48L33 13M30 45V39M30 33V28M30 23V19" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><path d="M10 22H50" stroke="#fff" stroke-width="5"/><path d="M14 22v8M46 22v8" stroke="#fff" stroke-width="3"/></svg>`
    : `<svg viewBox="0 0 60 60" aria-hidden="true"><rect width="60" height="60" rx="10" fill="${COL[k]}"/><path d="M20 10h20q7 0 7 8v20q0 7-7 7H20q-7 0-7-7V18q0-8 7-8Z" fill="#fff"/><path d="M18 17h24v12H18Z" fill="${COL[k]}"/><circle cx="21" cy="37" r="3" fill="${COL[k]}"/><circle cx="39" cy="37" r="3" fill="${COL[k]}"/><path d="M22 46l-5 7M38 46l5 7" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>`;
}
const keep = () => { save.set = { map: set.map, kind: set.kind, range: set.range, hint: set.hint }; store(); };
const list = () => (set.range === 'all' ? [0] : index.prefs.map(p => p[0])).flatMap(p => index.q[p].filter(x => set.kind.includes(x[3])).map(x => [p, ...x]));
const pname = p => p ? index.prefs[p - 1][1] : '全線';
function count() {
  if (!index) return; const l = list(), done = l.filter(x => save.rec[x[1]]); $('random').disabled = $('choose').disabled = !l.length;
  $('count').textContent = l.length ? `この条件で${l.length}問` : '描く路線を1つ以上えらんでください';
  $('stats').textContent = done.length ? `挑戦ずみ ${done.length}問、初回の平均 ${Math.round(done.reduce((a, x) => a + save.rec[x[1]][0], 0) / done.length)}点` : '';
}
function options(id, key, items, multi) {
  const f = $(id); for (const [v, t] of items) {
    const l = document.createElement('label'), i = document.createElement('input'); i.type = multi ? 'checkbox' : 'radio'; i.name = key; i.id = `${key}-${v}`; i.checked = multi ? set[key].includes(v) : set[key] === v;
    i.onchange = () => { set[key] = multi ? [...f.querySelectorAll('input:checked')].map(x => x.id.slice(key.length + 1)) : v; keep(); count(); credit(); draw(); }; l.append(i, t); f.append(l);
  }
}
function random() {
  const l = list().filter(x => x[1] !== q?.id), fresh = l.filter(x => !save.rec[x[1]]), a = pool ? l.filter(x => x[0] === pool) : l, b = pool ? fresh.filter(x => x[0] === pool) : fresh;
  const c = b.length ? b : a.length ? a : l; if (!c.length) return toast('ほかに出題できる路線がありません'); start(c[Math.random() * c.length | 0][1]);
}
let tt; function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 2600); }
async function start(id) {
  const m = /^[kth]\w+-(all|\d\d)$/.exec(id), p = m ? (m[1] === 'all' ? 0 : +m[1]) : -1, my = ++token; if (p < 0) return home();
  toast('地図を読みこみ中');
  try {
    const [Q, M] = await Promise.all([get(`data/quiz-${pp(p)}.json`), loadMap(p)]); if (my !== token) return;
    const f = Q.find(x => x.id === id); if (!f) return home(); q = f; q.p ||= dec(q.g); if (q.a) q.ap ||= dec(q.a); pref = p; mapd = M;
  } catch { return toast('地図を読みこめませんでした。通信を確認してもう一度お試しください'); }
  $('toast').hidden = true; demo = null; strokes = []; cur = null; res = null; names = set.map !== 'photo';
  $('sign').innerHTML = sign(q.k, q.n); $('qn').textContent = alias[id] || q.n; if (alias[id]) { const f = document.createElement('small'); f.textContent = formal(q.n); $('qn').append(f); } $('qs').textContent = p ? `${pname(p)}内${/^国道/.test(q.n) ? '' : '・' + q.s}` : q.s;
  $('tip').textContent = set.hint === 'none' ? (q.o ? '一周する路線です。場所も思い出して描く' : q.w ? '海上区間もつなげて、場所も思い出して描く' : '起点の場所から思い出して描く（拡大できます）') : q.w ? '海上区間もつなげて、ドラッグで描く' : q.o ? '一周する路線です。ドラッグで描く' : '起点から終点までドラッグで描く（2本指で拡大）';
  history.replaceState(null, '', '#' + id); show('draw'); buttons(); refit();
}
function buttons() { const n = mine().length; $('undo').disabled = $('clear').disabled = !n; $('done').disabled = n < 2 || !!cur; $('tip').hidden = screen !== 'draw' || !!n; }
function finish() {
  const me = mine(); if (me.length < 2) return; let r = grade(q.p, me, q.o), other = false; if (q.ap) { const r2 = grade(q.ap, me); if (r2.score > r.score) { r = r2; other = true; } } const old = save.rec[q.id];
  save.rec[q.id] = old ? [old[0], Math.max(old[1], r.score)] : [r.score, r.score]; store(); res = { ...r, t: 0 };
  $('score').firstChild.textContent = r.score; $('word').textContent = WORDS.find(w => r.score >= w[0])[1];
  $('detail').textContent = `ずれは平均${r.km < 10 ? r.km.toFixed(1) : Math.round(r.km)}km。本物の長さは${Math.round(q.km)}km。` + (other ? '並走する別の経路（旧道など）と一致しました。' : '') + (old ? `初回${old[0]}点、最高${save.rec[q.id][1]}点` : '');
  document.querySelector('.real').className = 'real' + (road(q) ? '' : hwy(q) ? ' hwy' : ' rail'); $('k-alt').hidden = !q.ap; $('k-sea').hidden = !q.w; $('tolist').hidden = !list().some(x => x[1] === q.id); show('result'); refit(); const t0 = performance.now(), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const R = res, step = t => { if (res !== R) return; R.t = still ? 1 : Math.min(1, Math.max(0, (t - t0) / 1100)); draw(); if (R.t < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
}
async function home() {
  token++; q = null; res = null; strokes = []; cur = null; mapd = null; pref = 0; pool = null; names = true; history.replaceState(null, '', location.pathname + location.search);
  fromList = false; $('linked').hidden = true; $('toast').hidden = true; show('home'); count();
  if (!home.d) { const Q = await get('data/quiz-00.json').catch(() => null), d = Q?.find(x => x.id === 'k16-all') || Q?.[0]; if (!d) return; const g = dec(d.g), a = resample(g, 60); home.d = { e: d.e, g, p: g, w: d.w, k: 'k1', wob: a.map(([x, y], i) => [x + Math.sin(i / 5) * 1500 * Math.sin(i / 59 * 3.14), y + Math.cos(i / 4) * 1300 * Math.sin(i / 59 * 3.14)]).slice(0, 44) }; }
  if (screen === 'home') { demo = home.d; refit(); }
}
const RANK = [0, 30, 50, 70, 85], rank = v => RANK.findLastIndex(x => v >= x); // 一覧の色分け。区切りはWORDSと同じ
const forms = {}; // 県の形(一覧の小さな絵)。離れた島は省く
function shapeOf(p) {
  if (forms[p]) return forms[p]; const R = japan.land[p].map(dec), M = R.reduce((a, b) => b.length > a.length ? b : a), X = M.map(a => a[0]), Y = M.map(a => a[1]);
  const x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), k = 42 / Math.max(x1 - x0, y1 - y0), ox = 22 - (x0 + x1) / 2 * k, oy = 22 - (y0 + y1) / 2 * k; let o = '';
  for (const r of R) {
    const a = []; for (const [x, y] of r) { const u = x * k + ox, w = y * k + oy, l = a.at(-1); if (!l || Math.hypot(u - l[0], w - l[1]) > .5) a.push([u, w]); }
    if (a.length > 3 && a.every(([u, w]) => u > -.5 && u < 44.5 && w > -.5 && w < 44.5)) o += 'M' + a.map(c => c.map(z => z.toFixed(1)).join(' ')).join('L') + 'Z';
  }
  return forms[p] = o;
}
let fromList = false; // 一覧から始めたら「やめる」でも一覧へ戻る
function toList() { // 今の路線がある一覧へ戻り、その路線を見える位置に出す
  const p = pref, id = q.id; home(); pick(p); const b = $('picklist').querySelector(`[data-id="${id}"]`); if (b) { b.scrollIntoView({ block: 'center' }); b.focus({ preventScroll: true }); }
}
function pick(p) { // p: undefined=県一覧, 0..47=路線一覧
  const box = $('picklist'); box.textContent = ''; if (set.range === 'all') p = 0; const l = list();
  const el = (tag, c, t) => { const e = document.createElement(tag); e.className = c; e.textContent = t; return e; };
  // w: 下端に引く線の長さ(%)。描いた路線は最高点、県は描いた割合。未挑戦なら線なし
  const add = (t, s, f, c = '', w = 0, best, cap = '最高') => {
    const b = el('button', c, ''), m = el('span', 'nm', t); if (s) m.append(el('small', '', s.trim())); b.append(m);
    if (best !== undefined) { const v = el('span', 'best', ''); v.append(el('small', '', cap), el('b', '', best), '点'); b.append(v); }
    if (c.includes('done')) b.style.setProperty('--w', Math.max(w, 3) + '%'); b.onclick = f; box.append(b); return b;
  };
  if (p === undefined) for (const [i, n] of index.prefs) {
    const a = l.filter(x => x[0] === i), v = a.flatMap(x => save.rec[x[1]] ? [save.rec[x[1]][1]] : []), d = v.length; if (!a.length) continue;
    const m = d && Math.round(v.reduce((x, y) => x + y, 0) / d), b = add(n, d === a.length ? `全${d}問` : d ? `${d}/${a.length}` : `${a.length}問`, () => pick(i), 'pref' + (d ? ' s' + rank(m) : ''), 0, d ? m : undefined, '平均');
    b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 44 44" aria-hidden="true"><path d="${shapeOf(i)}"/></svg>`);
    if (d) { const t = el('span', 'stack', ''); for (let k = 4; k >= 0; k--) { const c = v.filter(x => rank(x) === k).length; if (c) { const e = el('i', 's' + k, ''); e.style.width = c / a.length * 100 + '%'; t.append(e); } } b.append(t); }
  } else {
    const a = l.filter(x => x[0] === p); add('おまかせ', '', () => { pool = p || null; fromList = true; random(); }, 'go');
    for (const [, id, n, s] of a) { const r = save.rec[id]; add(alias[id] || n, (alias[id] ? formal(n) + '\n' : '') + (/^国道/.test(n) && p ? '' : s) + (r && r[0] !== r[1] ? `\n初回は${r[0]}点` : ''), () => { pool = p || null; fromList = true; start(id); }, r ? 'done s' + rank(r[1]) : '', r?.[1], r?.[1]).dataset.id = id; }
  }
  const n = p === undefined ? l : l.filter(x => x[0] === p), d = n.filter(x => save.rec[x[1]]).length; $('pickdone').textContent = d ? `${n.length}問のうち${d}問を描いた` : `${n.length}問`;
  $('scale').hidden = !d; if (!$('scale').children.length) RANK.forEach((x, i) => $('scale').append(el('span', 's' + i, i === 4 ? `${x}点〜` : `${x}〜${RANK[i + 1] - 1}`)));
  $('picktitle').textContent = p === undefined ? '県をえらぶ' : p ? pname(p) : '全線をえらぶ'; $('pickback').onclick = () => p ? pick() : home(); show('pick'); $('pick').scrollTop = 0;
}

/* ---- 操作 ---- */
const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.onpointerdown = e => {
  if (screen !== 'draw' && screen !== 'result') return; e.preventDefault(); cv.setPointerCapture(e.pointerId); const p = pos(e); ptr.set(e.pointerId, p);
  if (ptr.size === 2) { cur = null; pinch = [...ptr.values()]; buttons(); draw(); }
  else if (ptr.size === 1 && screen === 'draw' && e.button === 0) { cur = [unscr(...p)]; draw(); }
};
cv.onpointermove = e => {
  if (!ptr.has(e.pointerId)) return; const o = ptr.get(e.pointerId), p = pos(e); ptr.set(e.pointerId, p);
  if (ptr.size >= 2 && pinch) {
    const [a, b] = pinch, [c, d] = [...ptr.values()], D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    view.x -= ((c[0] + d[0]) - (a[0] + b[0])) / 2 / view.s; view.y -= ((c[1] + d[1]) - (a[1] + b[1])) / 2 / view.s; zoom(D(c, d) / (D(a, b) || 1), (c[0] + d[0]) / 2, (c[1] + d[1]) / 2); pinch = [c, d];
  } else if (cur) { for (const v of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const u = unscr(...pos(v)), l = cur.at(-1); if (Math.hypot(u[0] - l[0], u[1] - l[1]) * view.s > 1.5) cur.push(u); } draw(); }
  else if (!pinch) { view.x -= (p[0] - o[0]) / view.s; view.y -= (p[1] - o[1]) / view.s; draw(); }
};
const up = e => { ptr.delete(e.pointerId); if (cur) { if (cur.length > 1 || strokes.length) strokes.push(cur); cur = null; buttons(); } if (!ptr.size) pinch = null; draw(); };
cv.onpointerup = cv.onpointercancel = up; cv.oncontextmenu = e => e.preventDefault();
cv.addEventListener('wheel', e => { if (screen !== 'draw' && screen !== 'result') return; e.preventDefault(); zoom(Math.exp(-e.deltaY * .0015), ...pos(e)); }, { passive: false });
$('undo').onclick = () => { strokes.pop(); buttons(); draw(); }; $('clear').onclick = () => { strokes = []; buttons(); draw(); };
$('done').onclick = finish; $('quit').onclick = () => fromList ? toList() : home(); $('home2').onclick = home; $('tolist').onclick = toList; $('next').onclick = $('random').onclick = () => random(); $('again').onclick = () => start(q.id);
$('choose').onclick = () => pick(); $('zin').onclick = () => zoom(1.6); $('zout').onclick = () => zoom(1 / 1.6); $('zfit').onclick = refit;
$('tmap').onclick = () => { set.map = NEXT[set.map][0]; $(`map-${set.map}`).checked = true; keep(); credit(); draw(); };
$('tname').onclick = () => { names = !names; credit(); draw(); };
addEventListener('keydown', e => { if (screen !== 'draw') return; if (e.key === 'z' && (e.ctrlKey || e.metaKey)) $('undo').click(); });
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h && h !== q?.id) start(h); });
new ResizeObserver(() => refit()).observe(cv);

options('f-map', 'map', [['white', '白地図'], ['relief', '標高図'], ['photo', '航空写真']]); options('f-kind', 'kind', KINDS, true);
options('f-range', 'range', [['pref', '県内の区間'], ['all', '県をまたぐ全線']]); options('f-hint', 'hint', [['none', 'ヒントなし'], ['no', '起点と終点だけ'], ['yes', '経由地も出す']]);
credit(); $('random').disabled = $('choose').disabled = true;
Promise.all([get('data/index.json'), get('data/japan.json'), get('data/alias.json').catch(() => ({}))]).then(async ([i, j, al]) => {
  index = i; alias = al; const r = Object.values(j.land).flat(); j.L = layer(r, 3700000, 1650000); j.K = layer(j.lake, 3700000, 1650000); japan = j;
  const h = location.hash.slice(1); await home(); let f; for (const p in i.q) for (const x of i.q[p]) if (x[0] === h) f = [+p, x];
  if (f) { const b = $('linked'); b.textContent = `${f[0] ? pname(f[0]) + 'の' : ''}${full(h, f[1][1])}に挑戦`; b.hidden = false; b.onclick = () => start(h); refit(); }
}).catch(() => { $('count').textContent = '地図データを読みこめませんでした。再読み込みしてください'; });
document.fonts?.ready.then(draw);
window.__game = { grade, dec, resample, get q() { return q; }, get view() { return view; }, get res() { return res; } };
}
