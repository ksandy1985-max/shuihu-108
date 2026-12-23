/* ============ 水浒卡 · 梁山干脆面 —— 引擎与界面 ============ */
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sleep = ms => new Promise(r => setTimeout(r, ms * (window.SPEED || 1)));
const wpick = w => { let s = 0; for (const k in w) s += w[k]; let x = Math.random() * s; for (const k in w) { x -= w[k]; if (x < 0) return k; } return Object.keys(w)[0]; };

let S = null, R = null, B = null, P = null, REWARD = null;
let SCREEN = 'title', BUSY = false, SEL = null, UID = 1;
const FXQ = [], SHQ = [];

/* ---------- 存档 ---------- */
const SAVE_KEY = 'shuihu108_v1', RUN_KEY = 'shuihu108_run_v1';
function loadSave() {
  try { S = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { S = null; }
  S = Object.assign({ unlocked: [], col: {}, runs: 0, wins: 0, mute: false, best: 0 }, S || {});
}
function saveMeta() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { } }
function saveRun() { try { if (R) localStorage.setItem(RUN_KEY, JSON.stringify(R)); else localStorage.removeItem(RUN_KEY); } catch (e) { } }
function loadRun() { try { return JSON.parse(localStorage.getItem(RUN_KEY)); } catch (e) { return null; } }
function heroUnlocked(id) { const u = HEROES[id].unlock; return !u || S.unlocked.includes(u); }

/* ---------- 音效（WebAudio 合成） ---------- */
let AC = null;
function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
function tone(f, dur, type = 'sine', vol = .15, f2) {
  if (S && S.mute) return; const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, a.currentTime);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, a.currentTime + dur);
  g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + dur);
  o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur);
}
function noise(dur, vol = .2, freq = 2000) {
  if (S && S.mute) return; const a = ac(); if (!a) return;
  const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(a.destination); s.start();
}
const SFX = {
  tap: () => tone(700, .05, 'triangle', .06),
  card: () => noise(.09, .25, 3500),
  hit: () => { noise(.12, .35, 700); tone(130, .12, 'square', .08, 60); },
  hurt: () => { noise(.18, .4, 400); tone(90, .2, 'sawtooth', .08, 50); if (navigator.vibrate) navigator.vibrate(40); },
  block: () => tone(900, .12, 'triangle', .07, 1300),
  tear: () => { noise(.4, .45, 2600); setTimeout(() => noise(.2, .3, 4000), 120); },
  flip: () => noise(.06, .25, 5000),
  gold: () => [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => tone(f, .2, 'sine', .08), i * 70)),
  shine: () => [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => tone(f, .35, 'triangle', .07), i * 60)),
  win: () => [392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, .3, 'triangle', .1), i * 110)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, .4, 'sine', .1), i * 160)),
  err: () => tone(160, .12, 'square', .06),
};

/* ---------- 通用 UI ---------- */
function toast(msg) {
  const t = $('#toast'); const d = document.createElement('div'); d.className = 'tst'; d.innerHTML = msg; t.appendChild(d);
  setTimeout(() => d.classList.add('out'), 1600); setTimeout(() => d.remove(), 2000);
}
function modal(html, btns, opts = {}) {
  return new Promise(res => {
    const m = $('#modal');
    m.innerHTML = `<div class="mbg"><div class="mbox ${opts.cls || ''}">${html}<div class="mbtns">${btns.map((b, i) => `<button class="btn ${b.cls || ''}" data-mi="${i}" ${b.dis ? 'disabled' : ''}>${b.l}</button>`).join('')}</div></div></div>`;
    m.classList.add('on');
    const close = v => { m.classList.remove('on'); m.innerHTML = ''; m.onclick = null; res(v); };
    m.onclick = e => {
      const b = e.target.closest('[data-mi]'); if (b && !b.disabled) { SFX.tap(); return close(btns[+b.dataset.mi].v); }
      const mv = e.target.closest('[data-mv]'); if (mv) { SFX.tap(); return close(opts.vals ? opts.vals[+mv.dataset.mv] : mv.dataset.mv); }
      if (opts.dismiss && e.target.classList.contains('mbg')) close(null);
    };
  });
}
const info = (title, body) => modal(`<div class="mt calli">${title}</div><div class="mbody">${body}</div>`, [{ l: '知道了' }], { dismiss: 1 });
const kwify = s => s.replace(/【(.+?)】/g, '<b class="kw">$1</b>');

function fx(k, text, cls) { FXQ.push({ k, text, cls }); }
function fxP(text, cls) { fx('p', text, cls); }
function shake(k, cls = 'shake') { SHQ.push({ k, cls }); }
function flushFx() {
  const layer = $('#fx'); const used = {};
  while (FXQ.length) {
    const f = FXQ.shift(); const el = document.querySelector(`[data-k="${f.k}"]`); if (!el) continue;
    const r = el.getBoundingClientRect(); const n = used[f.k] = (used[f.k] || 0) + 1;
    const d = document.createElement('div'); d.className = 'flt ' + (f.cls || ''); d.textContent = f.text;
    d.style.left = (r.left + r.width / 2) + 'px'; d.style.top = (r.top + r.height * .35 - (n - 1) * 22) + 'px';
    layer.appendChild(d); setTimeout(() => d.remove(), 1000);
  }
  while (SHQ.length) {
    const s = SHQ.shift(); const el = document.querySelector(`[data-k="${s.k}"]`); if (!el) continue;
    el.classList.remove(s.cls); void el.offsetWidth; el.classList.add(s.cls);
  }
}

/* ---------- 卡面 ---------- */
const CN = '零一二三四五六七八九';
function cnNum(n) {
  if (n < 10) return CN[n]; if (n < 20) return '十' + (n % 10 ? CN[n % 10] : '');
  if (n < 100) return CN[Math.floor(n / 10)] + '十' + (n % 10 ? CN[n % 10] : '');
  return '一百' + (n % 100 ? '零' + CN[n % 100] : '');
}
const AXE = '<rect x="48.5" y="10" width="3" height="86"/><path d="M51 12Q76 8 78 32Q68 27 51 30Z"/>';
const SPEAR = '<rect x="48.5" y="22" width="3" height="76"/><path d="M50 2L56 16L50 26L44 16Z"/><path class="tas" d="M46 26q-7 9-2 16M54 26q7 9 2 16"/>';
const ROD = Array.from({ length: 8 }, (_, i) => `<rect x="46" y="${6 + i * 9}" width="8" height="7.5" rx="2"/>`).join('') + '<rect x="47.5" y="78" width="5" height="18"/>';
const COIN = (x, y, r) => `<path fill-rule="evenodd" d="M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0-${r * 2} 0ZM${x - r * .3} ${y - r * .3}h${r * .6}v${r * .6}h-${r * .6}Z"/>`;
const WP = {
  spear: SPEAR,
  snake: '<rect x="48.5" y="26" width="3" height="72"/><path d="M50 2c7 5-3 9 3 14s-4 7-1 12h-4c-3-5 6-7 0-12s3-9 2-14z"/><path class="tas" d="M46 28q-7 9-2 16M54 28q7 9 2 16"/>',
  staff: '<rect x="47" y="4" width="6" height="92" rx="3"/><rect x="45" y="9" width="10" height="5" rx="1"/><rect x="45" y="86" width="10" height="5" rx="1"/>',
  chan: '<rect x="48" y="16" width="4" height="82" rx="2"/><path class="ln" d="M37 22Q50 -4 63 22"/><circle class="ln" cx="50" cy="12" r="5"/><path d="M44 92h12l-6 8z"/>',
  guandao: '<rect x="48.5" y="30" width="3" height="68"/><path d="M51 3C66 10 68 28 57 37H47V10Z"/><circle cx="50" cy="41" r="3.5"/>',
  sword: '<path d="M50 4L54 12V66H46V12Z"/><rect x="39" y="66" width="22" height="4" rx="2"/><rect x="48" y="70" width="4" height="18"/><circle cx="50" cy="91" r="3"/>',
  sabre: '<path d="M47 70V16Q49 4 59 6Q55 32 54 70Z"/><rect x="41" y="70" width="18" height="4" rx="2"/><rect x="48" y="74" width="4" height="18"/>',
  knives: '<g transform="rotate(-28 50 60)"><path d="M48 62V22Q50 13 56 14Q53 34 53 62Z"/><rect x="47" y="62" width="7" height="16" rx="2"/></g><g transform="rotate(28 50 60)"><path d="M48 62V22Q50 13 56 14Q53 34 53 62Z"/><rect x="47" y="62" width="7" height="16" rx="2"/></g>',
  bow: '<path class="ln" d="M34 8Q86 50 34 92"/><path class="th" d="M34 8V92M16 50H86"/><path d="M92 50l-10-6v12z"/>',
  axe: AXE,
  axes: `<g transform="rotate(-24 50 54)">${AXE}</g><g transform="rotate(24 50 54) translate(100 0) scale(-1 1)">${AXE}</g>`,
  whip: `<g transform="rotate(-20 50 54)">${ROD}</g><g transform="rotate(20 50 54)">${ROD}</g>`,
  mace: '<rect x="48.5" y="34" width="3" height="62"/><ellipse cx="50" cy="20" rx="9" ry="16"/><path class="th" d="M41 10l-7-3M59 10l7-3M40 22h-8M60 22h8M42 33l-6 4M58 33l6 4M50 4V-2"/>',
  fork: '<rect x="48.5" y="24" width="3" height="74"/><path class="ln" d="M37 4V19Q50 30 63 19V4M50 1V24"/>',
  hook: '<rect x="48.5" y="20" width="3" height="78"/><path d="M50 2L55 14L50 22L45 14Z"/><path class="ln" d="M51 26Q68 26 65 42"/>',
  stones: '<circle cx="30" cy="70" r="10"/><circle cx="56" cy="47" r="7.5"/><circle cx="76" cy="27" r="5.5"/><path class="th" d="M6 90L20 79M38 63L48 55M62 41L70 34"/>',
  coins: COIN(36, 62, 16) + COIN(64, 54, 16) + COIN(48, 32, 14),
  fan: '<path d="M50 62L20 20Q50 0 80 20Z"/><path class="cut" d="M50 60L33 12M50 60V6M50 60L67 12"/><rect x="47.5" y="60" width="5" height="34" rx="2"/>',
  flag: '<rect x="18" y="4" width="4" height="94" rx="2"/><path d="M22 10Q44 2 60 12T90 14V50Q74 42 58 50T22 46Z"/>',
  fist: '<rect x="28" y="26" width="44" height="38" rx="13"/><path class="cut" d="M39 28v16M50 28v16M61 28v16"/><rect x="35" y="60" width="30" height="32" rx="7"/><path class="th" d="M12 22l10 6M8 42h12M12 62l10-6"/>',
  shield: '<path d="M50 6L84 18Q82 62 50 94Q18 62 16 18Z"/><path class="cut" d="M50 18L72 26Q70 58 50 80Q30 58 28 26Z"/>',
  wave: '<path class="ln" d="M2 40Q14 28 26 40T50 40T74 40T98 40M2 58Q14 46 26 58T50 58T74 58T98 58M2 76Q14 64 26 76T50 76T74 76T98 76"/>',
  wind: '<path class="ln" d="M8 38H60Q76 38 73 25Q70 14 58 20M8 56H78Q94 56 91 69Q88 80 76 75M20 74H52"/>',
  oar: '<rect x="48.5" y="4" width="3" height="66"/><ellipse cx="50" cy="82" rx="10" ry="17"/>',
  spears: `<g transform="rotate(-18 50 50)">${SPEAR}</g><g transform="rotate(18 50 50)">${SPEAR}</g>`,
};
const NOROT = new Set(['bow', 'stones', 'coins', 'wave', 'wind', 'fist', 'shield', 'fan', 'flag', 'knives', 'axes', 'whip', 'spears']);
function wpSVG(k) { const p = WP[k] || ''; return `<svg class="wp" viewBox="0 0 100 100">${NOROT.has(k) ? p : `<g transform="rotate(35 50 50)">${p}</g>`}</svg>`; }

function cardHTML(c, o = {}) {
  const d = CARDS[c.id], up = !!c.up;
  const base = up && d.cu !== undefined ? d.cu : d.cost;
  const cost = o.cost !== undefined ? o.cost : base;
  const art = d.art
    ? `<div class="art-img a-${d.art}"></div><div class="bigch sm">${d.ch}</div>`
    : `<div class="art-cal t-${TYPE_CLS[d.type]}"><div class="sun"></div>${wpSVG(d.wp)}<div class="bigch">${d.ch}</div></div>`;
  return `<div class="card r${d.r} ${TYPE_CLS[d.type]} ${up ? 'upg' : ''} ${o.mini ? 'mini' : ''} ${o.cls || ''}" ${o.attr || ''}>
<div class="cf"><div class="art">${art}<div class="rank">${d.seat ? `第${cnNum(d.seat)}位 · ${d.star}` : '基础'}</div></div>
<div class="cost ${cost < base ? 'cheap' : ''}"><span>${cost}</span></div>
<div class="ribbon calli">${d.name}</div>
<div class="ttl"><span class="nick">${d.nick || ''}</span><span class="sk calli">${d.sk}${up ? '+' : ''}</span></div>
<div class="desc"><i class="ty">${d.type}</i>${kwify(d.desc(up, c))}</div>
${d.seal ? `<div class="seal">${d.seal}</div>` : ''}</div>${d.r === 3 ? '<div class="holo"></div>' : ''}</div>`;
}
function cardBack(o = {}) {
  return `<div class="card back ${o.cls || ''}" ${o.attr || ''}><div class="cbk"><div class="cbk-ring"><span class="calli">梁山泊</span><small>替天行道</small></div></div></div>`;
}
async function zoomCard(c) {
  const d = CARDS[c.id];
  const kws = [...new Set((d.desc(c.up, c).match(/【(.+?)】/g) || []).map(s => s.slice(1, -1)))].filter(k => KW[k]);
  const showUp = !c.up && o_upgradable(c);
  await modal(`<div class="zoom">${cardHTML(c)}${showUp ? `<div class="zoom-up"><small>淬炼后</small>${cardHTML({ id: c.id, up: true })}</div>` : ''}</div>
  <div class="kwl">${d.type === '义' ? `<p><b class="kw">义</b>${KW['义']}</p>` : ''}${kws.map(k => `<p><b class="kw">${k}</b>${KW[k]}</p>`).join('')}</div>`, [{ l: '关闭' }], { dismiss: 1, cls: 'wide' });
}
function o_upgradable() { return true; }

/* ---------- 战斗辅助（供卡牌数据调用） ---------- */
const ST_NAME = { str: '武力', drunk: '醉意', vuln: '破甲', weak: '虚弱', bleed: '流血' };
const ST_SHORT = { str: '力', drunk: '醉', vuln: '破', weak: '弱', bleed: '血' };
const hasRelic = id => !!R && R.relics.includes(id);
const alive = () => B ? B.enemies.filter(e => !e.dead) : [];
function linked(id) { return R.hero === id || (B && (B.played.includes(id) || !!B.powers[id])); }
function calcDmg(base, t, mult = 1) {
  const p = B.p.st; let d = base + (p.str || 0) + (p.drunk || 0) + (R.hero === 'linchong' && R.hp * 2 < R.maxHp ? 3 : 0);
  d *= mult; if (p.weak) d *= .75; if (t && t.st.vuln) d *= 1.5; return Math.max(0, Math.floor(d));
}
function D(n) { if (!B || !R) return `<b class="n">${n}</b>`; const v = calcDmg(n, null); return `<b class="n ${v > n ? 'up' : v < n ? 'dn' : ''}">${v}</b>`; }
function Bk(n) { const v = n + (hasRelic('chanzhang') ? 2 : 0); return `<b class="n ${v > n ? 'up' : ''}">${v}</b>`; }
function takeSm(x) { const s = x.sm || 0; x.sm = 0; return s; }
function hitEnemy(e, d) {
  if (e.dead) return; let r = d;
  if (e.block > 0) { const a = Math.min(e.block, r); e.block -= a; r -= a; }
  e.hp -= r; fx(e.k, r > 0 ? `-${r}` : '格挡', r > 0 ? 'dmg' : 'blk'); shake(e.k); SFX.hit();
  if (e.hp <= 0) { e.hp = 0; e.dead = true; e.st = {}; e.block = 0; }
}
async function atk(x, t, base, o = {}) {
  const times = o.times || 1;
  for (let i = 0; i < times; i++) {
    let tt;
    if (o.random) { const al = alive(); if (!al.length) return; tt = pick(al); }
    else { tt = t || alive()[0]; if (!tt || tt.dead) return; }
    const m = typeof o.mult === 'function' ? o.mult(tt) : (o.mult || 1);
    hitEnemy(tt, calcDmg(base + takeSm(x), tt, m));
    if (tt.dead && o.onKill) o.onKill(tt);
    if (times > 1 && i < times - 1) { render(); await sleep(150); }
  }
}
async function atkAll(x, base, times = 1) {
  for (let i = 0; i < times; i++) {
    const sm = takeSm(x);
    alive().forEach(e => hitEnemy(e, calcDmg(base + sm, e)));
    if (i < times - 1) { render(); await sleep(170); }
  }
}
function block(x, n, raw) {
  let v = n; if (!raw && hasRelic('chanzhang')) v += 2;
  if (B.ycBond && !B.ycUsed) { v += 3; B.ycUsed = true; }
  B.p.block += v; fxP(`+${v}格挡`, 'blk'); SFX.block();
}
function addSt(t, k, n) {
  if (!t || t.dead || !n) return; t.st[k] = (t.st[k] || 0) + n;
  fx(t === B.p ? 'p' : t.k, `${ST_NAME[k]}+${n}`, (k === 'str' || k === 'drunk') ? 'buff' : 'debuff');
}
function power(id) { B.powers[id] = (B.powers[id] || 0) + 1; fxP(CARDS[id].sk, 'buff'); SFX.shine(); }
function drawCards(n) {
  const got = [];
  for (let i = 0; i < n; i++) {
    if (B.hand.length >= 10) break;
    if (!B.draw.length) { if (!B.discard.length) break; B.draw = shuffle(B.discard); B.discard = []; }
    const c = B.draw.pop(); B.hand.push(c); got.push(c);
  }
  return got;
}
function loseHp(n) { R.hp = Math.max(0, R.hp - n); fxP(`-${n}`, 'dmg'); shake('p'); SFX.hurt(); }
function heal(n) { const v = Math.min(n, R.maxHp - R.hp); R.hp += v; if (B) fxP(`+${v}`, 'heal'); return v; }
function hurt(n) { R.hp = Math.max(1, R.hp - n); }
function gainRelic(id) { if (R.relics.includes(id)) return; R.relics.push(id); RELICS[id].onGet && RELICS[id].onGet(); }
function randomRelic() { const p = Object.keys(RELICS).filter(r => !R.relics.includes(r)); return p.length ? pick(p) : null; }
function upgradeRandom(n) {
  const c = shuffle(R.deck.filter(c => !c.up)).slice(0, n); c.forEach(x => x.up = true);
  return c.length ? '淬炼了' + c.map(x => `「${CARDS[x.id].sk}」`).join('') : '';
}
function chooseCard(cards, title) {
  return modal(`<div class="mt calli">${title}</div><div class="pickrow">${cards.map((c, i) => `<div data-mv="${i}">${cardHTML(c, { cost: cardCost(c) })}</div>`).join('')}</div>`,
    [], { vals: cards, cls: 'wide' });
}
function cardCost(c) {
  const d = CARDS[c.id]; let v = (c.up && d.cu !== undefined) ? d.cu : d.cost;
  if (!B) return v; if (c.free) return 0;
  if (c.id === 'dongping' && B.atkCount >= 2) return 0;
  if (c.id === 'lujunyi' && B.luDisc) v -= 1;
  if (d.seat && B.powers.songjiang && !B.sjUsed) v -= B.powers.songjiang;
  return Math.max(0, v);
}
const retains = c => CARDS[c.id].retain || (c.id === 'daizong' && c.up);

/* ---------- 羁绊 ---------- */
function bondCount(k, deck = R.deck) { const ids = new Set(deck.map(c => c.id)); ids.add(R.hero); return BONDS[k].members.filter(m => ids.has(m)).length; }
function bondLevel(k) { const n = bondCount(k), red = hasRelic('xinghuangqi') ? 1 : 0; let lv = 0; BONDS[k].tiers.forEach((t, i) => { if (n >= Math.max(1, t[0] - red)) lv = i + 1; }); return lv; }
function bondsHTML(all) {
  return Object.keys(BONDS).map(k => {
    const n = bondCount(k), lv = bondLevel(k); if (!all && !n) return '';
    const b = BONDS[k], red = hasRelic('xinghuangqi') ? 1 : 0;
    return `<div class="bond ${lv ? 'on' : ''}" data-a="bond" data-id="${k}"><b class="calli">${b.name}</b><span>${n}/${b.members.length}</span>${b.tiers.map((t, i) => `<i class="${lv > i ? 'on' : ''}">${Math.max(1, t[0] - red)}</i>`).join('')}</div>`;
  }).join('');
}

/* ---------- 新局 / 地图 ---------- */
function newRun(hero) {
  const h = HEROES[hero];
  R = { hero, hp: h.hp, maxHp: h.hp, gold: 99, deck: [], relics: [], act: 1, map: null, pos: { r: -1, c: -1 }, path: [], nodeDone: true,
    packQueue: [], afterPack: 'node', removes: 0, shop: null, ev: null, stats: { fights: 0, elites: 0, bosses: 0, packs: 0, t0: Date.now() } };
  for (let i = 0; i < 5; i++) R.deck.push({ u: UID++, id: 'quan' });
  for (let i = 0; i < 4; i++) R.deck.push({ u: UID++, id: 'zhaojia' });
  R.deck.push({ u: UID++, id: hero });
  S.runs++; saveMeta();
  R.map = genMap(); saveRun(); go('act');
}
function genMap() {
  const rows = [];
  for (let r = 0; r < 8; r++) {
    if (r === 7) { rows.push([null, { t: 'boss', to: [] }, null]); continue; }
    rows.push([0, 1, 2].map(() => ({ t: nodeType(r) })));
  }
  const has = t => rows.some(row => row.some(n => n && n.t === t));
  if (!has('shop')) rows[rnd(2, 4)][rnd(0, 2)].t = 'shop';
  if (!has('elite')) rows[rnd(3, 5)][rnd(0, 2)].t = 'elite';
  for (let r = 0; r < 7; r++) for (let c = 0; c < 3; c++) {
    const n = rows[r][c];
    if (r === 6) { n.to = [1]; continue; }
    const to = new Set([c]);
    if (Math.random() < .5) to.add(c === 0 ? 1 : c === 2 ? 1 : (Math.random() < .5 ? 0 : 2));
    n.to = [...to].sort();
  }
  return rows;
}
function nodeType(r) {
  if (r === 0) return 'fight'; if (r === 6) return 'rest';
  return wpick(r <= 2 ? { fight: 50, event: 25, shop: 12, chest: 13 } : { fight: 40, elite: 22, event: 18, shop: 10, chest: 5, rest: 5 });
}
function availNodes() {
  if (R.pos.r < 0) return [0, 1, 2].map(c => [0, c]);
  const n = R.map[R.pos.r][R.pos.c]; return (n.to || []).map(c => [R.pos.r + 1, c]);
}
function enterNode(r, c, resume) {
  if (!resume) { R.pos = { r, c }; R.path.push([r, c]); }
  R.nodeDone = false; saveRun();
  const n = R.map[r][c], A = ACTS[R.act];
  if (n.t === 'fight') startBattle(pick(r <= 1 ? A.easy : A.normal), 'normal');
  else if (n.t === 'elite') startBattle(pick(A.elite), 'elite');
  else if (n.t === 'boss') startBattle(A.boss, 'boss');
  else if (n.t === 'rest') go('rest');
  else if (n.t === 'shop') { genShop(); go('shop'); }
  else if (n.t === 'event') { const pool = EVENTS.filter(e => !e.acts || e.acts.includes(R.act)); R.ev = pick(pool).id; go('event'); }
  else if (n.t === 'chest') go('chest');
}
function finishNode() {
  R.nodeDone = true;
  const n = R.map[R.pos.r][R.pos.c];
  if (n.t === 'boss') {
    if (R.act >= 3) { victory(); return; }
    R.act++; R.map = genMap(); R.pos = { r: -1, c: -1 }; R.path = []; saveRun(); go('act'); return;
  }
  saveRun(); go('map');
}

/* ---------- 战斗 ---------- */
function addEnemy(id, slot) {
  const d = ENEMIES[id];
  const e = { id, name: d.name, ch: d.ch, hp: rnd(d.hp[0], d.hp[1]), block: 0, st: {}, turn: 0, elite: !!d.elite, boss: !!d.boss, tags: d.tags || [] };
  e.max = e.hp;
  if (slot === undefined) slot = B.enemies.length;
  e.k = 'e' + slot; B.enemies[slot] = e; decide(e); return e;
}
function decide(e) { const d = ENEMIES[e.id]; e.intent = d.moves[d.ai(e)]; }
function startBattle(ids, kind, extra = {}) {
  B = { kind, extraPack: extra.extraPack || 0, enemies: [], draw: shuffle(R.deck.map(c => ({ ...c, rb: 0, free: false }))), hand: [], discard: [], exhaust: [],
    energy: 0, turn: 0, p: { block: 0, st: {} }, powers: {}, lin: 0, shi: 0, played: [], atkCount: 0, cardsThisTurn: 0, sjUsed: false, luDisc: 0,
    next: { e: 0, d: 0 }, goldBonus: 0, thorns: 0, halfFirst: hasRelic('yanlingjia'), shemaoUsed: false, ycBond: false, ycUsed: false,
    turnBlock: 0, startBlock: 0, firstDraw: 0, firstEnergy: 0, over: false };
  ids.forEach(id => addEnemy(id));
  const L = k => bondLevel(k);
  const st = B.p.st;
  if (L('wuhu')) st.str = (st.str || 0) + [0, 1, 2, 4][L('wuhu')];
  if (L('scg') >= 1) B.firstDraw += 2;
  if (L('scg') >= 2) B.firstEnergy += 1;
  if (L('sanruan')) B.enemies.forEach(e => e.st.vuln = (e.st.vuln || 0) + L('sanruan'));
  if (L('shuijun')) B.turnBlock = [0, 3, 5][L('shuijun')];
  if (L('erlong') >= 1) B.startBlock += 8;
  if (L('erlong') >= 2) st.str = (st.str || 0) + 2;
  if (L('yuncheng')) B.ycBond = true;
  if (hasRelic('menghanyao')) B.enemies.forEach(e => e.st.weak = (e.st.weak || 0) + 2);
  if (hasRelic('sanwan')) st.drunk = (st.drunk || 0) + 3;
  if (hasRelic('jiama')) B.firstDraw += 2;
  if (R.hero === 'wusong') st.drunk = (st.drunk || 0) + 3;
  R.stats.fights++; if (kind === 'elite') R.stats.elites++;
  SEL = null; BUSY = false; go('battle'); startTurn();
}
function startTurn() {
  if (!B || B.over) return;
  B.turn++; const first = B.turn === 1;
  B.p.block = R.hero === 'luzhishen' ? Math.floor(B.p.block / 2) : 0;
  if (first && B.startBlock) B.p.block += B.startBlock;
  B.played = []; B.atkCount = 0; B.cardsThisTurn = 0; B.sjUsed = false; B.luDisc = 0; B.thorns = 0; B.ycUsed = false;
  if (B.p.st.bleed) { loseHp(B.p.st.bleed); B.p.st.bleed--; if (R.hp <= 0) { render(); return lose(); } }
  B.energy = 3 + B.next.e + (hasRelic('tianshu') && B.turn % 3 === 0 ? 1 : 0) + (first ? B.firstEnergy : 0);
  const n = 5 + (R.hero === 'wuyong' ? 1 : 0) + B.next.d + (first ? B.firstDraw : 0);
  B.next = { e: 0, d: 0 };
  if (B.turnBlock) block(null, B.turnBlock, true);
  drawCards(n); SEL = null; render();
  if (first) { const bl = Object.keys(BONDS).filter(k => bondLevel(k)); if (bl.length) toast('羁绊生效：' + bl.map(k => BONDS[k].name).join('、')); }
}
async function playCard(c, t) {
  if (BUSY || !B || B.over) return;
  const d = CARDS[c.id], cost = cardCost(c);
  if (cost > B.energy) { toast('豪气不足'); SFX.err(); return; }
  if (d.tgt && (!t || t.dead)) { const al = alive(); if (al.length === 1) t = al[0]; else { toast('请点选一个敌人'); return; } }
  BUSY = true; SEL = null;
  B.energy -= cost; B.hand.splice(B.hand.indexOf(c), 1);
  const x = { c, up: c.up, t, first: B.cardsThisTurn === 0, sm: 0 };
  if (d.type === '武' && !B.shemaoUsed && hasRelic('shemao')) { x.sm = 5; B.shemaoUsed = true; }
  if (d.seat) B.sjUsed = true;
  B.cardsThisTurn++;
  SFX.card(); render();
  try { await d.play(x); } catch (err) { console.error(err); }
  if (!B) return;
  B.played.push(c.id); if (d.type === '武') B.atkCount++;
  if (B.powers.lijun && BONDS.shuijun.members.includes(c.id)) block(null, 4 * B.powers.lijun, true);
  if (R.hero === 'yanqing' && cost === 0 && alive().length) { const e = pick(alive()); hitEnemy(e, Math.floor(3 * (e.st.vuln ? 1.5 : 1))); }
  c.free = false;
  if (d.type !== '义') (d.exh ? B.exhaust : B.discard).push(c);
  BUSY = false; // 先解锁再渲染，否则「结束回合」按钮会停留在禁用态
  render();
  if (R.hp <= 0) return lose();
  checkWin();
}
async function endTurn() {
  if (BUSY || !B || B.over) return; BUSY = true; SEL = null;
  const keep = [];
  for (const c of B.hand) { c.free = false; if (retains(c)) { if (c.id === 'huarong') c.rb = (c.rb || 0) + 4; keep.push(c); } else B.discard.push(c); }
  B.hand = keep;
  dec(B.p.st, 'vuln'); dec(B.p.st, 'weak');
  if (B.p.st.drunk) B.p.st.drunk = Math.floor(B.p.st.drunk / 2);
  render(); await sleep(250);
  await enemyPhase();
  BUSY = false;
  if (B && !B.over) startTurn();
}
const dec = (st, k) => { if (st[k]) st[k]--; };
async function enemyPhase() {
  for (const e of B.enemies.slice()) {
    if (!B || B.over) return;
    if (e.dead) continue;
    if (e.st.bleed) {
      const v = e.st.bleed; e.hp -= v; e.st.bleed--; fx(e.k, `-${v}`, 'bleed'); shake(e.k);
      if (e.hp <= 0) { e.hp = 0; e.dead = true; e.st = {}; }
      render(); await sleep(260); if (checkWin()) return; if (e.dead) continue;
    }
    e.block = 0; shake(e.k, 'acting'); render(); await sleep(220);
    for (const a of e.intent.a) {
      if (a.t === 'atk') {
        for (let i = 0; i < (a.x || 1); i++) { hitPlayer(e, a.v); render(); await sleep(a.x > 1 ? 180 : 140); if (R.hp <= 0) return lose(); if (e.dead) break; }
      } else if (a.t === 'blk') { e.block += a.v; fx(e.k, `+${a.v}格挡`, 'blk'); }
      else if (a.t === 'str') addSt(e, 'str', a.v);
      else if (a.t === 'allstr') alive().forEach(o => addSt(o, 'str', a.v));
      else if (a.t === 'pweak') addSt(B.p, 'weak', a.v);
      else if (a.t === 'pvuln') addSt(B.p, 'vuln', a.v);
      else if (a.t === 'pbleed') addSt(B.p, 'bleed', a.v);
      else if (a.t === 'summon') { if (alive().length < 3) { const di = B.enemies.findIndex(o => o.dead); const ne = addEnemy(a.v, di >= 0 ? di : undefined); ne.turn = 0; fx(e.k, '调兵！', 'debuff'); } }
    }
    if (checkWin()) return;
    render(); await sleep(320);
  }
  for (const e of alive()) { dec(e.st, 'vuln'); dec(e.st, 'weak'); e.turn++; decide(e); }
  render();
}
function hitPlayer(e, base) {
  let d = base + (e.st.str || 0); if (e.st.weak) d *= .75; if (B.p.st.vuln) d *= 1.5; d = Math.max(0, Math.floor(d));
  if (B.halfFirst && d > 0) { d = Math.floor(d / 2); B.halfFirst = false; fxP('雁翎甲', 'buff'); }
  let r = d; if (B.p.block) { const a = Math.min(B.p.block, r); B.p.block -= a; r -= a; }
  if (r > 0) { R.hp = Math.max(0, R.hp - r); fxP(`-${r}`, 'dmg'); shake('p'); SFX.hurt(); } else { fxP('格挡', 'blk'); SFX.block(); }
  B.lin += 2;
  if (B.thorns > 0 && !e.dead) { hitEnemy(e, B.thorns); }
}
function intentDmg(e, v) { let d = v + (e.st.str || 0); if (e.st.weak) d *= .75; if (B.p.st.vuln) d *= 1.5; return Math.floor(d); }
function checkWin() { if (B && !B.over && !alive().length) { B.over = true; winBattle(); return true; } return false; }
async function winBattle() {
  render(); SFX.win(); await sleep(800);
  let g = B.kind === 'boss' ? 80 : B.kind === 'elite' ? rnd(30, 40) : rnd(12, 18) + R.act * 3;
  g += B.goldBonus; if (hasRelic('shengchengang')) g = Math.round(g * 1.25);
  R.gold += g;
  let healed = 0; if (hasRelic('jinchuang')) healed += heal(4);
  const rw = { gold: g, relic: null, healed, kind: B.kind };
  if (B.kind === 'elite' || B.kind === 'boss') { const r = randomRelic(); if (r) { gainRelic(r); rw.relic = r; } }
  if (B.kind === 'boss') {
    healed += heal(Math.round(R.maxHp * .3)); rw.healed = healed; R.stats.bosses++;
    const k = 'act' + R.act; if (!S.unlocked.includes(k)) { S.unlocked.push(k); rw.unlock = Object.keys(HEROES).find(h => HEROES[h].unlock === k); }
    saveMeta();
  }
  R.packQueue = [B.kind]; for (let i = 0; i < B.extraPack; i++) R.packQueue.push('normal');
  R.afterPack = 'node';
  REWARD = rw; B = null; saveRun(); go('reward');
}
async function lose() {
  if (!B || B.over && B.lost) return; B.over = true; B.lost = true; BUSY = true;
  render(); SFX.lose(); await sleep(900);
  BUSY = false; B = null; const r = R; R = null; saveRun(); REWARD = r; go('gameover');
}
function victory() {
  S.wins++; saveMeta(); const r = R; R = null; saveRun(); REWARD = r; go('victory');
}

/* ---------- 干脆面 ---------- */
function rollPack(kind, n) {
  const pool = TIANGANG.filter(id => id !== R.hero); const res = [];
  for (let i = 0; i < n; i++) {
    const x = Math.random() * 100; let r = x < 10 ? 3 : x < 40 ? 2 : 1;
    if (i === 0 && kind === 'elite' && r < 2) r = 2;
    if (i === 0 && kind === 'boss') r = 3;
    let cand = pool.filter(id => CARDS[id].r === r && !res.includes(id));
    if (!cand.length) cand = pool.filter(id => !res.includes(id));
    res.push(pick(cand));
  }
  return shuffle(res);
}
function openPack(kind) {
  const n = R.hero === 'songjiang' ? 4 : 3;
  P = { kind, cards: rollPack(kind, n), flipped: [], torn: false, sel: -1, bonus: Math.random() < .03, rerolls: hasRelic('bian') ? 1 : 0, newIds: [] };
  R.stats.packs++; go('pack');
}
async function takeCard(id) {
  const have = R.deck.filter(c => c.id === id);
  if (have.length) {
    const canUp = have.some(c => !c.up);
    const v = await modal(`<div class="mt calli">又是${CARDS[id].name}！</div><p>重复卡可以再加一张，或者用来淬炼已有的这张。</p>`,
      [{ l: '再加一张', v: 'add' }, { l: '淬炼原卡', v: 'up', cls: 'red', dis: !canUp }]);
    if (v === 'up') { have.find(c => !c.up).up = true; toast(`「${CARDS[id].sk}」淬炼完成`); return; }
  }
  R.deck.push({ u: UID++, id }); toast(`「${CARDS[id].name}」加入卡组`);
}
function afterPack() {
  if (P && P.bonus) { P = null; toast('再来一包！'); openPack('normal'); return; }
  P = null;
  if (R.packQueue.length) { openPack(R.packQueue.shift()); return; }
  if (R.afterPack === 'shop') { saveRun(); go('shop'); return; }
  finishNode();
}

/* ---------- 集市 ---------- */
function genShop() {
  const pool = TIANGANG.filter(id => id !== R.hero); const used = [];
  const pc = r => { const c = pool.filter(id => CARDS[id].r === r && !used.includes(id)); const id = pick(c); used.push(id); return id; };
  const price = r => r === 3 ? rnd(140, 160) : r === 2 ? rnd(68, 82) : rnd(44, 56);
  const rel = shuffle(Object.keys(RELICS).filter(r => !R.relics.includes(r))).slice(0, 2);
  R.shop = { cards: [1, 1, 2, 2, 3].map(r => { const id = pc(r); return { id, price: price(r), sold: false }; }),
    relics: rel.map(id => ({ id, price: rnd(140, 180), sold: false })), removed: false, pack: { price: 60, sold: false } };
}
function pickFromDeck(title, filter, mode) {
  return new Promise(res => {
    const list = R.deck.filter(filter);
    const ov = $('#ov');
    ov.innerHTML = `<div class="ovbox"><div class="ovh"><b class="calli">${title}</b><button class="btn sm" data-x="1">取消</button></div><div class="grid">${list.map((c, i) => `<div data-pi="${i}">${cardHTML(c)}</div>`).join('')}</div></div>`;
    ov.classList.add('on');
    ov.onclick = async e => {
      if (e.target.closest('[data-x]')) { ov.classList.remove('on'); ov.innerHTML = ''; return res(null); }
      const el = e.target.closest('[data-pi]'); if (!el) return;
      const c = list[+el.dataset.pi]; SFX.tap();
      const html = mode === 'upgrade'
        ? `<div class="mt calli">淬炼</div><div class="zoom">${cardHTML(c)}<div class="arrow">→</div>${cardHTML({ id: c.id, up: true })}</div>`
        : `<div class="mt calli">${title}</div><div class="zoom">${cardHTML(c)}</div>`;
      const ok = await modal(html, [{ l: '再想想', v: 0 }, { l: '确定', v: 1, cls: 'red' }], { cls: 'wide' });
      if (ok) { ov.classList.remove('on'); ov.innerHTML = ''; res(c); }
    };
  });
}
function showDeck(list, title) {
  const ov = $('#ov');
  const sorted = list.slice().sort((a, b) => (CARDS[a.id].seat || 99) - (CARDS[b.id].seat || 99));
  ov.innerHTML = `<div class="ovbox"><div class="ovh"><b class="calli">${title}</b><span>${list.length}张</span><button class="btn sm" data-x="1">关闭</button></div>
  ${R && title.includes('卡组') ? `<div class="bonds">${bondsHTML(false)}</div>` : ''}
  <div class="grid">${sorted.map((c, i) => `<div data-zi="${i}">${cardHTML(c, B ? { cost: cardCost(c) } : {})}</div>`).join('') || '<p class="empty">空空如也</p>'}</div></div>`;
  ov.classList.add('on');
  ov.onclick = e => {
    if (e.target.closest('[data-x]')) { ov.classList.remove('on'); ov.innerHTML = ''; return; }
    const b = e.target.closest('[data-a="bond"]'); if (b) return showBond(b.dataset.id);
    const el = e.target.closest('[data-zi]'); if (el) zoomCard(sorted[+el.dataset.zi]);
  };
}
function showBond(k) {
  const b = BONDS[k]; const red = hasRelic('xinghuangqi') ? 1 : 0; const ids = new Set((R ? R.deck : []).map(c => c.id)); if (R) ids.add(R.hero);
  info(b.name, `<p class="bm">${b.members.map(m => `<span class="${ids.has(m) ? 'on' : ''}">${CARDS[m].name}</span>`).join('')}</p>${b.tiers.map(t => `<p><b>${Math.max(1, t[0] - red)}人</b>：${t[1]}</p>`).join('')}<p class="hint">卡组中拥有不同成员（主角也算）达到人数，战斗开始时生效。</p>`);
}

/* ---------- 渲染 ---------- */
function go(s) { SCREEN = s; window.scrollTo(0, 0); render(); }
function render() {
  const app = $('#app'); const f = SCREENS[SCREEN]; if (!f) return;
  app.className = 'scr-' + SCREEN; app.innerHTML = f();
  if (SCREEN === 'battle') layoutHand();
  if (SCREEN === 'pack') mountPack();
  if (SCREEN === 'map') { const a = $('.node.avail'); if (a) a.scrollIntoView({ block: 'center' }); }
  flushFx();
}
function topbar() {
  return `<div class="topbar"><div class="tb-hero calli">${CARDS[R.hero].name}</div>
  <div class="tb-hp"><i class="ic heart"></i>${R.hp}/${R.maxHp}</div>
  <div class="tb-gold"><i class="ic coin"></i>${R.gold}</div>
  <div class="tb-act">${ACTS[R.act].name} ${Math.max(0, R.pos.r + 1)}/8</div>
  <button class="tb-btn" data-a="deck">卡组 ${R.deck.length}</button><button class="tb-btn" data-a="menu">☰</button></div>
  ${R.relics.length ? `<div class="relicbar">${R.relics.map(r => `<span class="relic calli" data-a="relic" data-id="${r}">${RELICS[r].ch}</span>`).join('')}</div>` : ''}`;
}
function bagHTML(cls = '') {
  return `<div class="bag ${cls}"><div class="bag-top"><div class="zig"></div></div><div class="bag-body">
  <div class="bag-badge">108将<br>集卡</div><div class="bag-title calli">梁山<br>干脆面</div>
  <div class="bag-seal"><span class="calli">水浒</span></div><div class="bag-sub">香辣味 · 内附好汉卡一张</div>
  <div class="bag-stars">★ ★ ★</div></div></div>`;
}
const NODE_CH = { fight: '战', elite: '恶', event: '奇', shop: '市', chest: '宝', rest: '酒' };
const NODE_NAME = { fight: '战斗', elite: '恶霸', event: '江湖奇遇', shop: '集市', chest: '宝箱', rest: '酒肆', boss: '首领' };

const SCREENS = {
  title() {
    const run = loadRun(); const col = TIANGANG.filter(id => S.col[id]).length;
    return `<div class="title-wrap"><div class="t-sub">梁山干脆面 · 一百单八将</div><h1 class="logo calli">水浒卡</h1>
    <div class="t-bag">${bagHTML('float')}</div>
    <div class="t-btns">
      ${run ? `<button class="btn big red" data-a="continue">继续闯荡<small>${CARDS[run.hero].name} · ${ACTS[run.act].name}</small></button>` : ''}
      <button class="btn big ${run ? '' : 'red'}" data-a="newrun">新的旅程</button>
      <div class="row"><button class="btn" data-a="collection">卡册 ${col}/108</button><button class="btn" data-a="help">玩法</button></div>
    </div><div class="t-foot">已闯荡 ${S.runs} 次 · 上梁山 ${S.wins} 次<br><span>一期：三十六天罡 · 七十二地煞即将登场</span></div></div>`;
  },
  heroes() {
    const ids = Object.keys(HEROES); if (!SEL || !heroUnlocked(SEL)) SEL = 'songjiang';
    const h = HEROES[SEL];
    return `<div class="hdr"><button class="btn sm" data-a="title">返回</button><b class="calli">选择好汉</b><span></span></div>
    <div class="hero-grid">${ids.map(id => `<div class="hero-pick ${SEL === id ? 'on' : ''} ${heroUnlocked(id) ? '' : 'locked'}" data-a="pickhero" data-id="${id}">
      ${cardHTML({ id }, { mini: 1 })}${heroUnlocked(id) ? '' : `<div class="lock"><b>锁</b><small>${HEROES[id].uhint}</small></div>`}</div>`).join('')}</div>
    <div class="hero-info"><div class="hi-name"><b class="calli">${CARDS[SEL].nick} · ${CARDS[SEL].name}</b><span><i class="ic heart"></i>${h.hp}</span></div>
      <p><b class="kw">${h.passive}</b>${kwify(h.pdesc)}</p><p class="hint">专属初始卡：「${CARDS[SEL].sk}」（拳打×5、招架×4）</p>
      <button class="btn big red" data-a="start">就是他了，出发！</button></div>`;
  },
  act() {
    const A = ACTS[R.act];
    return `<div class="act-wrap" data-a="actgo"><div class="act-no calli">${A.name}</div><div class="act-title calli">${A.title}</div><div class="act-bg">${A.bg}</div><div class="hint blink">点击继续</div></div>`;
  },
  map() {
    const av = availNodes().map(a => a.join(','));
    const done = new Set(R.path.map(p => p.join(',')));
    const X = [18, 50, 82], Y = r => 94 - r * 12.4;
    let lines = '';
    R.map.forEach((row, r) => row.forEach((n, c) => { if (!n || !n.to) return; n.to.forEach(tc => {
      const on = done.has(`${r},${c}`) && done.has(`${r + 1},${tc}`);
      lines += `<line x1="${X[c]}%" y1="${Y(r)}%" x2="${X[tc]}%" y2="${Y(r + 1)}%" class="${on ? 'on' : ''}"/>`;
    }); }));
    const nodes = R.map.map((row, r) => row.map((n, c) => {
      if (!n) return ''; const key = `${r},${c}`; const boss = n.t === 'boss';
      const ch = boss ? ENEMIES[ACTS[R.act].boss[0]].ch : NODE_CH[n.t];
      const cur = R.pos.r === r && R.pos.c === c;
      return `<div class="node n-${n.t} ${av.includes(key) ? 'avail' : ''} ${done.has(key) ? 'done' : ''} ${cur ? 'cur' : ''}" style="left:${X[c]}%;top:${Y(r)}%" ${av.includes(key) ? `data-a="node" data-r="${r}" data-c="${c}"` : `data-a="nodeinfo" data-t="${n.t}"`}><span class="calli">${ch}</span>${boss ? `<small>${ENEMIES[ACTS[R.act].boss[0]].name}</small>` : ''}</div>`;
    }).join('')).join('');
    return `${topbar()}<div class="map-head"><b class="calli">${ACTS[R.act].name} · ${ACTS[R.act].title}</b><span>${ACTS[R.act].bg}</span></div>
    <div class="map"><svg class="map-lines">${lines}</svg>${nodes}</div>
    <div class="legend">${Object.keys(NODE_CH).map(k => `<span><i class="calli">${NODE_CH[k]}</i>${NODE_NAME[k]}</span>`).join('')}</div>
    <div class="bonds">${bondsHTML(false) || '<span class="hint">收集同一羁绊的好汉卡，激活羁绊效果</span>'}</div>`;
  },
  battle() {
    const selC = SEL ? B.hand.find(c => c.u === SEL) : null; const selD = selC && CARDS[selC.id];
    const targeting = selC && selD.tgt && alive().length > 1;
    const en = B.enemies.map((e, i) => `<div class="enemy ${e.boss ? 'boss' : ''} ${e.elite ? 'elite' : ''} ${e.dead ? 'dead' : ''} ${targeting && !e.dead ? 'tgt' : ''}" data-a="enemy" data-i="${i}" data-k="${e.k}">
      <div class="intent">${e.dead ? '' : intentHTML(e)}</div>
      <div class="eav"><span class="calli">${e.ch}</span></div><div class="ename">${e.name}</div>
      ${hpbar(e.hp, e.max, e.block)}<div class="sts">${stHTML(e.st)}</div></div>`).join('');
    const pw = Object.keys(B.powers).map(k => `<span class="st pw" data-a="st" data-k2="pw_${k}">${CARDS[k].sk}${B.powers[k] > 1 ? '×' + B.powers[k] : ''}</span>`).join('');
    const hd = CARDS[R.hero];
    const hand = B.hand.map(c => { const cost = cardCost(c); return cardHTML(c, { mini: 1, cost, cls: `${cost <= B.energy ? 'ok' : 'no'} ${SEL === c.u ? 'sel' : ''}`, attr: `data-a="hcard" data-u="${c.u}"` }); }).join('');
    return `<div class="bt-top"><span class="calli">${B.kind === 'boss' ? '首领战' : B.kind === 'elite' ? '恶霸' : '战斗'}</span><span>第${B.turn}回合</span>
      <span class="ic-gold"><i class="ic coin"></i>${R.gold}</span>${R.relics.map(r => `<span class="relic sm calli" data-a="relic" data-id="${r}">${RELICS[r].ch}</span>`).join('')}<button class="tb-btn" data-a="menu">☰</button></div>
    <div class="field" data-a="field"><div class="enemies n${B.enemies.length}">${en}</div>
      <div class="player" data-k="p"><div class="pav">${hd.art ? `<div class="art-img a-${hd.art}"></div>` : `<span class="calli">${hd.ch}</span>`}</div>
        <div class="pinfo"><div class="pname calli">${hd.name}</div>${hpbar(R.hp, R.maxHp, B.p.block)}<div class="sts">${stHTML(B.p.st)}${pw}${B.thorns ? `<span class="st buff" data-a="st" data-k2="thorns">反${B.thorns}</span>` : ''}</div></div></div>
      ${selC ? `<div class="preview" data-a="preview">${cardHTML(selC, { cost: cardCost(selC) })}<div class="pv-hint">${targeting ? '点击敌人出牌' : '再点一次打出'}</div></div>` : ''}
    </div>
    <div class="hud"><div class="energy" data-a="energyinfo"><b>${B.energy}</b><small>豪气</small></div>
      <button class="pile" data-a="pile" data-p="draw">抽牌<b>${B.draw.length}</b></button><button class="pile" data-a="pile" data-p="discard">弃牌<b>${B.discard.length}</b></button>
      <button class="btn red endt" data-a="endturn" ${BUSY ? 'disabled' : ''}>结束回合</button></div>
    <div class="hand">${hand}</div>`;
  },
  reward() {
    const r = REWARD;
    return `${topbar()}<div class="center-wrap"><div class="win-title calli">${r.kind === 'boss' ? '大获全胜' : '旗开得胜'}</div>
    <div class="rw-list"><div class="rw"><i class="ic coin"></i>获得 ${r.gold} 铜钱</div>
    ${r.healed ? `<div class="rw"><i class="ic heart"></i>回复 ${r.healed} 生命</div>` : ''}
    ${r.relic ? `<div class="rw relicrw" data-a="relic" data-id="${r.relic}"><span class="relic calli">${RELICS[r.relic].ch}</span>宝物「${RELICS[r.relic].name}」<small>${kwify(RELICS[r.relic].d)}</small></div>` : ''}
    ${r.unlock ? `<div class="rw gold">解锁新主角：${CARDS[r.unlock].name}！</div>` : ''}</div>
    <div class="t-bag sm" data-a="openpack">${bagHTML('float')}</div>
    <button class="btn big red" data-a="openpack">撕开干脆面${R.packQueue.length > 1 ? ` ×${R.packQueue.length}` : ''}</button></div>`;
  },
  pack() {
    const allF = P.flipped.length === P.cards.length && P.cards.every((_, i) => P.flipped[i]);
    const kindName = { normal: '普通包', elite: '恶霸包 · 保底银卡', boss: '首领包 · 保底金闪' }[P.kind] || '';
    if (!P.torn) return `${topbar()}<div class="pack-wrap"><div class="pk-title calli">梁山干脆面</div><div class="pk-sub">${kindName}</div>
      <div class="tear-zone">${bagHTML('tearable')}</div><div class="hint blink">← 手指划过包装顶部撕开 →<br><small>（或直接点一下）</small></div></div>`;
    const sel = P.sel >= 0 ? P.cards[P.sel] : null;
    return `${topbar()}<div class="pack-wrap opened"><div class="pk-title calli">${allF ? '选一张收入卡组' : '点卡翻开'}</div>
      <div class="pk-preview">${sel ? cardHTML({ id: sel }) : `<div class="pk-ph">${allF ? '点选下方卡牌查看' : ''}</div>`}</div>
      <div class="pk-row n${P.cards.length}">${P.cards.map((id, i) => `<div class="pk-slot ${P.flipped[i] ? 'flipped' : ''} ${P.sel === i ? 'on' : ''} ${P.flipped[i] && CARDS[id].r === 3 ? 'gold' : ''}" data-a="pkcard" data-i="${i}" style="--d:${i * 90}ms">
        <div class="flipper"><div class="fr">${cardHTML({ id }, { mini: 1 })}${P.newIds.includes(id) ? '<i class="new">新!</i>' : ''}</div><div class="bk">${cardBack()}</div></div></div>`).join('')}</div>
      ${allF && P.bonus ? `<div class="bonus calli">再来一包！</div>` : ''}
      <div class="pk-btns">${allF ? `<button class="btn big red" data-a="pktake" ${sel ? '' : 'disabled'}>收入卡组</button>
        <div class="row"><button class="btn" data-a="pkeat">吃面（+5生命）</button>${P.rerolls ? `<button class="btn" data-a="pkreroll">刷新（匾额）</button>` : ''}</div>`
        : `<button class="btn big" data-a="pkflipall">全部翻开</button>`}</div></div>`;
  },
  rest() {
    const pct = R.hero === 'wusong' ? 40 : 30; const hv = Math.round(R.maxHp * pct / 100);
    return `${topbar()}<div class="center-wrap"><div class="place-ch calli">酒</div><div class="win-title calli">酒肆</div><p class="flavor">店小二吆喝着：「好汉，里面请！上好的牛肉，透瓶香的好酒！」</p>
    <div class="opts"><button class="btn big red" data-a="restheal">痛饮一番<small>回复 ${hv} 生命（${pct}%）</small></button>
    <button class="btn big" data-a="restup" ${R.deck.some(c => !c.up) ? '' : 'disabled'}>闭门淬炼<small>升级一张牌</small></button></div></div>`;
  },
  shop() {
    const sh = R.shop; const rp = 75 + 25 * R.removes;
    return `${topbar()}<div class="shop"><div class="shop-head"><span class="place-ch sm calli">市</span><div><b class="calli">集市</b><p class="flavor">「走过路过不要错过，好汉卡、宝物，童叟无欺！」</p></div></div>
    <div class="shop-cards">${sh.cards.map((s, i) => `<div class="ware ${s.sold ? 'sold' : ''}" data-a="buycard" data-i="${i}">${cardHTML({ id: s.id }, { mini: 1 })}<div class="price ${R.gold < s.price ? 'poor' : ''}"><i class="ic coin"></i>${s.price}</div></div>`).join('')}</div>
    <div class="shop-row">${sh.relics.map((s, i) => `<div class="ware relicw ${s.sold ? 'sold' : ''}" data-a="buyrelic" data-i="${i}"><span class="relic calli">${RELICS[s.id].ch}</span><div><b>${RELICS[s.id].name}</b><small>${kwify(RELICS[s.id].d)}</small></div><div class="price ${R.gold < s.price ? 'poor' : ''}"><i class="ic coin"></i>${s.price}</div></div>`).join('')}</div>
    <div class="shop-row">
      <div class="ware svc ${sh.pack.sold ? 'sold' : ''}" data-a="buypack"><div class="mini-bag calli">干脆面</div><div><b>一包干脆面</b><small>3选1</small></div><div class="price ${R.gold < sh.pack.price ? 'poor' : ''}"><i class="ic coin"></i>${sh.pack.price}</div></div>
      <div class="ware svc ${sh.removed || hasRelic('zhaoan') ? 'sold' : ''}" data-a="remove"><div class="mini-bag del calli">删</div><div><b>删除一张牌</b><small>${hasRelic('zhaoan') ? '招安诏书：不可删卡' : '精简卡组'}</small></div><div class="price ${R.gold < rp ? 'poor' : ''}"><i class="ic coin"></i>${rp}</div></div>
    </div><button class="btn big" data-a="leave">离开集市</button></div>`;
  },
  event() {
    const ev = EVENTS.find(e => e.id === R.ev);
    if (R.evResult !== undefined && R.evResult !== null) return `${topbar()}<div class="center-wrap"><div class="place-ch calli">${ev.ch}</div><div class="win-title calli">${ev.title}</div>
      <p class="flavor">${(R.evResult.msg || '').replace(/\n/g, '<br>')}</p><button class="btn big red" data-a="evdone">${R.evResult.pack ? '撕开干脆面' : '继续赶路'}</button></div>`;
    return `${topbar()}<div class="center-wrap"><div class="place-ch calli">${ev.ch}</div><div class="win-title calli">${ev.title}</div><p class="flavor">${ev.text}</p>
    <div class="opts">${ev.opts.map((o, i) => `<button class="btn big ${i === 0 ? 'red' : ''}" data-a="evopt" data-i="${i}" ${o.c && !o.c() ? 'disabled' : ''}>${o.l}</button>`).join('')}</div></div>`;
  },
  chest() {
    return `${topbar()}<div class="center-wrap"><div class="chest" data-a="openchest"><div class="lid"></div><div class="box"><span class="calli">宝</span></div></div><div class="win-title calli">宝箱</div><p class="flavor">路边草丛里藏着一只描金木箱。</p><button class="btn big red" data-a="openchest">打开</button></div>`;
  },
  gameover() {
    const r = REWARD; const mins = Math.round((Date.now() - r.stats.t0) / 60000);
    return `<div class="center-wrap end"><div class="place-ch calli dark">殁</div><div class="win-title calli">英雄末路</div>
    <p class="flavor">${CARDS[r.hero].name}倒在了${ACTS[r.act].name}「${ACTS[r.act].title}」的路上……<br>好汉卡已收入卡册，下次再来！</p>
    <div class="stats"><span>战斗 ${r.stats.fights}</span><span>恶霸 ${r.stats.elites}</span><span>开包 ${r.stats.packs}</span><span>用时 ${mins} 分</span></div>
    <button class="btn big red" data-a="newrun">再闯江湖</button><button class="btn" data-a="title">回到标题</button></div>`;
  },
  victory() {
    const r = REWARD; const heroes = [...new Set([r.hero, ...r.deck.map(c => c.id)])].filter(id => CARDS[id].seat).sort((a, b) => CARDS[a].seat - CARDS[b].seat);
    const mins = Math.round((Date.now() - r.stats.t0) / 60000);
    return `<div class="center-wrap end win"><div class="win-title big calli">替天行道</div><div class="sub calli">梁山泊 · 忠义堂排座次</div>
    <div class="ranklist">${heroes.map(id => `<div class="rk ${id === r.hero ? 'me' : ''}"><span>${CARDS[id].star}</span><b class="calli">${CARDS[id].nick} ${CARDS[id].name}</b></div>`).join('')}</div>
    <div class="stats"><span>战斗 ${r.stats.fights}</span><span>开包 ${r.stats.packs}</span><span>剩余生命 ${r.hp}</span><span>用时 ${mins} 分</span></div>
    <button class="btn big red" data-a="newrun">再上梁山</button><button class="btn" data-a="title">回到标题</button></div>`;
  },
  collection() {
    const col = TIANGANG.filter(id => S.col[id]).length;
    const slots = [];
    for (let s = 1; s <= 108; s++) {
      const id = TIANGANG.find(i => CARDS[i].seat === s);
      if (id && S.col[id]) slots.push(`<div class="cslot have" data-a="colcard" data-id="${id}">${cardHTML({ id }, { mini: 1 })}${S.col[id] > 1 ? `<i class="cnt">×${S.col[id]}</i>` : ''}</div>`);
      else if (id) slots.push(`<div class="cslot emp"><b>${s}</b><span class="calli">天罡</span><small>${CARDS[id].star}</small></div>`);
      else slots.push(`<div class="cslot dis"><b>${s}</b><span class="calli">地煞</span><small>二期</small></div>`);
    }
    return `<div class="hdr"><button class="btn sm" data-a="title">返回</button><b class="calli">好汉卡册</b><span>${col}/108</span></div>
    <div class="col-prog"><div style="width:${col / 108 * 100}%"></div></div><div class="col-grid">${slots.join('')}</div>`;
  },
};
function hpbar(hp, max, blk) {
  return `<div class="hp"><div class="hpf" style="width:${Math.max(0, hp / max * 100)}%"></div><span>${hp}/${max}</span>${blk ? `<i class="blkb">${blk}</i>` : ''}</div>`;
}
function stHTML(st) {
  return Object.keys(ST_SHORT).filter(k => st[k]).map(k => `<span class="st ${k === 'str' || k === 'drunk' ? 'buff' : 'debuff'}" data-a="st" data-k2="${k}">${ST_SHORT[k]}${st[k]}</span>`).join('');
}
function intentHTML(e) {
  const m = e.intent; const parts = []; const seen = new Set();
  for (const a of m.a) {
    if (a.t === 'atk') parts.push(`<span class="it atk">攻${intentDmg(e, a.v)}${a.x > 1 ? '×' + a.x : ''}</span>`);
    else { const k = a.t === 'blk' ? '守' : (a.t === 'str' || a.t === 'allstr') ? '强' : a.t === 'summon' ? '召' : '扰'; if (!seen.has(k)) { seen.add(k); parts.push(`<span class="it ${{ '守': 'blk', '强': 'buf', '召': 'sum', '扰': 'deb' }[k]}">${k}</span>`); } }
  }
  return parts.join('');
}
function intentText(e) {
  return e.intent.a.map(a => ({
    atk: `造成${intentDmg(e, a.v)}点伤害${a.x > 1 ? '×' + a.x : ''}`, blk: `获得${a.v}点格挡`, str: `武力+${a.v}`, allstr: `全体武力+${a.v}`,
    pweak: `使你虚弱${a.v}层`, pvuln: `使你破甲${a.v}层`, pbleed: `使你流血${a.v}层`, summon: '召唤官军'
  })[a.t]).join('，');
}
function layoutHand() {
  const h = $('.hand'); if (!h) return; const cs = [...h.children]; const n = cs.length;
  const M = 12, PAD = 12; // 左右 / 底部安全边距
  cs.forEach(c => c.style.width = ''); const base = n ? cs[0].offsetWidth : h.clientWidth * .23; // CSS 给出的基准卡宽
  h.style.height = (base * 1.4 + PAD + 10) + 'px'; // 固定高度，出牌时战场不跳动
  if (!n) return;
  const W = h.clientWidth, avail = W - 2 * M, mid = (n - 1) / 2;
  const rs = n > 1 ? Math.min(2.5, 6 / (n - 1)) : 0;          // 每张旋转角，张数越多扇形越收拢
  const th = rs * mid * Math.PI / 180;
  const oh = 1.68 * Math.sin(th) + .5 * (1 - Math.cos(th));   // 外侧卡旋转后单侧外扩（相对卡宽）
  // 优先不重叠（保证费用与竖排标签可见），放不下再缩卡，最小 58px 后改为重叠
  let w = Math.min(base, avail / (1 + .97 * (n - 1) + 2 * oh)); w = Math.max(w, Math.min(base, 58));
  const step = n > 1 ? Math.min(w * 1.04, (avail - w - 2 * oh * w) / (n - 1)) : 0;
  const total = w + step * (n - 1), x0 = M + (avail - total) / 2;
  const dyK = n > 1 ? 1.2 : 0, maxDy = dyK * mid * mid;
  cs.forEach((c, i) => { const o = i - mid; c.style.width = w + 'px'; c.style.left = (x0 + step * i) + 'px'; c.style.bottom = (PAD + maxDy) + 'px'; c.style.setProperty('--rot', (o * rs) + 'deg'); c.style.setProperty('--dy', (o * o * dyK) + 'px'); c.style.zIndex = i + 1; });
}

/* ---------- 干脆面撕包交互 ---------- */
function mountPack() {
  const bag = $('.bag.tearable'); if (!bag) return;
  let sx = null, sy = null, moved = 0;
  const tear = () => {
    if (P.torn) return; SFX.tear(); bag.classList.add('torn');
    setTimeout(() => { P.torn = true; render(); P.cards.forEach((_, i) => setTimeout(() => SFX.flip(), 300 + i * 90)); }, 650);
  };
  bag.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; moved = 0; bag.setPointerCapture(e.pointerId); });
  bag.addEventListener('pointermove', e => {
    if (sx === null) return; moved = Math.abs(e.clientX - sx);
    const pr = Math.min(1, moved / (bag.clientWidth * .55)); bag.style.setProperty('--tp', pr);
    if (pr >= 1) { sx = null; tear(); }
  });
  bag.addEventListener('pointerup', () => { if (sx !== null) { sx = null; tear(); } });
}
function flipPackCard(i) {
  if (P.flipped[i]) return; P.flipped[i] = true; const id = P.cards[i];
  if (!S.col[id]) P.newIds.push(id); S.col[id] = (S.col[id] || 0) + 1; saveMeta();
  if (CARDS[id].r === 3) SFX.shine(); else SFX.flip();
  if (P.flipped.filter(Boolean).length === P.cards.length && P.bonus) setTimeout(() => SFX.gold(), 300);
}

/* ---------- 交互 ---------- */
const ACT = {
  newrun: () => { if (loadRun() && SCREEN === 'title') { modal('<div class="mt calli">新的旅程</div><p>开始新的旅程会放弃当前进度，确定吗？</p>', [{ l: '取消', v: 0 }, { l: '确定', v: 1, cls: 'red' }]).then(v => { if (v) { R = null; saveRun(); SEL = null; go('heroes'); } }); return; } SEL = null; go('heroes'); },
  continue: () => { R = loadRun(); if (!R) return; UID = Math.max(UID, ...R.deck.map(c => c.u + 1)); if (!R.nodeDone && R.pos.r >= 0) { R.evResult = null; enterNode(R.pos.r, R.pos.c, true); } else go('map'); },
  title: () => { B = null; SEL = null; go('title'); },
  help: () => info('玩法说明', `<p>选一位好汉为主角，从地图底部一路闯到章节首领，三章通关即可<b>上梁山</b>。</p>
    <p>每回合获得<b>3点豪气</b>、抽5张牌。点一下卡牌查看，再点一次（或点敌人）打出。敌人头顶会显示下一步意图：<span class="it atk">攻</span>攻击，<span class="it blk">守</span>格挡，<span class="it buf">强</span>增益，<span class="it deb">扰</span>减益。</p>
    <p>每场战斗胜利后<b>撕开一包干脆面</b>，三选一收入卡组。不想要可以「吃面」回血。开出的卡会点亮<b>卡册</b>。</p>
    <p>收集同一<b>羁绊</b>的好汉（如五虎上将、浔阳水军），战斗开始时会获得额外效果。</p>`),
  collection: () => go('collection'),
  colcard: el => zoomCard({ id: el.dataset.id }),
  pickhero: el => { const id = el.dataset.id; if (!heroUnlocked(id)) { toast(HEROES[id].uhint); return; } SEL = id; SFX.tap(); render(); },
  start: () => { const h = SEL; SEL = null; newRun(h); },
  actgo: () => go('map'),
  node: el => { SFX.tap(); enterNode(+el.dataset.r, +el.dataset.c); },
  nodeinfo: el => toast(NODE_NAME[el.dataset.t] || ''),
  deck: () => showDeck(R.deck, '我的卡组'),
  relic: el => { const r = RELICS[el.dataset.id]; info(r.name, kwify(r.d)); },
  bond: el => showBond(el.dataset.id),
  menu: async () => {
    const v = await modal('<div class="mt calli">菜单</div>', [{ l: S.mute ? '开启音效' : '关闭音效', v: 'mute' }, { l: '玩法说明', v: 'help' }, { l: '回到标题（保留进度）', v: 'title' }, { l: '放弃本局', v: 'abandon', cls: 'red' }, { l: '继续游戏', v: null }], { dismiss: 1 });
    if (v === 'mute') { S.mute = !S.mute; saveMeta(); toast(S.mute ? '已静音' : '音效已开启'); }
    else if (v === 'help') ACT.help();
    else if (v === 'title') { B = null; SEL = null; BUSY = false; go('title'); }
    else if (v === 'abandon') { const ok = await modal('<p>确定放弃本局吗？进度将丢失（卡册保留）。</p>', [{ l: '取消', v: 0 }, { l: '放弃', v: 1, cls: 'red' }]); if (ok) { B = null; R = null; BUSY = false; saveRun(); go('title'); } }
  },
  /* 战斗 */
  hcard: el => {
    if (BUSY) return; const u = +el.dataset.u; const c = B.hand.find(x => x.u === u); if (!c) return;
    if (SEL === u) return tryPlaySel(null);
    SEL = u; SFX.tap(); render();
  },
  preview: () => tryPlaySel(null),
  enemy: el => {
    const e = B.enemies[+el.dataset.i]; if (!e || e.dead) return;
    if (SEL && !BUSY) return tryPlaySel(e);
    info(e.name, `<p>意图：<b>${e.intent.n}</b> —— ${intentText(e)}</p>${e.tags.length ? `<p>特性：${e.tags.join('、')}</p>` : ''}${Object.keys(e.st).filter(k => e.st[k]).map(k => `<p><b class="kw">${ST_NAME[k]} ${e.st[k]}</b>${KW[ST_NAME[k]]}</p>`).join('')}`);
  },
  field: (el, ev) => { if (ev.target.closest('.player') && !SEL) return; if (SEL) { SEL = null; render(); } },
  endturn: () => { SFX.tap(); endTurn(); },
  pile: el => { const p = el.dataset.p; showDeck(p === 'draw' ? shuffle(B.draw.slice()) : B.discard, p === 'draw' ? '抽牌堆' : '弃牌堆'); },
  energyinfo: () => info('豪气', '每回合开始恢复为3点。打出卡牌需要消耗对应的豪气（左上角铜钱上的数字）。'),
  st: el => {
    const k = el.dataset.k2;
    if (k.startsWith('pw_')) { const id = k.slice(3); return info(CARDS[id].sk, kwify(CARDS[id].desc(false))); }
    if (k === 'thorns') return info('反击', `本回合每次被攻击，对攻击者造成${B.thorns}点伤害`);
    info(ST_NAME[k], KW[ST_NAME[k]]);
  },
  /* 奖励与开包 */
  openpack: () => { if (R.packQueue.length) openPack(R.packQueue.shift()); },
  pkcard: el => {
    const i = +el.dataset.i;
    if (!P.flipped[i]) { flipPackCard(i); render(); return; }
    if (P.flipped.filter(Boolean).length < P.cards.length) { P.sel = i; render(); return; }
    P.sel = P.sel === i ? -1 : i; SFX.tap(); render();
  },
  pkflipall: () => { P.cards.forEach((_, i) => setTimeout(() => { flipPackCard(i); render(); }, i * 160)); },
  pktake: async () => { if (P.sel < 0) return; await takeCard(P.cards[P.sel]); saveRun(); afterPack(); },
  pkeat: () => { const v = heal(5); toast(`咔嚓咔嚓……香！回复${v}生命`); saveRun(); afterPack(); },
  pkreroll: () => { P.rerolls--; P.cards = rollPack(P.kind, P.cards.length); P.flipped = []; P.sel = -1; SFX.tear(); render(); },
  /* 酒肆 */
  restheal: () => { const v = heal(Math.round(R.maxHp * (R.hero === 'wusong' ? .4 : .3))); toast(`痛饮三碗，回复${v}生命`); SFX.gold(); finishNode(); },
  restup: async () => { const c = await pickFromDeck('选择要淬炼的牌', c => !c.up, 'upgrade'); if (!c) return; c.up = true; SFX.shine(); toast(`「${CARDS[c.id].sk}」淬炼完成`); finishNode(); },
  /* 集市 */
  buycard: async el => {
    const s = R.shop.cards[+el.dataset.i]; if (s.sold) return;
    const ok = await modal(`<div class="zoom">${cardHTML({ id: s.id })}</div>`, [{ l: '算了', v: 0 }, { l: `买下（${s.price}铜钱）`, v: 1, cls: 'red', dis: R.gold < s.price }], { cls: 'wide', dismiss: 1 });
    if (!ok) return; R.gold -= s.price; s.sold = true; R.deck.push({ u: UID++, id: s.id }); S.col[s.id] = (S.col[s.id] || 0) + 1; saveMeta(); SFX.gold(); saveRun(); render();
  },
  buyrelic: el => { const s = R.shop.relics[+el.dataset.i]; if (s.sold) return; if (R.gold < s.price) { toast('铜钱不够'); SFX.err(); return; } R.gold -= s.price; s.sold = true; gainRelic(s.id); SFX.gold(); toast(`获得「${RELICS[s.id].name}」`); saveRun(); render(); },
  buypack: () => { const s = R.shop.pack; if (s.sold) return; if (R.gold < s.price) { toast('铜钱不够'); SFX.err(); return; } R.gold -= s.price; s.sold = true; R.afterPack = 'shop'; R.packQueue = []; openPack('normal'); },
  remove: async () => {
    const rp = 75 + 25 * R.removes; if (R.shop.removed || hasRelic('zhaoan')) return; if (R.gold < rp) { toast('铜钱不够'); SFX.err(); return; }
    const c = await pickFromDeck('选择要删除的牌', () => true, 'remove'); if (!c) return;
    R.gold -= rp; R.removes++; R.shop.removed = true; R.deck.splice(R.deck.indexOf(c), 1); toast(`「${CARDS[c.id].sk}」已删除`); saveRun(); render();
  },
  leave: () => { R.afterPack = 'node'; finishNode(); },
  /* 奇遇 */
  evopt: async el => {
    if (BUSY) return; BUSY = true;
    const ev = EVENTS.find(e => e.id === R.ev); const o = ev.opts[+el.dataset.i];
    let res = await o.f(); BUSY = false;
    if (typeof res === 'string') res = { msg: res };
    if (res.fight) { R.evResult = null; startBattle(res.fight, 'normal', { extraPack: 1 }); return; }
    R.evResult = res; saveRun(); render();
  },
  evdone: () => { const res = R.evResult; R.evResult = null; if (res && res.pack) { R.packQueue = [res.pack]; R.afterPack = 'node'; openPack(R.packQueue.shift()); } else finishNode(); },
  /* 宝箱 */
  openchest: async () => {
    if (BUSY) return; BUSY = true; const ch = $('.chest'); if (ch) ch.classList.add('open'); SFX.shine(); await sleep(600); BUSY = false;
    const r = randomRelic();
    if (r) { gainRelic(r); await modal(`<div class="mt calli">获得宝物</div><div class="relic-big calli">${RELICS[r].ch}</div><p><b>${RELICS[r].name}</b></p><p>${kwify(RELICS[r].d)}</p>`, [{ l: '收下', cls: 'red' }]); }
    else { R.gold += 80; await modal('<div class="mt calli">一箱铜钱</div><p>获得 80 铜钱</p>', [{ l: '收下', cls: 'red' }]); }
    finishNode();
  },
};
function tryPlaySel(target) {
  const c = B.hand.find(x => x.u === SEL); if (!c) { SEL = null; render(); return; }
  const d = CARDS[c.id];
  if (d.tgt && !target && alive().length > 1) { toast('点击一个敌人作为目标'); return; }
  playCard(c, d.tgt ? target : null);
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el || !$('#app').contains(el)) return;
  const f = ACT[el.dataset.a]; if (f) { ac(); f(el, e); }
});
window.addEventListener('resize', () => { if (SCREEN === 'battle') layoutHand(); });
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });

loadSave(); go('title');
