// Netherbloom: a manual table. Like a physical table (or Screentop.gg), players move every card and token by hand.
// The optional hint panel shows the next step of the rules, and Auto End Turn carries out the end of a turn for the table.
import * as C from "./table-cards.js";
import { BOOK as STORY, GATES, threadOf, lineFor } from "./table-book.js";
import { PROLOGUE } from "./table-prologue.js";
import * as D from "./table-data.js";
import * as net from "./net.js";
import { createVoice } from "./voice.js";
import { RULES_HTML, RULES_HTML_EN, AID_HTML, AID_HTML_EN, SOLO_HTML, SOLO_HTML_EN } from "./rules-v6.js";
import { STEPS, PHASES } from "./table-hints.js";

// ---------------------------------------------------------------- language
let LANG = (() => { try { return localStorage.getItem("nb-lang") || "zh"; } catch { return "zh"; } })();
const tr = (zh, en) => (LANG === "en" && en ? en : zh);
const markLang = () => { if (typeof document !== "undefined") document.documentElement.lang = LANG === "en" ? "en" : "zh-Hant"; };
markLang();
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const icon = (id, cls = "ic") => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
const $ = (sel, el = document) => el.querySelector(sel);

// ---------------------------------------------------------------- the cards
const MEM = Object.fromEntries(C.MEMORIES.map(c => [c.id, c]));
const KEY = Object.fromEntries(C.KEYS.map(c => [c.id, c]));
const ckOf = it => (it?.ck || "").split(":");
const isMem = it => ckOf(it)[0] === "mem", isKey = it => ckOf(it)[0] === "key";
const memOf = it => (isMem(it) ? MEM[ckOf(it)[1]] : isKey(it) ? KEY[ckOf(it)[1]] : null);
const endingOf = (soul, k) => C.ENDINGS.find(e => e.soul === soul && e.k === +k);
const soulTrait = s => tr(`${D.SOULS[s].rz}：${D.SOULS[s].tz}`, `${D.SOULS[s].re}: ${D.SOULS[s].te}`);
const soulName = s => (D.SOULS[s] ? tr(D.SOULS[s].zh, D.SOULS[s].en) : "");
const thName = t => tr(D.THREADS[t].zh, D.THREADS[t].en);
const chName = ch => tr(`第${"一二三"[ch]}章`, `Chapter ${"I II III".split(" ")[ch]}`);
const deckIds = () => C.MEMORIES.map(c => c.id);

// ---------------------------------------------------------------- the paintings
const ART = name => `/assets/art/${name}.webp`;
const SOUL_PAINT = {
  open: ["nameless-road", "nameless-mourners", "nameless-lethe"], child: ["child-road", "child-fields", "child-lethe"],
  garland: ["garland-brook", "garland-wade", "garland-lethe"], king: ["king-field", "king-barge", "king-lake"],
  bride: ["bride-wedding", "bride-stair", "bride-shore"],
};
const TAG_ART = ["card-obsession", "card-acceptance", "card-oblivion"];
const TITLE_ART = { weaver: "card-mantle-weaver", warden: "card-mantle-warden", bringer: "card-mantle-bringer", breaker: "card-mantle-breaker", reaper: "card-oblivion" };
const BANK_ART = { fertile: "card-bank-fertile", stony: "card-bank-stony", spring: "card-bank-memory" };
// the painted band at the top of a face-up card
function bandArt(it) {
  const [type, a] = ckOf(it);
  if (type === "mem") return TAG_ART[MEM[a].th];
  if (type === "key") return SOUL_PAINT[KEY[a].soul][KEY[a].ch];
  if (type === "mist") return D.HARSH.includes(a) ? "card-harsh" : `card-mist-${(it.deck ?? 0) + 1}`;
  if (type === "title") return TITLE_ART[a];
  if (type === "end") return SOUL_PAINT[a][2];
  return null;
}

// ---------------------------------------------------------------- random
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------------------------------------------------------------- layout (world coordinates)
const CW = 110, CH = 152;                 // card size: large enough to read when a board is zoomed in
const TK = 50;                            // token size
const SW = CW + 8, SH = CH + 8;           // a card slot or pile
const PG = SW + 14;                       // pile pitch: the distance from one pile to the next
const TUCK = 34, TH = 138;                // a memory planted under a bank tile: how much shows, and its height there
// The shared table, seen from above. Every player's screen shows the same table (positions are shared online):
//   top:    the Misty Landing: Soul card, ending, key memories and the mist (left), the Book (right)
//   middle: the Loom, Ledger and supply (left), the River (centre), the Play area and the Box (right)
//   right:  the Play area, the Box and the set-up board (where the components wait to be set out at the start)
//   edges:  each player's front, as at a real table (Tabletopia-like): seat 1 at the bottom, then left, top and right.
//           A front shows what that player has in front of them: their hand as card backs, title, wave marker, oar and
//           lasting markers. Each player's hand is in a column at the right of their screen.
// The table takes the shape its seats need (the same for every player in that game).
// The River is a square board: three rows of five spaces that wind down the board with two turns
// (0–4 left to right, 5–9 right to left, 10–14 left to right).
let WORLD, BOUNDS, FITB, FATE, MISTA, BOOK, LOOM, LEDGER, SUPPLY, RIVER, PLAY, BOXA, SETUPA, MATS;
function layoutWorld(players, me = 0) {
  FATE = { x: 40, y: 40, w: 1000, h: 440 }; MISTA = { x: 40, y: 500, w: 1000, h: 280 }; BOOK = { x: 1080, y: 40, w: 1920, h: 740 };
  LOOM = { x: 40, y: 820, w: 1000, h: 400 }; LEDGER = { x: 40, y: 1240, w: 1000, h: 400 }; SUPPLY = { x: 40, y: 1660, w: 1000, h: 480 };
  RIVER = { x: 1080, y: 820, w: 1200, h: 1320, m: 120, y0: 78, colW: 194, rowH: 430, bank: 110, lane: 104 };
  PLAY = { x: 2320, y: 820, w: 680, h: 500 }; BOXA = { x: 2320, y: 1340, w: 680, h: 400 }; SETUPA = { x: 2320, y: 1760, w: 680, h: 380 };
  WORLD = { w: 3040, h: 2500 };
  BOUNDS = { x: 20, y: 20, w: 3000, h: 2140 };   // the table's frame: the boards only
  FITB = { x: 20, y: 20, w: 3000, h: 2470 };     // what "Fit" fills the window with: the boards and my own front below them
  // Fronts are placed on each screen, never saved: mine below the boards, inside the view; the others beyond its
  // edges (left, top, right, in seat order), seen when a player zooms out.
  const HW = 1260, HH = 260, VW = 320, VH = 1180;
  const spot = { bottom: { x: 20 + (3000 - HW) / 2, y: 2210, w: HW, h: HH, v: false }, top: { x: 20 + (3000 - HW) / 2, y: -320, w: HW, h: HH, v: false },
    left: { x: -380, y: 20 + (2140 - VH) / 2, w: VW, h: VH, v: true }, right: { x: 3100, y: 20 + (2140 - VH) / 2, w: VW, h: VH, v: true } };
  const order = { 1: ["bottom"], 2: ["bottom", "top"], 3: ["bottom", "left", "right"], 4: ["bottom", "left", "top", "right"] }[players] || ["bottom"];
  MATS = Array.from({ length: players }, (_, p) => spot[order[(p - me + players) % players]]);
}
layoutWorld(1);
// ------------------------------------------------------------------ stretching the table to fill any window
// Positions are shared by every player, so the table itself has one shape. On each screen the whole table stretches
// to the window's shape: every board grows in proportion and what is on it spreads out with it, while cards, tiles,
// tokens and text keep their size. Each player's front at the edge moves as one piece and keeps its size.
const STR = { kx: 1, ky: 1 };
const MX0 = 20, MY0 = 20, MX1 = 3020, MY1 = 2180, SIDEY = 1090, MIDX = 1520;
const sX = v => MX0 + (v - MX0) * STR.kx, sY = v => MY0 + (v - MY0) * STR.ky;
function C2D(x, y) {
  if (y >= MY1) return { x: x + sX(MIDX) - MIDX, y: y + sY(MY1) - MY1 };   // the front below the boards
  if (y < MY0) return { x: x + sX(MIDX) - MIDX, y };                         // the front above
  if (x < MX0) return { x, y: y + sY(SIDEY) - SIDEY };                        // the fronts at the sides
  if (x > MX1) return { x: x + sX(MX1) - MX1, y: y + sY(SIDEY) - SIDEY };
  return { x: sX(x), y: sY(y) };
}
// back from the screen to the table: whichever piece of the map gives back the same point (else the nearest one)
function D2C(x, y) {
  const c = [{ x: (x - MX0) / STR.kx + MX0, y: (y - MY0) / STR.ky + MY0 },
    { x: x - sX(MIDX) + MIDX, y: y - sY(MY1) + MY1 }, { x: x - sX(MIDX) + MIDX, y },
    { x, y: y - sY(SIDEY) + SIDEY }, { x: x - sX(MX1) + MX1, y: y - sY(SIDEY) + SIDEY }];
  let best = c[0], bd = Infinity;
  for (const q of c) { const d = C2D(q.x, q.y), e = Math.abs(d.x - x) + Math.abs(d.y - y); if (e < bd) { bd = e; best = q; } }
  return best;
}
// spread what is drawn inside a board with it: each thing's centre moves with the stretch, its size stays
function stretchInside(board) {
  for (const el of board.children) {
    if (el.tagName === "svg" || el.tagName === "BUTTON" || el.classList.contains("btitle") || el.classList.contains("prologue")) continue;
    const st = el.style;
    if (getComputedStyle(el).position !== "absolute") continue;
    if (el.dataset.l0 === undefined) {   // placed inline or by the stylesheet: start from where it is now
      el.dataset.l0 = st.right && st.left ? st.left : st.right ? "" : el.offsetLeft + "px"; el.dataset.t0 = el.offsetTop + "px";
      el.dataset.w0 = el.classList.contains("groove") ? st.width : "";
    }
    const ow = el.offsetWidth, oh = el.offsetHeight;
    if (el.dataset.w0) st.width = parseFloat(el.dataset.w0) * STR.kx + "px";
    else if (el.dataset.l0) st.left = (parseFloat(el.dataset.l0) + ow / 2) * STR.kx - ow / 2 + "px";
    if (el.dataset.w0 && el.dataset.l0) st.left = parseFloat(el.dataset.l0) * STR.kx + "px";
    if (el.dataset.t0) st.top = (parseFloat(el.dataset.t0) + oh / 2) * STR.ky - oh / 2 + "px";
  }
}
// place the boards for the current stretch (the fronts keep their size)
function placeBoards() {
  document.querySelectorAll("#tt-boards > .board").forEach(b => {
    if (b.dataset.cx === undefined) Object.assign(b.dataset, { cx: parseFloat(b.style.left), cy: parseFloat(b.style.top), cw: parseFloat(b.style.width), ch: parseFloat(b.style.height) });
    const q = C2D(+b.dataset.cx, +b.dataset.cy), mat = b.classList.contains("mat");
    b.style.left = q.x + "px"; b.style.top = q.y + "px";
    b.style.width = (mat ? +b.dataset.cw : +b.dataset.cw * STR.kx) + "px"; b.style.height = (mat ? +b.dataset.ch : +b.dataset.ch * STR.ky) + "px";
    if (!mat) stretchInside(b);
  });
  const f = $(".felt");
  if (f) f.style.cssText = `left:${BOUNDS.x}px;top:${BOUNDS.y}px;width:${BOUNDS.w * STR.kx}px;height:${BOUNDS.h * STR.ky}px`;
}
const tAt = (x, y, w, h, rot) => { const q = C2D(x, y); return `translate(${q.x - w / 2}px,${q.y - h / 2}px)${rot !== undefined ? ` rotate(${rot}deg)` : ""}`; };
// the slots of a player's front (centres, world coordinates)
function matSlots(p) {
  const m = MATS[p];
  if (!m) return null;
  if (!m.v) {
    const y = m.y + 60 + SH / 2, x0 = m.x + 330, t1 = m.y + 98, t2 = m.y + 192, tx = i => x0 + PG + 40 + i * 84;
    return { fan: { x: m.x + 20, y: m.y + 50, w: 290, h: 190 }, title: { x: x0 + SW / 2, y },
      wave: { x: tx(0), y: t1 }, oar: { x: tx(0), y: t2 }, hold: { x: tx(1), y: t1 }, shield: { x: tx(1), y: t2 }, lasting: [0, 1, 2].map(i => ({ x: x0 + PG + 190 + i * PG + SW / 2, y })) };
  }
  const x0 = m.x + 20;
  return { fan: { x: m.x + 16, y: m.y + 50, w: m.w - 32, h: 170 }, title: { x: x0 + SW / 2, y: m.y + 240 + SH / 2 },
    wave: { x: x0 + PG + 34, y: m.y + 280 }, oar: { x: x0 + PG + 34, y: m.y + 366 }, hold: { x: x0 + PG + 114, y: m.y + 280 }, shield: { x: x0 + PG + 114, y: m.y + 366 },
    lasting: [0, 1, 2, 3].map(i => ({ x: x0 + (i % 2) * PG + SW / 2, y: m.y + 530 + Math.floor(i / 2) * (SH + 30) + SH / 2 })) };
}
// where each item of a player's area lies on their front
function areaPlaces(p) {
  const sl = matSlots(p), out = {};
  if (!sl) return out;
  const items = (S.areas[p] || []).map(id => S.items[id]), rest = [];
  const used = new Set();
  for (const it of items) {
    const k = it.ck?.startsWith("title:") ? "title" : ["wave", "oar", "hold", "shield"].includes(it.tk) ? it.tk : null;
    if (k && !used.has(k)) { used.add(k); out[it.id] = sl[k]; } else rest.push(it);
  }
  rest.forEach((it, i) => {
    const q = sl.lasting[Math.min(i, sl.lasting.length - 1)];
    out[it.id] = { x: q.x + Math.max(0, i - 3) * 14, y: q.y + Math.max(0, i - 3) * 14 };
  });
  return out;
}
const matAt = pt => MATS.findIndex(m => m && pt.x >= m.x && pt.x <= m.x + m.w && pt.y >= m.y && pt.y <= m.y + m.h);
// where a space sits on the square board, and which way the river flows through it
function spaceGeo(sp) {
  const row = Math.floor(sp / 5), i = sp % 5;
  const east = row % 2 === 0;
  const col = east ? i : 4 - i;
  const laneW = RIVER.colW - 40;
  const x = RIVER.x + RIVER.m + col * RIVER.colW;
  const top = RIVER.y + RIVER.y0 + row * RIVER.rowH;
  const laneY = top + RIVER.bank + 8;
  const bx = x + (laneW - RIVER.bank) / 2;
  const north = { x: bx, y: top, up: true }, south = { x: bx, y: laneY + RIVER.lane + 8, up: false };
  // facing downstream: flowing east, the left bank is the north one; flowing west, it is the south one
  return { row, col, east, x, top, laneY, laneW, left: east ? north : south, right: east ? south : north };
}

// ---------------------------------------------------------------- state
let S = null;            // the shared table
let ME = 0;              // my seat
let mode = "local";      // local | host | guest
let link = null;         // net handle
// Watching (an admin): a seat-less view of an online table. Nothing can be moved; the view can be any player's.
// watchHost: this screen hosts the table without playing. It stands in for a seat only while that seat is empty.
let WATCH = false, watchHost = false, liveCode = null, liveTimer = 0;
let voice = null, voiceList = [];   // in-game voice (voice.js) and the host's list of who is in it
const watchToast = () => toast(tr("觀戰中：不能移動任何東西。", "Watching: you cannot move anything."));
let hist = [], fut = [];
const LS = "nb-table-v6a";   // the V6 components and layout: tables saved by older versions do not fit it
const saveLocal = () => { if (mode !== "guest") try { localStorage.setItem(LS, JSON.stringify(S)); } catch { /* full */ } };

// the "_" keeps the counter and the random part apart: without it 5 + a9 and 5a + 9 would be one id for two pieces
const uid = (() => { let n = 0; return p => `${p}${(++n).toString(36)}_${Math.floor(Math.random() * 1296).toString(36)}`; })();

function blankState(opts) {
  return {
    v: 6, rev: 0, soul: opts.soul, level: opts.level, players: opts.players, names: opts.names,
    items: {}, stacks: {}, hands: Array.from({ length: opts.players }, () => []), where: {}, z: 10,
    // each player's own area: title, wave marker, oar and lasting markers
    areas: Array.from({ length: opts.players }, () => []),
    chapter: 0, hint: 0, turn: 0, log: [],
    // counters are slider tracks: one marker pushed along a groove. The forgotten marker follows the forgotten pile.
    tracks: { crack: 0, knot0: 0, knot1: 0, knot2: 0 },
    threads: [null, null, null],   // the Nameless Crossing chooses each chapter's thread; other souls' follow from the Book
    passed: [false, false, false], // the gates the soul has passed
    effect: {},                    // mist cards that last until the next mist step: lights, blind, thunder
    facts: { stuck: 0, stuckMarker: 0, titleLost: false, pulled: false, keyLost: [0, 0, 0] },   // what some endings ask about
  };
}
function addItem(kind, props, place) {
  const id = uid(kind[0]);
  S.items[id] = { id, kind, x: 0, y: 0, z: ++S.z, rot: 0, face: 1, ...props };
  if (place?.stack) { S.stacks[place.stack].items.push(id); S.where[id] = "s:" + place.stack; }
  else if (place?.hand !== undefined) { S.hands[place.hand].push(id); S.where[id] = "h:" + place.hand; }
  else if (place?.area !== undefined) { S.areas[place.area].push(id); S.where[id] = "a:" + place.area; }
  else { const it = S.items[id]; it.x = place?.x ?? 0; it.y = place?.y ?? 0; S.where[id] = "t"; }
  return id;
}
function addStack(id, props) { S.stacks[id] = { id, items: [], faceUp: false, ...props }; return id; }

// ---------------------------------------------------------------- setup: sort the components onto the table
const landX = i => FATE.x + 20 + i * PG;
const KEYY = () => FATE.y + 262;   // the key memories' row on the Misty Landing
function newTable(opts) {
  S = blankState(opts);
  layoutWorld(opts.players, 0);
  buildSnaps();
  const soul = opts.soul;
  // Like opening the box: every component is sorted into its own labelled pile or tray, in order and unshuffled.
  // The players set the game up themselves (the hints walk them through it).
  const mx = i => MISTA.x + 20 + i * PG, sx = i => SETUPA.x + 20 + i * PG, tx = i => SETUPA.x + 20 + i * 112;
  addStack("deck", { x: LEDGER.x + 20, y: LEDGER.y + 56, label: ["記憶牌庫", "Memory deck"], accepts: "card" });
  addStack("discard", { x: LEDGER.x + 20 + PG, y: LEDGER.y + 56, label: ["棄牌堆", "Discard"], accepts: "card", faceUp: true });
  addStack("forgot", { x: LEDGER.x + 20 + 2 * PG, y: LEDGER.y + 56, label: ["遺忘堆", "Forgotten"], accepts: "card", faceUp: true });
  addStack("box", { x: BOXA.x + 20, y: BOXA.y + 96, w: BOXA.w - 40, h: BOXA.h - 116, label: ["盒中（移出遊戲）", "Box (out of game)"], accepts: "any", faceUp: true, big: true });
  for (let r = 0; r < 3; r++) addStack("mist" + r, { x: mx(r), y: MISTA.y + 60, label: [D.DECK_NAMES[r].zh, D.DECK_NAMES[r].en], accepts: "card" });
  addStack("mistdis", { x: mx(5), y: MISTA.y + 60, label: ["迷霧棄牌堆", "Mist discard"], accepts: "card", faceUp: true });
  // key memories and endings have words on both sides, so their piles hide the top card (hide)
  for (let ch = 0; ch < 3; ch++) addStack(`keys${ch}`, { x: landX(ch * 2 + 1), y: KEYY(), label: [`第${"一二三"[ch]}章備用`, `Ch ${ch + 1} reserves`], accepts: "card", hide: ["★ 關鍵記憶", "★ Key memory"] });
  addStack("ending", { x: landX(3), y: FATE.y + 60, label: ["結局卡", "Endings"], accepts: "card", hide: ["結局卡", "Ending"] });
  // the set-up strip
  addStack("harsh", { x: sx(0), y: SETUPA.y + 56, label: ["凶霧", "Harsh Mist"], accepts: "card" });
  addStack("titles", { x: sx(1), y: SETUPA.y + 56, label: ["稱號牌", "Titles"], accepts: "card", faceUp: true });
  D.TILE_POOLS.forEach((_, r) => addStack(`pool${r}`, { x: tx(r), y: SETUPA.y + 262, label: [`第${"一二三"[r]}河段板塊`, `Section ${r + 1} tiles`], accepts: "tile", small: true, pool: r }));
  addStack("special", { x: tx(3), y: SETUPA.y + 262, label: ["特殊板塊", "Special tiles"], accepts: "tile", faceUp: true, small: true });
  // the supply trays
  const binX = i => SUPPLY.x + 20 + (i % 8) * 120, binY = i => SUPPLY.y + 264 + Math.floor(i / 8) * 116;
  const bins = [["root", ["根／花", "Root / Flower"], 24], ["res", ["怨念", "Resentment"], 12], ["bw", ["黑水", "Black water"], 4], ["fogm", ["霧標記", "Fog marker"], 1],
    ["soul", ["亡魂", "Soul"], 1], ["echo", ["迴響", "Echo"], 1], ["oar", ["船槳", "Oar"], 1], ["hold", ["堅守", "Hold Fast"], 1], ["shield", ["護盾", "Shield"], 1],
    ["stuck", ["無法前進", "Cannot move"], 1], ...(D.LEVELS[opts.level].wave ? [["wave", ["破浪", "Wave"], 4]] : [])];
  bins.forEach(([tk, label, n], i) => {
    addStack("bin_" + tk, { x: binX(i), y: binY(i), label, accepts: "tok:" + tk, faceUp: true, bin: true });
    for (let j = 0; j < n; j++) addItem("tok", { tk, face: tk === "root" ? 0 : 1 }, { stack: "bin_" + tk });
  });
  // cards, in order (shuffling is the players' job)
  deckIds().forEach(cid => addItem("card", { ck: "mem:" + cid, face: 0 }, { stack: "deck" }));
  for (let r = 0; r < 3; r++) for (const [k, n] of Object.entries(D.MIST_DECKS[r])) for (let i = 0; i < n; i++) addItem("card", { ck: "mist:" + k, face: 0, deck: r }, { stack: "mist" + r });
  D.HARSH.forEach(k => addItem("card", { ck: "mist:" + k, face: 0 }, { stack: "harsh" }));
  C.KEYS.filter(k => k.soul === soul).forEach(k => addItem("card", { ck: "key:" + k.id, face: 0 }, { stack: `keys${k.ch}` }));
  C.ENDINGS.filter(e => e.soul === soul).forEach(e => addItem("card", { ck: `end:${soul}:${e.k}`, face: 0 }, { stack: "ending" }));
  D.TITLES.forEach(m => addItem("card", { ck: "title:" + m.key, face: 1 }, { stack: "titles" }));
  addItem("card", { ck: "soul:" + soul, face: 1 }, snapPos("soulcard"));
  addItem("card", { ck: "lvl:" + opts.level, face: 1 }, snapPos("levelcard"));
  // tiles: each section's own, and the three special ones
  D.TILE_POOLS.forEach((p, r) => Object.entries(p.pool).forEach(([k, n]) => { for (let i = 0; i < n; i++) addItem("tile", { tk: k, face: 0 }, { stack: `pool${r}` }); }));
  D.SPECIAL_TILES.forEach(t => addItem("tile", { tk: t.tk, face: 1, sp: t.sp }, { stack: "special" }));
  S.log.push({ t: Date.now(), who: -1, m: tr("新的一局：元件都已分類放好，請依提示準備遊戲", "New game: the components are sorted; set the game up with the hints") });
}

// Set-up help that a person would do by hand in a few seconds, kept to exactly what the rulebook says.
// A section's tiles: its special tiles and enough others drawn at random to fill its banks, shuffled together and laid fog
// side up; the tiles not drawn go back to the box unseen.
function sectionTiles(r) {
  const st = S.stacks[`pool${r}`], spaces = D.TILE_POOLS[r].spaces;
  const empty = spaces.flatMap(sp => [`bank${sp}L`, `bank${sp}R`]).filter(id => !Object.values(S.items).some(it => S.where[it.id] === "t" && it.kind === "tile" && Math.hypot(it.x - snapPos(id).x, it.y - snapPos(id).y) < 10));
  const want = D.SPECIAL_TILES.filter(t => t.section === r && D.specialsFor(S.players).includes(t.sp)).map(t => t.sp);
  const isSp = id => S.items[id].sp !== undefined;
  const special = [...st.items.filter(isSp), ...S.stacks.special.items.filter(id => want.includes(S.items[id].sp))];
  const others = shuffle(st.items.filter(id => !isSp(id))), need = Math.max(0, empty.length - special.length);
  return { empty, special, chosen: shuffle([...special, ...others.slice(0, need)]), rest: others.slice(need) };
}
function laySection(q) {
  q.chosen.forEach((id, i) => { if (q.empty[i]) putAt(id, q.empty[i], 0); });
  q.rest.forEach(id => { S.items[id].face = 0; toStack(id, "box"); });
}
function fillReach(r) {
  const q = sectionTiles(r);
  commit(tr(`${who()} 擺好第${"一二三"[r]}河段的河岸板塊（${q.chosen.length} 塊，特殊板塊 ${q.special.length} 塊）`, `${who()} laid out section ${r + 1}'s bank tiles (${q.chosen.length}, ${q.special.length} special)`), () => laySection(q));
}

// ---------------------------------------------------------------- snap points (built with the boards)
// the Loom's knot track: 0-7 (the 7th knot is the penalty)
const KNOTS = D.KNOT_LIMIT, KX0 = 146, KP = 44, KW = 42, LROW = 108;
// the Ledger: the cracks 0-4, the forgotten track 0-15, the cannot-move circles and the black water supply
const FORGOT_MAX = 15, FX0 = 420, FP = 35, FW = 33, FY = 168, CRY = 64, CRP = 62, STY = 286, STP = 84, BWY = 286;
let SNAPS = [];
const snapById = {};
function snapPos(id) { const s = snapById[id]; return s ? { x: s.x + s.w / 2, y: s.y + s.h / 2 } : null; }
function snap(id, x, y, w, h, accept) { const s = { id, x, y, w, h, accept }; SNAPS.push(s); snapById[id] = s; return s; }

function buildSnaps() {
  SNAPS = [];
  for (const k in snapById) delete snapById[k];
  const R = RIVER;
  for (let sp = 0; sp <= 14; sp++) {
    const g = spaceGeo(sp);
    if (sp >= 1 && sp <= 13) for (const [sd, b] of [["L", g.left], ["R", g.right]]) {
      snap(`bank${sp}${sd}`, b.x, b.y, R.bank, R.bank, ["tile", "tok:root", "tok:res"]);
      // a memory planted here: tucked under the tile, its words showing on the outer side
      snap(`mem${sp}${sd}`, b.x, b.up ? b.y - TUCK : b.y + R.bank + TUCK - TH, CW, TH, ["mem", "key"]);
      // the fog marker sits at the bank's downstream edge: the fog has come this far
      snap(`fogm${sp}${sd}`, b.x + (g.east ? R.bank - 8 : -TK + 8), b.y + (R.bank - TK) / 2, TK, TK, ["tok:fogm"]);
    }
    const third = g.laneW / 3;   // in each space of the river: the soul in the middle, black water beside it
    snap(`soul${sp}`, g.x + third, g.laneY + 2, third, R.lane - 4, ["tok:soul"]);
    snap(`water${sp}`, g.x + 2 * third, g.laneY + 2, third, R.lane - 4, ["tok:bw"]);
  }
  const g0 = spaceGeo(0);
  snap("fogm0", g0.x + g0.laneW - 5, g0.laneY + (R.lane - TK) / 2, TK, TK, ["tok:fogm"]);   // before space 1
  // the Misty Landing
  snap("soulcard", landX(0), FATE.y + 60, SW, SH, ["soul"]);
  snap("endslot", landX(1), FATE.y + 60, SW, SH, ["end"]);
  snap("levelcard", landX(2), FATE.y + 60, SW, SH, ["lvl"]);
  for (let ch = 0; ch < 3; ch++) snap(`key${ch}`, landX(ch * 2), KEYY(), SW, SH, ["key"]);
  snap("mistfront", landX(3), MISTA.y + 60, SW, SH, ["mist"]);
  snap("mistextra", landX(4), MISTA.y + 60, SW, SH, ["mist"]);   // Distant Thunder's second card
  // loom
  for (let t = 0; t < 3; t++) {
    const y = LOOM.y + 56 + t * LROW;
    for (let k = 0; k <= KNOTS; k++) snap(`knot${t}_${k}`, LOOM.x + KX0 + k * KP, y, KW, 40, []);
    snap(`echo${t}`, LOOM.x + 90, y - 4, 50, 48, ["tok:echo"]);
  }
  snap("echoS", LOOM.x + 16, LOOM.y + 332, 54, 54, ["tok:echo"]);
  // ledger
  for (let k = 0; k <= 4; k++) snap(`crack${k}`, LEDGER.x + FX0 + k * CRP, LEDGER.y + CRY, 50, 50, []);
  for (let k = 0; k <= FORGOT_MAX; k++) snap(`forgot${k}`, LEDGER.x + FX0 + k * FP, LEDGER.y + FY, FW, FW, []);
  for (let k = 0; k < 4; k++) snap(`bwsup${k}`, LEDGER.x + 20 + k * 62, LEDGER.y + BWY, 56, 56, ["tok:bw"]);
  for (let k = 0; k < 3; k++) snap(`stuck${k}`, LEDGER.x + FX0 + k * STP, LEDGER.y + STY, 56, 56, ["tok:stuck"]);
  // the title row sits along the top of the supply panel
  D.TITLES.forEach((_, i) => snap(`title${i}`, SUPPLY.x + 20 + i * PG, SUPPLY.y + 56, SW, SH, ["title"]));
  // the Book: every chapter's page uses the same three slots, one page open at a time
  for (let ch = 0; ch < 3; ch++) ["1", "2", "key"].forEach((n, i) => snap(`node${ch}_${n}`, BOOK.x + BCOL[i] + (BCW - SW) / 2, BOOK.y + BSLOT, SW, SH, i < 2 ? ["mem"] : ["key"]));
}
const BCOL = [24, 500, 976], BCW = 452, BSLOT = 562;   // the Book page's columns, their width, and where the card slots are
// put a piece on a named spot, with what that spot means: planted under a tile (tuck), or written into the Book (pg, node)
function putAt(id, snapId, face) {
  const q = snapPos(snapId);
  toTable(id, q.x, q.y);
  settle(S.items[id], snapId);
  if (face !== undefined) S.items[id].face = face;
}
function settle(it, snapId) {
  delete it.tuck; delete it.pg; delete it.node;
  if (!snapId) return;
  if (/^mem\d/.test(snapId)) { it.tuck = snapId.slice(3); it.face = 1; it.rot = 0; }
  const m = snapId.match(/^node(\d)_(\w+)$/);
  if (m) { it.pg = +m[1]; it.node = m[2]; it.face = 1; it.rot = 0; }
}
// what is written on a chapter's page, its thread (null until a memory is written), and whether its gate is open
function written(ch) {
  const on = Object.values(S.items).filter(it => S.where[it.id] === "t" && it.pg === ch);
  const at = n => on.filter(it => it.node === n).sort((a, b) => b.z - a.z)[0] || null;
  return { 1: at("1"), 2: at("2"), key: at("key") };
}
function chapterThread(ch) {
  if (S.threads?.[ch] != null) return S.threads[ch];
  const w = written(ch), ms = [w[1], w[2]].filter(Boolean).map(memOf);
  return ms.length || S.passed?.[ch] ? threadOf(ms.map(m => m.th)) : null;
}
const gateOpen = ch => !!written(ch).key;

// ---------------------------------------------------------------- card faces
const fieldTag = f => (f ? `${icon(D.SLOT_NAMES[f].icon)}${tr(D.SLOT_NAMES[f].zh, D.SLOT_NAMES[f].en)}` : "");
const quote = s => tr(`「${esc(s)}」`, `“${esc(s)}”`);
function keyConds(k) {
  const n = Math.max(1, k.n - (S && D.LEVELS[S.level].fog < 0 ? 1 : 0));
  return [tr(k.bookz, k.booke), tr(`取下 ${n} 朵花`, `Take off ${n} flower${n > 1 ? "s" : ""}`), tr(k.rz, k.re)].filter(Boolean);
}
function cardInfo(ck) {
  const [type, a, b] = ck.split(":");
  if (type === "mem") {
    const c = MEM[a], th = D.THREADS[c.th], name = tr(c.zh, c.en);
    return { cls: `mem th${c.th}`, back: "back-memory", html: `
      <div class="c-top">${icon(th.icon)}<b>${esc(name)}</b></div>
      ${c.f ? `<div class="c-slot">${fieldTag(c.f)}</div><div class="c-band">${quote(tr(c.bz, c.be))}</div>` : ""}
      <div class="c-eff">${esc(tr(c.tz, c.te))}</div>
      ${c.forget ? `<div class="c-forget">${icon("nb-oblivion")}${tr("遺忘這張牌", "Forget this card")}</div>` : ""}`,
      title: name };
  }
  if (type === "key") {
    const c = KEY[a], th = D.THREADS[c.th], name = tr(c.zh, c.en);
    const back = `<div class="fback keyc"><small>★ ${tr("關鍵記憶", "Key memory")} · ${chName(c.ch)}</small><b>${esc(name)}</b>${keyConds(c).map(x => `<div class="c-cond">◇ ${esc(x)}</div>`).join("")}</div>`;
    return { cls: `mem key th${c.th}`, html: `
      <div class="c-top">${icon(th.icon)}<b>${esc(name)}</b><i class="keymark">★ ${tr("一二三"[c.ch], "I II III".split(" ")[c.ch])}</i></div>
      <div class="c-slot">${fieldTag(c.f)}</div><div class="c-band">${quote(tr(c.bz, c.be))}</div>
      <div class="c-eff">${esc(tr(c.tz, c.te))}</div><div class="c-band small">${esc(tr(c.sz, c.se))}</div>`,
      backHtml: back, hiddenHtml: `<div class="gback">★<br>${tr("關鍵記憶", "Key memory")}<br><small>${chName(c.ch)}</small></div>`, title: name };
  }
  if (type === "mist") {
    const m = D.MIST_CARDS[a], harsh = D.HARSH.includes(a), th = D.THREADS[m.th];
    return { cls: `mist${harsh ? " harsh" : ""} th${m.th}`, back: "back-mist", backHtml: `<div class="mback">${icon(th.icon)}<b>${m.fog}</b><small>${tr("霧勢", "fog")}</small></div>`, html: `
      <div class="c-top">${icon(th.icon)}<b>${esc(tr(m.zh, m.en))}</b></div>
      <div class="c-fog">${tr("霧勢", "Fog")} <b>${m.fog}</b>${harsh ? `<i>${tr("凶霧", "Harsh")}</i>` : ""}</div>
      <div class="c-eff">${esc(tr(m.tz, m.te))}</div><div class="c-band small">${esc(tr(m.flz, m.fle))}</div>`, title: tr(m.zh, m.en) };
  }
  if (type === "end") {
    const e = endingOf(a, b), name = tr(e.zh, e.en);
    const kind = e.k < 3 ? thName(e.k) : e.k === 3 ? tr("交織", "Interwoven") : tr("專屬", "Personal");
    return { cls: "ending", html: `<div class="c-top"><b>${esc(name)}</b></div><div class="c-slot">${kind}</div><div class="c-band small">${esc(tr(e.sz, e.se))}</div>`,
      backHtml: `<div class="fback"><small>${tr("結局", "Ending")} · ${kind}</small><b>${esc(name)}</b>${(LANG === "en" ? e.ce : e.cz).map(x => `<div class="c-cond">◇ ${esc(x)}</div>`).join("")}</div>`,
      hiddenHtml: `<div class="gback">${tr("結局卡", "Ending")}</div>`, title: name };
  }
  if (type === "soul") return { cls: "soulc", art: D.SOUL_ART[a], html: `<div class="c-top"><b>${esc(soulName(a))}</b></div><div class="c-eff"><b>${esc(tr(D.SOULS[a].rz, D.SOULS[a].re))}</b><br>${esc(tr(D.SOULS[a].tz, D.SOULS[a].te))}</div>`, back: "back-soul", title: soulName(a) };
  if (type === "lvl") {
    const l = D.LEVELS[+a];
    return { cls: "lvlc", html: `<div class="c-top"><b>${tr(`難度・${l.zh}`, `Difficulty · ${l.en}`)}</b></div><ul class="c-lines">${(LANG === "en" ? l.le : l.lz).map(x => `<li>${esc(x)}</li>`).join("")}</ul>`, backHtml: `<div class="gback">${tr("難度", "Difficulty")}</div>`, title: tr(l.zh, l.en) };
  }
  if (type === "title") {
    const m = D.TITLES.find(x => x.key === a), th = D.THREADS[m.th], cost = D.titleCost(m);
    return { cls: `mantle th${m.th}`, html: `<div class="c-top">${icon(th.icon)}<b>${esc(tr(m.zh, m.en))}</b></div><div class="c-slot">${tr("稱號", "Title")}</div><div class="c-eff">${esc(tr(m.tz, m.te))}</div><div class="c-band small">${esc(tr(...cost))}</div>`,
      backHtml: `<div class="gback">${tr("稱號", "Title")}</div>`, title: tr(m.zh, m.en) };
  }
  return { cls: "", html: esc(ck), title: ck };
}

const TOKENS = {
  root: f => ({ cls: f ? "tk bloom" : "tk root", ic: f ? "nb-bloom" : "nb-root", t: f ? tr("花", "Flower") : tr("根", "Root") }),
  res: () => ({ cls: "tk shade", ic: "nb-grievance", t: tr("怨念", "Resentment") }),
  fogm: () => ({ cls: "tk fogm", ic: "nb-fog", t: tr("霧標記", "Fog marker") }),
  bw: () => ({ cls: "tk bw", ic: "nb-blackwater", t: tr("黑水", "Black water") }),
  soul: () => ({ cls: "tk soulp", ic: "nb-soul", t: tr("亡魂", "Soul") }),
  echo: () => ({ cls: "tk echom", ic: "nb-echo", t: tr("迴響", "Echo") }),
  hold: () => ({ cls: "tk misc", ic: "nb-tok-hold", t: tr("堅守", "Hold Fast") }),
  shield: () => ({ cls: "tk misc", ic: "nb-tok-shield", t: tr("護盾", "Shield") }),
  stuck: () => ({ cls: "tk stuckm", ic: "nb-tok-resign", t: tr("「無法前進」標記", "Cannot-move marker") }),
  oar: () => ({ cls: "tk oar", ic: "nb-tok-oar", t: tr("船槳", "Oar") }),
  wave: f => ({ cls: f ? "tk push" : "tk push used", ic: "nb-tok-push", t: f ? tr("破浪標記", "Wave marker") : tr("破浪標記（已用）", "Wave marker (used)") }),
};
function itemHtml(it, hidden) {
  if (it.kind === "card") {
    const info = cardInfo(it.ck);
    if (!it.face || hidden) {
      const art = info.back ? `style="background-image:url(/assets/art/${info.back}.webp)"` : "";
      return { cls: `card back ${info.cls}`, html: `<div class="cback" ${art}>${(hidden && info.hiddenHtml) || info.backHtml || ""}</div>`, title: !hidden && info.hiddenHtml ? info.title : tr("牌背", "Back") };
    }
    const art = info.art ? `<div class="c-art" style="background-image:url(/assets/art/${info.art}.webp)"></div>` : "";
    const band = !info.art && bandArt(it);
    return { cls: `card ${info.cls}${band ? " withart" : ""}`, html: (band ? `<div class="c-bandart" style="background-image:url(${ART(band)})"></div>` : "") + art + info.html, title: info.title };
  }
  if (it.kind === "tile") {
    const k = D.TILE_KINDS[it.tk], special = it.sp !== undefined;
    if (!it.face) return { cls: `tile fogside${special ? " special" : ""}`, html: `${icon("nb-fog")}${special ? `<small>${tr("特殊板塊", "Special")}</small>` : ""}`, title: tr("霧面朝上的河岸板塊", "Bank tile, fog side up") };
    const paint = BANK_ART[it.tk] ? ` style="background-image:linear-gradient(rgba(14,12,10,.38),rgba(14,12,10,.72)),url(${ART(BANK_ART[it.tk])})"` : "";
    return { cls: `tile t-${it.tk}${paint ? " painted" : ""}`, html: `<div class="tpaint"${paint}></div>${icon(k.icon)}<b>${esc(tr(k.zh, k.en))}</b><small>${esc(tr(k.tz, k.te))}</small>`, title: tr(`${k.zh}：${k.tz}`, `${k.en}: ${k.te}`) };
  }
  const t = TOKENS[it.tk](it.face);
  return { cls: t.cls, html: icon(t.ic), title: t.t };
}
// a memory planted on the river: only the strip with its thread, field and words shows beside the tile
function tuckHtml(it) {
  const m = memOf(it), sp = +it.tuck.slice(0, -1), up = spaceGeo(sp)[it.tuck.endsWith("L") ? "left" : "right"].up;
  const text = m.f ? tr(m.bz, m.be) : tr(m.zh, m.en);
  return { cls: `card tucked ${up ? "up" : "down"} th${m.th}${isKey(it) ? " key" : ""}`, html: `<div class="tstrip">${isKey(it) ? "★" : ""}${icon(D.THREADS[m.th].icon)}${m.f ? icon(D.SLOT_NAMES[m.f].icon) : ""}<span>${esc(text)}</span></div>`,
    title: `${tr(m.zh, m.en)}${m.f ? ` · ${tr(D.SLOT_NAMES[m.f].zh, D.SLOT_NAMES[m.f].en)} · ${text}` : ""}` };
}

// ---------------------------------------------------------------- DOM
let elWorld, elTable, elHand, elHint, elMenu, elSeats;
const els = {};          // item id -> element
const stackEls = {};
let view = { x: 0, y: 0, s: 0.6, r: 0 };

function boardsHtml() {
  const R = RIVER, lv = D.LEVELS[S.level];
  const box = (l, t, label, cls = "", w = SW, h = SH) => `<div class="slotbox ${cls}" style="left:${l}px;top:${t}px;width:${w}px;height:${h}px">${label}</div>`;
  let h = "";
  // river: a square board, three rows of five spaces joined by two turns
  h += `<div class="board river" data-region="river" style="left:${R.x}px;top:${R.y}px;width:${R.w}px;height:${R.h}px">${zoomBtn("river")}`;
  let water = "";
  for (let row = 0; row < 3; row++) {
    const g0 = spaceGeo(row * 5), y = (g0.laneY - R.y + R.lane / 2) * STR.ky;
    const x0 = (R.m + g0.laneW / 2) * STR.kx - g0.laneW / 2 - 6, x1 = (R.m + 4 * R.colW + g0.laneW / 2) * STR.kx + g0.laneW / 2 + 6;
    water += `<path d="M${x0},${y} H${x1}"/>`;
    if (row < 2) {   // the turn: down the right side after row 0, down the left side after row 1
      const y2 = (spaceGeo((row + 1) * 5).laneY - R.y + R.lane / 2) * STR.ky;
      const xe = row === 0 ? x1 : x0;
      const bulge = row === 0 ? 40 : -30;
      water += `<path d="M${xe},${y} C${xe + bulge},${y} ${xe + bulge},${y2} ${xe},${y2}"/>`;
    }
  }
  h += `<svg class="riverwater" width="${R.w * STR.kx}" height="${R.h * STR.ky}"><g class="wbase">${water}</g><g class="wsheen">${water}</g></svg>`;
  for (let sp = 0; sp <= 14; sp++) {
    const g = spaceGeo(sp);
    const lx = g.x - R.x, ly = g.laneY - R.y;
    h += `<div class="lane reach${D.sectionOf(sp)}${sp === 0 || sp === 14 ? " shore" : ""}" style="left:${lx}px;top:${ly}px;width:${g.laneW}px;height:${R.lane}px">
      <span class="spn">${sp === 0 ? tr("此岸 0", "Near 0") : sp === 14 ? tr("彼岸 14", "Far 14") : sp}</span><span class="flow">${g.east ? "→" : "←"}</span></div>`;
    if (sp >= 1 && sp <= 13) for (const side of ["left", "right"]) {
      const b = g[side];
      h += `<div class="bankslot" data-bank="${sp}${side === "left" ? "L" : "R"}" style="left:${b.x - R.x}px;top:${b.y - R.y}px;width:${R.bank}px;height:${R.bank}px"><i>${side === "left" ? tr("左", "L") : tr("右", "R")}</i></div>`;
    }
  }
  // each chapter's gate stands at the upstream edge of the space it guards
  D.GATE_BEFORE.forEach((sp, ch) => {
    const g = spaceGeo(sp), w = 30, x = g.east ? g.x - 20 - w / 2 : g.x + g.laneW + 20 - w / 2;
    h += `<div class="rgate" data-gate="${ch}" style="left:${x - R.x}px;top:${g.laneY - R.y - 8}px;width:${w}px;height:${R.lane + 16}px" title="${tr(`${GATES[ch].zh}：這一章的關鍵記憶寫進書中，門才打開`, `${GATES[ch].en}: it opens when the chapter's key memory is written into the Book`)}"><span>${tr(GATES[ch].zh.split(" ")[1], `Gate ${"I II III".split(" ")[ch]}`)}</span></div>`;
  });
  h += [1, 5, 9].map((sp, r) => { const g = spaceGeo(sp); return `<div class="reachname" style="left:${g.x - R.x - (g.east ? 0 : 20)}px;top:${g.top - R.y - TUCK - 24}px">${tr(`第${"一二三"[r]}河段・${D.SECTIONS[r].zh}`, `Section ${"I II III".split(" ")[r]} · ${D.SECTIONS[r].en}`)}</div>`; }).join("");
  h += `</div>`;
  // loom
  h += `<div class="board loom" data-region="loom" style="left:${LOOM.x}px;top:${LOOM.y}px;width:${LOOM.w}px;height:${LOOM.h}px">${zoomBtn("loom")}
    <div class="btitle">${tr("命運織機", "Loom of the Fates")}</div>
    <div class="lab" style="left:92px;top:34px">${tr("迴響", "Echo")}</div><div class="lab" style="left:146px;top:34px">${tr("結（第 7 個結：執行懲罰，回到 0）", "Knots (the 7th: carry out the penalty, back to 0)")}</div>`;
  for (let t = 0; t < 3; t++) {
    const y = 56 + t * LROW;
    h += `<div class="thread th${t}" style="top:${y}px">${icon(D.THREADS[t].icon)}${thName(t)}</div>`;
    h += `<div class="echoslot th${t}" style="left:90px;top:${y - 4}px" title="${tr("迴響停在這條絲線時，把迴響標記放在這裡", "Put the echo marker here when the echo is on this thread")}">${tr("迴響", "Echo")}</div>`;
    h += `<div class="groove" style="left:${KX0}px;top:${y + 17}px;width:${KNOTS * KP + KW}px"></div>`;
    for (let k = 0; k <= KNOTS; k++) h += `<div class="cell tcell${k === KNOTS ? " lim" : ""}" data-track="knot${t}" data-val="${k}" style="left:${KX0 + k * KP}px;top:${y}px;width:${KW}px">${k}</div>`;
    h += `<div class="lbonus" style="left:${KX0}px;top:${y + 46}px;width:352px"><b>${tr("加成", "Bonus")}</b> ${esc(tr(...D.BONUS[t]))}</div>`;
    h += `<div class="blash" style="left:${KX0 + KNOTS * KP + KW + 20}px;top:${y - 6}px;width:${LOOM.w - KX0 - KNOTS * KP - KW - 36}px"><i>${tr("懲罰（執行目前章節那一行）", "Penalty (the current chapter's line)")}</i>${D.PENALTY[t].map((s, i) => `<div class="pen${i}"><b>${"ⅠⅡⅢ"[i]}</b>${esc(tr(...s))}</div>`).join("")}</div>`;
  }
  h += `<div class="slotbox round" style="left:16px;top:332px;width:54px;height:54px"></div><div class="note" style="left:78px;top:346px;width:60px">${tr("織機旁", "Off the Loom")}</div></div>`;
  // book: one open page; tabs flip through the chapters
  h += `<div class="board bookp" data-region="book" id="tt-book" style="left:${BOOK.x}px;top:${BOOK.y}px;width:${BOOK.w}px;height:${BOOK.h}px"></div>`;
  // ledger
  h += `<div class="board ledger" data-region="ledger" style="left:${LEDGER.x}px;top:${LEDGER.y}px;width:${LEDGER.w}px;height:${LEDGER.h}px">${zoomBtn("ledger")}
    <div class="btitle">${tr("渡帳", "Ledger")}</div>
    <div class="lab" style="left:${FX0}px;top:34px">${icon("nb-fracture")} ${tr(`裂痕（到 ${lv.cracks} 就落敗；推動標記或點選格子）`, `Cracks (you lose at ${lv.cracks}; push the marker or click a cell)`)}</div>
    <div class="groove" style="left:${FX0}px;top:${CRY + 23}px;width:${4 * CRP + 50}px"></div>`;
  for (let k = 0; k <= 4; k++) h += `<div class="cell round tcell crack${k === lv.cracks ? " lim" : k > lv.cracks ? " off" : ""}" data-track="crack" data-val="${k}" style="left:${FX0 + k * CRP}px;top:${CRY}px;width:50px;height:50px">${k}</div>`;
  h += `<div class="lab" style="left:${FX0}px;top:${FY - 32}px">${icon("nb-oblivion")} ${tr(`遺忘（跟著遺忘堆的張數；到 ${lv.dissolve} 就落敗）`, `Forgotten (follows the forgotten pile; you lose at ${lv.dissolve})`)}</div>
    <div class="groove" style="left:${FX0}px;top:${FY + FW / 2 - 1}px;width:${FORGOT_MAX * FP + FW}px"></div>`;
  for (let k = 0; k <= FORGOT_MAX; k++) h += `<div class="cell fcell${k === lv.dissolve ? " lim" : k > lv.dissolve ? " off" : k === 6 || k === 10 ? " drift" : ""}" style="left:${FX0 + k * FP}px;top:${FY}px;width:${FW}px;height:${FW}px">${k}</div>`;
  h += `<div class="note fkey" style="left:${FX0}px;top:${FY + FW + 8}px;width:560px">${tr(`亡魂前進後：<b class="k-drift">6–9</b> 張，下一格有花且沒有黑水就再走 1 格；<b class="k-drift">10</b> 張以上，一定再走 1 格（沒有花或有黑水：1 道裂痕）。`, `After the soul moves: at <b class="k-drift">6–9</b> it moves 1 more if the next space has a flower and no black water; at <b class="k-drift">10+</b> it always moves 1 more (no flower, or black water: 1 crack).`)}</div>`;
  h += `<div class="lab" style="left:20px;top:${BWY - 24}px">${icon("nb-blackwater")} ${tr(`黑水標記（這局 ${lv.bw} 個；用完又要放就落敗）`, `Black water (${lv.bw} this game; none left when you must place one: you lose)`)}</div>`;
  for (let k = 0; k < 4; k++) h += `<div class="cell round${k >= lv.bw ? " off" : ""}" style="left:${20 + k * 62}px;top:${BWY}px;width:56px;height:56px">${k + 1}</div>`;
  h += `<div class="lab" style="left:${FX0}px;top:${STY - 24}px">${tr("「無法前進」：下次亡魂行動不移動，並遺忘", "Cannot move: the soul skips its next move, and you forget")}</div>`;
  for (let k = 0; k < 3; k++) h += `<div class="cell round stuckc" style="left:${FX0 + k * STP}px;top:${STY}px;width:56px;height:56px">${k + 1}</div>`;
  h += `</div>`;
  // the Misty Landing: the Soul card, the chosen ending and the difficulty; the key memories; the mist
  const LY = MISTA.y - FATE.y, KY = KEYY() - FATE.y, lx = i => 20 + i * PG;
  h += `<div class="board landing" data-region="landing" style="left:${FATE.x}px;top:${FATE.y}px;width:${FATE.w}px;height:${MISTA.y + MISTA.h - FATE.y}px">${zoomBtn("landing")}
    <div class="btitle">${tr("迷霧渡口", "The Misty Landing")}</div>
    ${box(lx(0), 60, tr("亡魂牌", "Soul card"), "soulslot")}${box(lx(1), 60, tr("選定的結局卡（條件面朝上）", "The chosen ending (condition side up)"))}${box(lx(2), 60, tr("難度卡", "Difficulty"))}
    <div class="effnote" id="tt-effect" style="left:${lx(4) + 6}px;top:60px;width:${FATE.w - lx(4) - 30}px"></div>
    ${[0, 1, 2].map(ch => `<div class="slotlab" style="left:${lx(ch * 2)}px;top:${KY - 19}px;width:${SW}px">★ ${chName(ch)}</div>${box(lx(ch * 2), KY, tr("關鍵記憶（條件面朝上）", "Key memory (condition side up)"))}`).join("")}
    <div class="rowlab" style="left:20px;top:${LY - 8}px">${tr("迷霧", "Mist")}</div>
    <div class="slotlab" style="left:${lx(3) - 4}px;top:${LY + 41}px;width:${SW + 8}px">${tr("前方的霧", "Mist ahead")}</div>${box(lx(3), LY + 60, "")}
    <div class="slotlab" style="left:${lx(4) - 4}px;top:${LY + 41}px;width:${SW + 8}px">${tr("遠方雷聲", "Distant Thunder")}</div>${box(lx(4), LY + 60, tr("一起執行的第 2 張", "The 2nd card, done together"))}</div>`;
  // supply
  h += `<div class="board supply" data-region="supply" style="left:${SUPPLY.x}px;top:${SUPPLY.y}px;width:${SUPPLY.w}px;height:${SUPPLY.h}px">${zoomBtn("supply")}<div class="btitle">${tr("供應區", "Supply")}</div>
    ${D.TITLES.map((_, i) => box(20 + i * PG, 56, tr("稱號", "Title"))).join("")}
    <div class="note" style="left:696px;top:60px;width:286px">${tr("換取稱號：在你的第一個行動之前，從亡魂所在格或身後取下 3 朵花（國王 2 朵），並棄 1 張同絲線的手牌。<br>指示物在下方：拖曳拿取，拖回放回。", "To take a title: before your first action, take off 3 flowers (2 with the King) from the soul's space or behind it and discard 1 card of its thread.<br>Tokens are below: drag to take, drag back to return.")}</div></div>`;
  // the set-up strip
  h += `<div class="board setupa" data-region="setup" style="left:${SETUPA.x}px;top:${SETUPA.y}px;width:${SETUPA.w}px;height:${SETUPA.h}px">${zoomBtn("setup")}<div class="btitle">${tr("準備區", "Set-up")}</div>
    <div class="note setupnote">${tr("開局時用：凶霧、稱號牌與河岸板塊先放在這裡。準備步驟見規則書。", "For the start of a game: the Harsh Mist, titles and bank tiles wait here. The rulebook has the set-up steps.")}</div></div>`;
  // each player's front at the edge of the table
  MATS.forEach((m, p) => {
    if (!m) return;
    const sl = matSlots(p);
    const mbox = (q, w, hh, label, cls = "") => box(q.x - m.x - w / 2, q.y - m.y - hh / 2, label, cls, w, hh);
    h += `<div class="board mat${m.v ? " vert" : ""}" data-region="mat${p}" style="left:${m.x}px;top:${m.y}px;width:${m.w}px;height:${m.h}px">${zoomBtn(`mat${p}`)}
      <div class="btitle">${esc(S.names[p] || tr(`擺渡人 ${p + 1}`, `Ferryman ${p + 1}`))}<span class="matseat">${p === 0 ? tr("（起始玩家）", "(first player)") : ""}</span></div>
      <div class="matfan" data-fan="${p}" style="left:${sl.fan.x - m.x}px;top:${sl.fan.y - m.y}px;width:${sl.fan.w}px;height:${sl.fan.h}px"></div>
      ${mbox(sl.title, SW, SH, tr("稱號", "Title"))}${lv.wave ? mbox(sl.wave, 66, 66, tr("破浪", "Wave"), "round") : ""}${mbox(sl.oar, 66, 66, tr("船槳", "Oar"), "round")}${mbox(sl.hold, 66, 66, tr("堅守", "Hold"), "round")}${mbox(sl.shield, 66, 66, tr("護盾", "Shield"), "round")}
      ${sl.lasting.map((q, i) => mbox(q, SW, SH, i ? "" : tr("其他", "Other"), "lastslot")).join("")}</div>`;
  });
  // play area in front of the River (cards being played)
  h += `<div class="board playarea" data-region="play" style="left:${PLAY.x}px;top:${PLAY.y}px;width:${PLAY.w}px;height:${PLAY.h}px">${zoomBtn("play")}<div class="btitle">${tr("出牌區", "Play area")}</div>
    <div class="note playnote">${tr("你打出的牌先放在這裡，讓大家看清楚再執行效果。執行完，把牌放進棄牌堆；印著「遺忘這張牌」的放進遺忘堆。要種下的牌直接拖到河岸上，它會壓在板塊下面。",
      "Put the card you play here so everyone can read it before you carry it out. Then put it in the discard pile; a card that says “Forget this card” goes to the forgotten pile. To plant a memory, drag it onto a bank: it slides under the tile.")}</div></div>`;
  h += `<div class="board boxa" data-region="box" style="left:${BOXA.x}px;top:${BOXA.y}px;width:${BOXA.w}px;height:${BOXA.h}px">${zoomBtn("box")}<div class="btitle">${tr("盒中（移出遊戲）", "The Box (out of the game)")}</div>
    <div class="note" style="left:16px;right:16px;top:40px">${tr("移出遊戲的牌、板塊與指示物都拖到這裡。右鍵「查看與搜尋」可以拿回來。", "Drag anything removed from the game here. Right-click, “Look through”, to take something back.")}</div></div>`;
  return h;
}

// the Book's tabs: the prologue first, then the three chapters
function bookTabs(ch) {
  return `<button class="booktab${ch < 0 ? " on" : ""}" data-view="-1">${tr("序章", "Prologue")}</button>` + STORY[S.soul].map((c, i) => `<button class="booktab${i === ch ? " on" : ""}" data-view="${i}">${S.chapter === i ? "★ " : ""}${chName(i)}・${esc(tr(...c.t))}</button>`).join("");
}

// the prologue: the page the Book opens on at the start of a game; the players turn to chapter 1 themselves
function prologueHtml() {
  const p = (PROLOGUE[S.soul] || PROLOGUE.open)[LANG === "en" ? "en" : "zh"];
  return `${zoomBtn("book")}<div class="btitle">${tr("憶念之書", "Book of Remembrance")} <span class="booktabs">${bookTabs(-1)}</span></div>
    <div class="prologue"><div class="ptitle">${esc(soulName(S.soul))}${tr("・", " · ")}${tr("序章", "Prologue")}</div>
      <div class="motto">${esc(p.motto)}</div>${p.paras.map(t => t === "—" ? `<div class="psep">◇</div>` : `<p>${esc(t)}</p>`).join("")}
      <button class="pnext" data-view="0">${tr("翻開第一章 →", "Turn to chapter 1 →")}</button></div>`;
}

const thTag = t => `<span class="tht th${t}">${icon(D.THREADS[t].icon)}${tr(`本章${D.THREADS[t].zh}`, D.THREADS[t].en)}</span>`;
// a sentence of the Book with its blank filled in by the memory written there
const fill = (s, m) => esc(s).replace(/＿＿|__/, m ? `<b class="filled">${esc(tr(m.bz, m.be))}</b>` : `<span class="blank"></span>`);
const lastThread = ch => (ch > 0 ? chapterThread(ch - 1) : null);
// the sentence a written memory is read in, and the chapter's opening and ending as they stand now
function cellLine(ch, i, m) { return lineFor(STORY[S.soul][ch].cells[i], m.f, chapterThread(ch), lastThread(ch)); }
function endingLine(ch) {
  const e = STORY[S.soul][ch].end, t = chapterThread(ch);
  if (Array.isArray(e)) return t === null ? null : e[t];
  const m = memOf(written(ch)[2]);
  return m ? e[m.f] || null : null;
}
function bookPageHtml(ch) {
  if (ch < 0) return prologueHtml();
  const page = STORY[S.soul][ch], w = written(ch), now = chapterThread(ch), last = lastThread(ch);
  const open = page.open.length === 1 ? `<p>${esc(tr(...page.open[0]))}</p>` : last !== null && (S.passed[ch - 1] || S.chapter >= ch) ? `<p>${icon(D.THREADS[last].icon, `ic th${last}`)} ${esc(tr(...page.open[last]))}</p>`
    : page.open.map((s, t) => `<p class="dim">${icon(D.THREADS[t].icon, `ic th${t}`)} ${esc(tr(...s))}</p>`).join("");
  const col = i => {
    const cell = page.cells[i], m = memOf(w[i + 1]), use = m && cellLine(ch, i, m), free = S.soul === "open";
    const fields = free ? tr("不限欄位", "any field") : cell.f.map(fieldTag).join(" ");
    return `<div class="bcol${cell.lines.length > 5 ? " dense" : ""}" style="left:${BCOL[i]}px;top:172px;width:${BCW}px;height:${BSLOT - 172 - 30}px">
        ${cell.scene ? `<p class="scene">${esc(tr(...cell.scene))}</p>` : ""}${cell.q ? `<p class="bq">${esc(tr(...cell.q))}</p>` : ""}
        ${cell.lines.map(l => { const on = use === l; return `${l.q ? `<p class="bq">${esc(tr(...l.q))}</p>` : ""}<p class="bline${on ? " on" : m ? " dim" : (l.th !== undefined && now !== null && l.th !== now) || (l.last && last !== null && !l.last.includes(last)) ? " dim" : ""}">${l.th !== undefined ? thTag(l.th) : ""}${l.last ? l.last.map(t => `<span class="tht th${t}">${icon(D.THREADS[t].icon)}${tr("上一章", "last ch.")}</span>`).join("") : ""}<span class="fld">${fieldTag(l.f)}</span>${fill(tr(...l.s), on ? m : null)}</p>`; }).join("")}</div>
      <div class="slotlab" style="left:${BCOL[i]}px;top:${BSLOT - 24}px;width:${BCW}px">${tr(`第${"一二"[i]}段記憶：`, `Memory ${i + 1}: `)}${fields}</div>
      <div class="slotbox" style="left:${BCOL[i] + (BCW - SW) / 2}px;top:${BSLOT}px;width:${SW}px;height:${SH}px">${tr("放進欄位相符的記憶牌", "A memory card with a matching field")}</div>`;
  };
  const key = memOf(w.key), ends = Array.isArray(page.end) ? page.end.map((s, t) => [`<span class="tht th${t}">${icon(D.THREADS[t].icon)}${thName(t)}</span>`, s]) : Object.entries(page.end).map(([f, s]) => [`<span class="fld">${fieldTag(f)}</span>`, s]);
  const read = endingLine(ch);
  const pick = S.soul === "open" ? `<span class="thpick">${tr("這章走：", "This chapter's thread: ")}${[0, 1, 2].map(t => `<button class="th${t}${S.threads[ch] === t ? " on" : ""}" data-th="${t}">${thName(t)}</button>`).join("")}</span>` : now !== null ? `<span class="thnow th${now}">${icon(D.THREADS[now].icon)}${tr(`目前是${thName(now)}`, `now ${thName(now)}`)}</span>` : "";
  const here = S.chapter === ch ? `<span class="curnote">★ ${tr("目前的章節", "The chapter in play")}</span>` : `<button class="chbtn" data-ch="${ch}">${tr("把這章設為目前的章節", "Make this the chapter in play")}</button>`;
  return `${zoomBtn("book")}<div class="btitle">${tr("憶念之書", "Book of Remembrance")} <span class="booktabs">${bookTabs(ch)}</span> ${here} ${pick}</div>
    <div class="bopen" style="left:24px;top:52px;width:${BOOK.w - 90}px">${open}</div>
    ${col(0)}${col(1)}
    <div class="bcol" style="left:${BCOL[2]}px;top:172px;width:${BCW}px;height:${BSLOT - 172 - 30}px"><p class="bq">★ ${tr("關鍵記憶", "Key memory")}</p>
      ${key ? `<p class="bline on">${esc(tr(key.sz, key.se))}</p>` : `<p class="scene">${tr("本章的關鍵記憶寫進書中，亡魂才能通過這一章的門。寫進這裡時，從遺忘堆拿 4 張放進棄牌堆。", "The soul can pass this chapter's gate only once its key memory is written here. When it is, move 4 cards from the forgotten pile to the discard pile.")}</p>`}
      <p class="bq gatep">${tr(`${GATES[ch].zh}：通過時拿取獎勵`, `${GATES[ch].en}: the reward for passing`)}${S.passed[ch] ? tr("（已通過）", " (passed)") : gateOpen(ch) ? tr("（門已打開）", " (open)") : ""}</p>
      ${D.REWARDS.map((r, t) => `<p class="bline${now !== null && now !== t ? " dim" : ""}"><span class="tht th${t}">${icon(D.THREADS[t].icon)}</span>${esc(tr(...r))}</p>`).join("")}</div>
    <div class="slotlab" style="left:${BCOL[2]}px;top:${BSLOT - 24}px;width:${BCW}px">★ ${tr("關鍵記憶", "Key memory")}</div>
    <div class="slotbox gold" style="left:${BCOL[2] + (BCW - SW) / 2}px;top:${BSLOT}px;width:${SW}px;height:${SH}px">★</div>
    <div class="bcol" style="left:1452px;top:172px;width:440px;height:${BOOK.h - 190}px"><p class="bq">${Array.isArray(page.end) ? tr("本章的結尾：執念、釋懷哪一種記憶比較多，讀那一段；一樣多讀忘卻", "How the chapter ends: read the line of the thread with more memories; on a tie, Oblivion") : tr("本章的結尾：依第二段記憶的欄位，讀其中一段", "How the chapter ends: read the line for the second memory's field")}</p>
      ${ends.map(([tag, s]) => `<p class="bline${read === s ? " on" : read ? " dim" : ""}">${tag}${esc(tr(...s))}</p>`).join("")}</div>`;
}

let bookView = 0, lastChapter = 0;
function renderBook() {
  const el = $("#tt-book");
  if (!el) return;
  if (S.chapter !== lastChapter) { lastChapter = S.chapter; bookView = S.chapter; }
  const wr = [0, 1, 2].map(c => { const w = written(c); return [w[1]?.ck, w[2]?.ck, w.key?.ck].join(); }).join("/");
  const sig = `${bookView}|${S.chapter}|${LANG}|${STR.kx}|${STR.ky}|${wr}|${S.threads}|${S.passed}`;
  if (el._sig === sig) return;
  el._sig = sig;
  el.innerHTML = bookPageHtml(bookView);
  stretchInside(el);
  el.style.backgroundImage = `linear-gradient(rgba(20,16,18,.74),rgba(20,16,18,.8)),url(${ART((SOUL_PAINT[S.soul] || SOUL_PAINT.open)[Math.max(0, bookView)])})`;
  markZoom();
  el.classList.toggle("current", bookView === S.chapter);
  el.classList.toggle("onprologue", bookView < 0);
  el.querySelectorAll(".booktab, .pnext").forEach(b => b.onclick = () => { bookView = +b.dataset.view; render(); });
  el.querySelectorAll(".chbtn").forEach(b => b.onclick = () => commit(tr(`${who()} 把${chName(+b.dataset.ch)}設為目前的章節`, `${who()} turned to ${chName(+b.dataset.ch)}`), () => { S.chapter = +b.dataset.ch; for (let c = 0; c < 3; c++) S.passed[c] = c < S.chapter; }));
  const ch = bookView;
  el.querySelectorAll("[data-th]").forEach(b => b.onclick = () => commit(tr(`${who()} 選擇${chName(ch)}的絲線`, `${who()} chose ${chName(ch)}'s thread`), () => { S.threads[ch] = S.threads[ch] === +b.dataset.th ? null : +b.dataset.th; }));
}

// every board has a magnifier in its top-right corner: click it to fill the window with that board
function zoomTo(region) {
  const el = document.querySelector(`.board[data-region="${region}"]`);
  if (!el) return;
  let x = parseFloat(el.style.left), y = parseFloat(el.style.top), w = parseFloat(el.style.width), h = parseFloat(el.style.height);
  if (/rotate\((-?90)deg\)/.test(el.style.transform)) { x += (w - h) / 2; y += (h - w) / 2; [w, h] = [h, w]; }
  const r = $("#tt-view").getBoundingClientRect();
  view.r = 0;
  view.s = Math.min(2.6, Math.min(r.width / w, r.height / h) * 0.94);
  view.x = r.width / 2 - (x + w / 2) * view.s; view.y = r.height / 2 - (y + h / 2) * view.s;
  applyView();
  zoomed = region; markZoom();
}
let zoomed = null;
const zoomBtn = region => `<button class="zoombtn${zoomed === region ? " on" : ""}" data-zoom="${region}" title="${zoomed === region ? tr("回到全桌", "Back to the whole table") : tr("放大這一區", "Zoom to this section")}">${zoomed === region ? "✕" : "⌕"}</button>`;
function markZoom() {
  document.querySelectorAll(".zoombtn").forEach(b => {
    const on = b.dataset.zoom === zoomed;
    b.classList.toggle("on", on); b.textContent = on ? "✕" : "⌕";
    b.title = on ? tr("回到全桌", "Back to the whole table") : tr("放大這一區", "Zoom to this section");
  });
}

function buildTable() {
  const app = $("#app");
  app.innerHTML = `
    <div class="tt-bar">
      <span class="brand">${icon("nb-bloom")}${tr("彼岸花渡・桌面", "Netherbloom · Table")}</span>
      <span class="muted">${esc(soulName(S.soul))}・${tr(D.LEVELS[S.level].zh, D.LEVELS[S.level].en)}・${S.players}${tr(" 人", "p")}</span>
      <span id="tt-code" class="muted"></span>
      <span id="tt-watch" class="watchbadge hidden"></span>
      <button id="tt-switch" class="hidden" title="${tr("看其他正在進行的線上桌", "Watch another live table")}">${tr("切換牌桌", "Switch table")}</button>
      <span class="sp"></span>
      <span id="tt-vchips" class="vchips"></span>
      <button id="tt-mic" class="hidden" title="${tr("開或關你的麥克風（同桌的人都聽得到）", "Switch your microphone on or off (everyone at the table hears you)")}"></button>
      <button id="tt-sound" class="hidden" title="${tr("聽或不聽其他人的聲音", "Hear the others, or not")}"></button>
      <div id="tt-seats" class="seats"></div>
      <label class="switch${isAdmin ? "" : " hidden"}" id="tt-hintsw"><input type="checkbox" id="tt-hints"> <span>${tr("下一步提示", "Next-step hints")}</span></label>
      <button id="tt-auto" class="${isAdmin ? "" : "hidden"}" title="${tr("照規則書的準備步驟自動擺好牌桌（有動畫）", "Set the table up by the rulebook's steps, animated")}">${tr("自動準備", "Auto Setup")}</button>
      <button id="tt-endturn" class="endturn" title="${tr("行動都做完後按這裡：依規則執行回合結束（亡魂行動、迷霧、清除、補牌、交出船槳）；需要選擇時會詢問。每位玩家都可以按。", "Press when the actions are done: it carries out the end of the turn by the rules (the soul's action, the mist, clearing, drawing up, passing the oar), asking whenever there is a choice. Any player may press it.")}">${tr("自動結算回合", "Auto End Turn")}</button>
      <button id="tt-undo" title="Ctrl+Z">${tr("回復上一步", "Undo")}</button>
      <button id="tt-redo" title="Ctrl+Y">${tr("取消回復", "Redo")}</button>
      <button id="tt-fit">${tr("全桌", "Fit")}</button>
      <button id="tt-rules">${tr("規則書", "Rulebook")}</button>
      <button id="tt-aid">${tr("玩家輔助卡", "Player Aid")}</button>
      <button id="tt-log" class="${isAdmin ? "" : "hidden"}">${tr("紀錄", "Log")}</button>
      <button id="tt-menu">${tr("選單", "Menu")}</button>
      <span class="tt-sep"></span>
      <a href="/admin" id="tt-dash" class="${isAdmin ? "" : "hidden"}"><button type="button" tabindex="-1">${tr("後台", "Dashboard")}</button></a>
      <button id="tt-lang">${LANG === "zh" ? "English" : "中文"}</button>
      <a href="/api/logout"><button type="button" tabindex="-1">${tr("登出", "Sign out")}</button></a>
    </div>
    <div class="tt-view" id="tt-view"><div class="tt-world" id="tt-world" style="width:${WORLD.w}px;height:${WORLD.h}px">
      <div class="felt" style="left:${BOUNDS.x}px;top:${BOUNDS.y}px;width:${BOUNDS.w}px;height:${BOUNDS.h}px"></div><div id="tt-boards"></div><div id="tt-items"></div></div></div>
    <div class="tt-hand" id="tt-hand">
      <section class="my-hand" id="tt-myhand"><div class="hand-title"></div><div class="hand-cards"></div></section>
    </div>
    <aside class="tt-hint hidden" id="tt-hint"></aside>
    <aside class="tt-drawer hidden" id="tt-drawer"></aside>
    <div class="tt-menu hidden" id="tt-ctx"></div>
    <div class="tt-cover hidden" id="tt-cover"></div>
    <div class="tt-modal hidden" id="tt-modal"></div>`;
  document.body.classList.add("on-table");
  elWorld = $("#tt-world"); elTable = $("#tt-items"); elHand = $("#tt-hand"); elHint = $("#tt-hint"); elMenu = $("#tt-ctx"); elSeats = $("#tt-seats");
  for (const k in els) delete els[k];
  for (const k in stackEls) delete stackEls[k];
  document.body.classList.toggle("solo-hand", S.players === 1);
  layoutWorld(S.players, ME);
  buildSnaps();
  $("#tt-world").style.width = WORLD.w + "px"; $("#tt-world").style.height = WORLD.h + "px";
  // a game that has not started writing its Book opens on the prologue
  lastChapter = S.chapter;
  bookView = !S.chapter && !Object.values(S.items).some(it => it.pg !== undefined) ? -1 : S.chapter;
  $("#tt-boards").innerHTML = boardsHtml();
  placeBoards();
  bindTable();
  if (mode !== "local") announceVoice();
  let hintsOn = false;
  try { hintsOn = isAdmin && localStorage.getItem("nb-hints") === "1"; } catch { /* */ }
  $("#tt-hints").checked = hintsOn;
  setHints(hintsOn, false);
  render();
}
// the hints are a narrow column docked on the right of the screen; the table and the hand make room for it
function setHints(on, save = true) {
  if (save) try { localStorage.setItem("nb-hints", on ? "1" : "0"); } catch { /* */ }
  $("#app").classList.toggle("hints-on", on);
  elHint.classList.toggle("hidden", !on);
  fit();
  renderHint();
  focusRegions();
}

// ---------------------------------------------------------------- render
function render() {
  if (!S) return;
  // items on the table
  const seen = new Set();
  for (const id in S.items) {
    if (S.where[id] !== "t") continue;
    const it = S.items[id];
    seen.add(id);
    let el = els[id];
    if (!el) { el = document.createElement("div"); elTable.appendChild(el); els[id] = el; }
    if (el.dataset.id !== id) { el.dataset.id = id; delete el.dataset.aid; el._sig = ""; }   // it may have just left a front
    const hidden = false;
    const sig = `${it.ck || it.tk}|${it.face}|${LANG}|${it.tuck || ""}`;
    if (el._sig !== sig) {
      const r = it.tuck ? tuckHtml(it) : itemHtml(it, hidden);
      el.className = "piece " + r.cls; el.innerHTML = r.html; el.title = r.title; el._sig = sig;
    }
    el.style.display = it.pg !== undefined && it.pg !== bookView ? "none" : "";
    const [w, hgt] = pieceSize(it);
    el.style.width = w + "px"; el.style.height = hgt + "px";
    el.style.transform = tAt(it.x, it.y, w, hgt, it.rot);
    el.style.zIndex = it.tuck ? 1 : it.kind === "tile" ? 2 + (it.z % 1000) : it.kind === "card" ? 1000 + it.z : 3000 + it.z;
    // a card in the Play area shows who played it
    const inPlay = it.by !== undefined && it.x > PLAY.x && it.x < PLAY.x + PLAY.w && it.y > PLAY.y && it.y < PLAY.y + PLAY.h;
    el.dataset.by = inPlay ? (S.names[it.by] || "") : "";
  }
  S.areas ||= S.hands.map(() => []);
  S.areas.forEach((_, q) => {
    const places = areaPlaces(q);
    for (const id of S.areas[q]) {
      const it = S.items[id], pos = places[id];
      if (!it || !pos) continue;
      seen.add(id);
      let el = els[id];
      if (!el) { el = document.createElement("div"); elTable.appendChild(el); els[id] = el; }
      delete el.dataset.id; el.dataset.aid = id;
      const sig = `${it.ck || it.tk}|${it.face}|${q === ME}|${LANG}`;
      if (el._sig !== sig) {
        const r = itemHtml(it);
        el.className = `piece inmat ${r.cls}${q === ME ? "" : " locked"}`; el.innerHTML = r.html;
        el.title = r.title; el._sig = sig;
      }
      const w = it.kind === "card" ? CW : TK, hgt = it.kind === "card" ? CH : TK;
      el.style.width = w + "px"; el.style.height = hgt + "px"; el.style.display = "";
      if (drag?.id !== id) el.style.transform = tAt(pos.x, pos.y, w, hgt, it.rot || 0);
      el.style.zIndex = 1500;
    }
  });
  document.querySelectorAll("[data-fan]").forEach(f => {
    const q = +f.dataset.fan, n = S.hands[q]?.length || 0;
    const sig = `${n}|${LANG}`;
    if (f._sig === sig) return;
    f._sig = sig;
    f.innerHTML = `<div class="fanlab">${tr(`手牌 ${n} 張`, `${n} cards in hand`)}</div>` + Array.from({ length: n }, (_, i) => `<div class="fanback" style="left:${20 + i * Math.min(38, 200 / Math.max(1, n))}px;transform:rotate(${(i - (n - 1) / 2) * 5}deg)"></div>`).join("");
  });
  for (const id in els) if (!seen.has(id)) { els[id].remove(); delete els[id]; }
  // stacks
  for (const sid in S.stacks) {
    const st = S.stacks[sid];
    let el = stackEls[sid];
    if (!el) {
      el = document.createElement("div"); el.className = "stack" + (st.small ? " small" : "") + (st.bin ? " bin" : "");
      el.dataset.stack = sid; elTable.appendChild(el); stackEls[sid] = el;
    }
    const top = st.items[st.items.length - 1];
    const it = top ? S.items[top] : null;
    const tokenBin = st.accepts.startsWith("tok");
    const w = st.big ? st.w * STR.kx : st.w || (tokenBin ? 92 : st.small ? 86 : CW + 8), h = st.big ? st.h * STR.ky : st.h || (tokenBin ? 92 : st.small ? 86 : CH + 8);
    const sc0 = C2D(st.x + (st.big ? st.w : w) / 2, st.y + (st.big ? st.h : h) / 2), sp = { x: sc0.x - w / 2, y: sc0.y - h / 2 };
    el.style.left = sp.x + "px"; el.style.top = sp.y + "px"; el.style.width = w + "px"; el.style.height = h + "px";
    const sig = `${top}|${it?.face}|${st.faceUp}|${st.items.length}|${LANG}`;
    if (el._sig !== sig) {
      let inner = "";
      if (it) {
        const r = itemHtml(it.kind === "card" ? { ...it, face: st.faceUp ? 1 : 0 } : { ...it, face: it.tk === "root" ? 0 : it.face }, !!st.hide);
        if (st.big) {   // the Box: the last thing put in, at its own size, in the middle
          const iw = it.kind === "card" ? CW : it.kind === "tile" ? RIVER.bank - 6 : TK, ih = it.kind === "card" ? CH : iw;
          inner = `<div class="piece ${r.cls}" style="position:absolute;left:${(w - iw) / 2}px;top:${(h - ih) / 2}px;width:${iw}px;height:${ih}px">${r.html}</div>`;
        } else inner = `<div class="piece ${r.cls}" style="position:absolute;left:4px;top:4px;width:${w - 8}px;height:${h - 8}px">${r.html}</div>`;
      }
      el.innerHTML = `${inner}<div class="slabel">${esc(tr(...st.label))}</div><div class="scount">${st.items.length}</div>`;
      el._sig = sig;
    }
  }
  renderTracks();
  renderRiverMarks();
  // hand
  renderHand();
  // seats & counts
  // seats: the public part of each player's area (hand size, title, wave marker, who holds the oar) is shown to all
  S.areas ||= S.hands.map(() => []);
  elSeats.innerHTML = S.names.map((n, i) => {
    const area = S.areas[i].map(id => S.items[id]);
    const mantles = area.filter(it => it.ck?.startsWith("title:")).map(it => cardInfo(it.ck).title);
    const push = area.find(it => it.tk === "wave"), oar = area.some(it => it.tk === "oar");
    const pushTxt = push ? (push.face ? tr("破浪標記可用", "Wave marker ready") : tr("破浪標記已用", "Wave marker used")) : "";
    const tip = [`${tr("手牌", "Hand")} ${S.hands[i].length}`, ...(oar ? [tr("本回合玩家", "whose turn it is")] : []), ...mantles.map(m => tr("稱號：", "Title: ") + m), ...(pushTxt ? [pushTxt] : [])].join(" · ");
    const off = mode !== "local" && S.online && !S.online[i];
    return `<button class="seat${i === ME ? " me" : ""}${off ? " offline" : ""}${oar ? " turn" : ""}" data-seat="${i}" title="${esc(off ? tr("（不在線上）", "(not here) ") + tip : tip)}">${oar ? icon("nb-tok-oar") : ""}${esc(n || tr(`擺渡人 ${i + 1}`, `Ferryman ${i + 1}`))} <b>${S.hands[i].length}</b>${mantles.map(m => `<i class="mbadge">${esc(m)}</i>`).join("")}${push && !push.face ? `<i class="pushused" title="${esc(pushTxt)}">${icon("nb-tok-push")}</i>` : ""}</button>`;
  }).join("");
  renderBook();
  renderHint();
  renderOnline();
}
// Next-step hints, Auto Setup and the Log are the superadmin's tools, whether playing or watching. Auto End Turn is everyone's.
function adminTools() {
  for (const id of ["tt-hintsw", "tt-auto", "tt-log"]) $("#" + id)?.classList.toggle("hidden", !isAdmin);
  if (!isAdmin && $("#tt-hints")?.checked) { $("#tt-hints").checked = false; setHints(false, false); }
}
// the watching badge, the voice buttons and who is talking (re-drawn whenever voice changes, too)
function renderOnline() {
  if (!onTable()) return;
  const online = mode !== "local";
  const wb = $("#tt-watch");
  wb.classList.toggle("hidden", !WATCH && !(watchHost && !WATCH));
  wb.textContent = WATCH ? tr(`觀戰中・從 ${S.names[ME] || ""} 的視角`, `Watching · from ${S.names[ME] || ""}'s side`) : tr(`代打 ${S.names[ME] || ""}`, `Playing for ${S.names[ME] || ""}`);
  $("#tt-switch").classList.toggle("hidden", !(WATCH && mode === "guest" && isAdmin));
  adminTools();
  const held = autoRunning || !!lockedBy();
  $("#tt-auto").disabled = $("#tt-endturn").disabled = $("#tt-undo").disabled = $("#tt-redo").disabled = WATCH || held;
  $("#tt-endturn").classList.toggle("hidden", WATCH);
  $("#tt-endturn").textContent = held ? tr(`${lockedBy()?.name || ""} 結算中…`, "Settling…") : tr("自動結算回合", "Auto End Turn");
  const mb = $("#tt-mic"), sb = $("#tt-sound"), live = online && !!voice?.joined;
  mb.classList.toggle("hidden", !live); sb.classList.toggle("hidden", !live);
  mb.classList.toggle("on", !!voice?.micOn);
  mb.textContent = voice?.micOn ? tr("🎙 麥克風開", "🎙 Mic on") : tr("🎙 麥克風關", "🎙 Mic off");
  sb.classList.toggle("off", voice ? !voice.hearing : false);
  sb.textContent = voice && !voice.hearing ? tr("🔇 聲音關", "🔇 Sound off") : tr("🔊 聲音開", "🔊 Sound on");
  const members = voice ? voice.members() : [];
  document.querySelectorAll("#tt-seats [data-seat]").forEach(b => {
    const m = members.find(x => x.seat === +b.dataset.seat);
    b.classList.toggle("micon", !!m?.mic); b.classList.toggle("talking", !!m?.mic && voice.speaking(m.id));
  });
  // the people at the table without a seat (watchers), with their microphones
  $("#tt-vchips").innerHTML = members.filter(m => m.seat < 0).map(m => `<span class="vchip${m.mic && voice.speaking(m.id) ? " talking" : ""}" title="${esc(tr("觀戰者", "Watcher"))}">👁 ${esc(m.name)} ${m.mic ? "🎙" : "🔇"}</span>`).join("");
}

// ---------------------------------------------------------------- slider tracks
const TRACK_ICON = { crack: ["nb-fracture", "crack"], forgot: ["nb-oblivion", "forgotm"] };
const trackMax = id => (id === "crack" ? 4 : KNOTS);
const trackSnap = (id, v) => snapById[id.startsWith("knot") ? `${id}_${v}` : `${id}${v}`];
const trackName = id => (id === "crack" ? tr("裂痕", "Cracks") : id === "forgot" ? tr("遺忘", "Forgotten") : tr(`${D.THREADS[+id.slice(-1)].zh}的結`, `${D.THREADS[+id.slice(-1)].en} knots`));
const markerEls = {};
function renderTracks() {
  // the forgotten marker is not pushed by hand: it always stands on the number of cards in the forgotten pile
  const vals = { ...S.tracks, forgot: Math.min(FORGOT_MAX, S.stacks.forgot.items.length) };
  for (const id in vals) {
    let el = markerEls[id];
    if (!el || !el.isConnected) {
      el = document.createElement("div");
      const [ic, cls] = TRACK_ICON[id] || ["nb-knot", `knotm th${id.slice(-1)}`];
      el.className = `piece tk tmarker ${cls}`; el.dataset.track = id; el.innerHTML = icon(ic);
      elTable.appendChild(el); markerEls[id] = el;
    }
    if (drag?.track === id) continue;
    const sn = trackSnap(id, vals[id]);
    if (!sn) continue;
    const sz = id === "forgot" ? 32 : 44;
    el.title = `${trackName(id)}：${vals[id]}`;
    el.style.width = el.style.height = sz + "px";
    el.style.transform = tAt(sn.x + sn.w / 2, sn.y + sn.h / 2, sz, sz);
    el.style.zIndex = 8000;
  }
}
// what the river shows by itself: the gates (open once the key memory is written), the fog on space 1, and the mist
// effects that last until the next mist step
function renderRiverMarks() {
  document.querySelectorAll("[data-gate]").forEach(g => { const ch = +g.dataset.gate; g.classList.toggle("open", S.passed[ch] || gateOpen(ch)); });
  const B = boardOf();
  for (const sd of ["L", "R"]) document.querySelector(`[data-bank="1${sd}"]`)?.classList.toggle("fogged", B.bank(1, sd).fog);
  elWorld.dataset.ch = S.chapter;
  const e = $("#tt-effect"), f = S.effect || {};
  if (e) e.innerHTML = [f.lights && tr("<b>熄燈</b>：直到下一次迷霧步驟，不能把記憶寫進書中。", "<b>Lights Out</b>: until the next mist step, no memory can be written into the Book."), f.blind && tr("<b>濃霧蔽眼</b>：直到下一次迷霧步驟，所有稱號都不能使用。", "<b>Blinding Fog</b>: until the next mist step, no title can be used."),
    f.thunder && tr("<b>遠方雷聲</b>：下一次迷霧步驟，再翻開 1 張迷霧牌一起執行。", "<b>Distant Thunder</b>: at the next mist step, reveal 1 more mist card and do both.")].filter(Boolean).map(x => `<div>${x}</div>`).join("");
}
function setTrack(id, v) {
  v = Math.max(0, Math.min(trackMax(id), v));
  if (S.tracks[id] === v) return render();
  const old = S.tracks[id];
  commit(tr(`${who()}：${trackName(id)} ${old} → ${v}`, `${who()}: ${trackName(id)} ${old} → ${v}`), () => { S.tracks[id] = v; });
  if (id.startsWith("knot") && v === KNOTS) { const t = +id.slice(-1); toast(tr(`第 7 個結：把結標記放回 0，執行懲罰「${D.PENALTY[t][S.chapter][0]}」。`, `The 7th knot: put the marker back to 0 and carry out the penalty: ${D.PENALTY[t][S.chapter][1]}.`)); }
}
function nearestTrackValue(id, pt) {
  let best = 0, bd = 1e9;
  for (let v = 0; v <= trackMax(id); v++) {
    const sn = trackSnap(id, v);
    if (!sn) continue;
    const d = Math.hypot(pt.x - (sn.x + sn.w / 2), pt.y - (sn.y + sn.h / 2));
    if (d < bd) { bd = d; best = v; }
  }
  return best;
}

// my column: dotted slots show what goes where. Cards are shown a little larger than on the table (HCW x HCH).
const HCW = Math.round(CW * 1.05), HCH = Math.round(CH * 1.05);
function renderHand() {
  const phone = window.innerWidth <= 760;
  const cardHtml = (it, attr) => {
    const r = itemHtml({ ...it, face: 1 });
    return `<div class="piece hcard ${r.cls}" ${attr}="${it.id}" title="${esc(r.title)}" style="width:${HCW}px;height:${HCH}px">${r.html}</div>`;
  };
  // my hand: three dotted card slots, one under the other; more than three cards overlap so every top line shows
  const list = S.hands[ME] || [];
  elHand.querySelector(".my-hand .hand-title").innerHTML = WATCH ? `${tr(`${esc(S.names[ME] || "")} 的手牌`, `${esc(S.names[ME] || "")}'s hand`)} · ${list.length}<small>${tr("觀戰中：點上方的座位換成別人的視角。", "Watching: press a seat above to see from another player's side.")}</small>` : `${tr("我的手牌", "My hand")} · ${list.length}<small>${tr("拖到桌上打出；拖回這裡收回。右鍵看更多動作。", "Drag to the table to play; drag back to keep. Right-click for more.")}</small>`;
  const box = elHand.querySelector(".hand-cards");
  if (phone) {
    box.innerHTML = list.map(id => cardHtml(S.items[id], "data-hid")).join("") || `<div class="muted empty">${tr("（沒有手牌）", "(no cards)")}</div>`;
    return;
  }
  const gap = 8, H = 3 * HCH + 2 * gap, cols = list.length > 3 ? 2 : 1;
  const perCol = Math.ceil(list.length / cols) || 1;
  const step = perCol <= 3 ? HCH + gap : (H - HCH) / (perCol - 1);
  box.innerHTML = `<div class="hslots" style="height:${H}px;width:${cols * HCW + (cols - 1) * gap}px">
      ${[0, 1, 2].flatMap(i => Array.from({ length: cols }, (_, c) => `<div class="hslot" style="left:${c * (HCW + gap)}px;top:${i * (HCH + gap)}px;width:${HCW}px;height:${HCH}px"><span class="slab">${tr("手牌", "Card")}</span></div>`)).join("")}
      ${list.map((id, i) => { const c = Math.floor(i / perCol), r = i % perCol;
        return `<div class="hpos" data-col="${c}" style="left:${c * (HCW + gap)}px;top:${Math.round(r * step)}px;z-index:${10 + i}">${cardHtml(S.items[id], "data-hid")}</div>`; }).join("")}
    </div>`;
}

// ---------------------------------------------------------------- changes
function commit(msg, fn) {
  if (WATCH) return watchToast();
  if (busy()) return busyToast();
  hist.push(JSON.stringify(S));
  if (hist.length > 80) hist.shift();
  fut = [];
  fn();
  S.rev++;
  if (msg) { S.log.push({ t: Date.now(), who: ME, m: msg }); if (S.log.length > 120) S.log.shift(); }
  changed();
}
function changed() { saveLocal(); render(); sync(); }
function undo() { if (WATCH || !hist.length) return; if (busy()) return busyToast(); fut.push(JSON.stringify(S)); S = JSON.parse(hist.pop()); delete S.auto; S.rev = Date.now(); changed(); toast(tr("已回復上一步", "Undone")); }
function redo() { if (WATCH || !fut.length) return; if (busy()) return busyToast(); hist.push(JSON.stringify(S)); S = JSON.parse(fut.pop()); delete S.auto; S.rev = Date.now(); changed(); }

function detach(id) {
  settle(S.items[id], null);
  const w = S.where[id];
  if (!w) return;
  if (w.startsWith("s:")) { const st = S.stacks[w.slice(2)]; st.items = st.items.filter(x => x !== id); }
  if (w.startsWith("h:")) { const h = S.hands[+w.slice(2)]; S.hands[+w.slice(2)] = h.filter(x => x !== id); }
  if (w.startsWith("a:")) { const a = S.areas[+w.slice(2)]; S.areas[+w.slice(2)] = a.filter(x => x !== id); }
  S.where[id] = null;
}
function toTable(id, x, y) { detach(id); const it = S.items[id]; it.x = x; it.y = y; it.z = ++S.z; S.where[id] = "t"; }
function toStack(id, sid, bottom = false) {
  detach(id);
  const st = S.stacks[sid], it = S.items[id];
  if (st.bin && it.tk === "root") it.face = 0;   // a flower put back in the supply is just a root token again
  it.rot = 0;
  bottom ? st.items.unshift(id) : st.items.push(id); S.where[id] = "s:" + sid;
}
function toHand(id, seat) { detach(id); S.hands[seat].push(id); S.where[id] = "h:" + seat; const it = S.items[id]; it.rot = 0; }
// into a player's own area (Hold Fast and Shield remember the turn they were placed)
function toArea(id, seat) {
  const it = S.items[id];
  detach(id); S.areas[seat].push(id); S.where[id] = "a:" + seat; it.rot = 0;
  if (it.tk === "hold" || it.tk === "shield") it.t = S.turn;
}
const nameOf = id => { const it = S.items[id]; return it.kind === "card" ? (it.face ? cardInfo(it.ck).title : tr("一張牌", "a card")) : itemHtml(it).title; };
const who = () => S.names[ME] || tr(`擺渡人 ${ME + 1}`, `Ferryman ${ME + 1}`);

// ---------------------------------------------------------------- interaction
let drag = null;
// the world is drawn turned by view.r around its centre, so a seat on any side can sit at the bottom of the screen
const viewMatrix = () => new DOMMatrix().translate(view.x, view.y).scale(view.s).translate(WORLD.w / 2, WORLD.h / 2).rotate(view.r).translate(-WORLD.w / 2, -WORLD.h / 2);
function worldPt(e) {
  const r = $("#tt-view").getBoundingClientRect();
  const q = viewMatrix().inverse().transformPoint(new DOMPoint(e.clientX - r.left, e.clientY - r.top));
  return D2C(q.x, q.y);
}
function applyView() { elWorld.style.transform = viewMatrix().toString(); }
// a new stretch: draw the boards again for it, then everything on them
function applyStretch() {
  $("#tt-boards").innerHTML = boardsHtml();
  placeBoards();
  if (S) render();
}
// The right-hand column (my area and hand) takes whatever width the board does not need, so the board always fills
// the space between the top bar and the bottom of the window (or the hint strip). At least three cards across.
function sizeColumn() { /* the column has a fixed width in the stylesheet: one card plus the menu beside it */ }
function fit() {
  sizeColumn();
  const r = $("#tt-view").getBoundingClientRect();
  view.r = 0;   // everyone sees the same fixed table
  // the boards stretch to fill the window: the scale that fits them, then the gaps take the rest
  const pad = 0.985, sc = Math.min(r.width / FITB.w, r.height / FITB.h) * pad;
  const ex = Math.max(0, r.width * pad / sc - FITB.w), ey = Math.max(0, r.height * pad / sc - FITB.h);
  const kx = Math.round((1 + ex / (MX1 - MX0)) * 1000) / 1000, ky = Math.round((1 + ey / (MY1 - MY0)) * 1000) / 1000;
  if (kx !== STR.kx || ky !== STR.ky) { STR.kx = kx; STR.ky = ky; applyStretch(); }
  const W = FITB.w + ex, H = FITB.h + ey;
  view.s = sc;
  view.x = r.width / 2 - (FITB.x + W / 2) * view.s; view.y = r.height / 2 - (FITB.y + H / 2) * view.s;
  applyView();
  zoomed = null; markZoom();
}

function bindTable() {
  const v = $("#tt-view");
  v.addEventListener("wheel", e => {
    const pr = e.target.closest?.(".prologue");   // a prologue too long for the page scrolls sideways under the wheel; the table does not zoom
    if (pr && pr.scrollWidth > pr.clientWidth + 1) { e.preventDefault(); pr.scrollLeft += e.deltaY + e.deltaX; return; }
    e.preventDefault();
    const r = v.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    const k = Math.exp(-e.deltaY * 0.0015);
    const ns = Math.min(2.5, Math.max(0.06, view.s * k));
    view.x = mx - (mx - view.x) * ns / view.s; view.y = my - (my - view.y) * ns / view.s; view.s = ns;
    applyView();
  }, { passive: false });
  v.addEventListener("pointerdown", onDown);
  v.addEventListener("click", e => { const z = e.target.closest(".zoombtn"); if (z) { e.stopPropagation(); zoomed === z.dataset.zoom ? fit() : zoomTo(z.dataset.zoom); } });
  if (!bindTable.once) {   // the window outlives every table: listen to it only once
    bindTable.once = true;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }
  v.addEventListener("dblclick", e => {
    const a = e.target.closest(".piece[data-aid]");
    if (a) return flipInArea(a.dataset.aid);
    const p = e.target.closest(".piece[data-id]");
    if (p) flip(p.dataset.id);
    const s = e.target.closest(".stack");
    if (s && !p) drawToHand(s.dataset.stack);
  });
  v.addEventListener("contextmenu", e => { e.preventDefault(); openMenu(e); });
  elHand.addEventListener("pointerdown", e => {
    if (WATCH) return;
    const c = e.target.closest("[data-hid],[data-aid]");
    if (!c || e.button !== 0) return;
    if (busy()) return busyToast();
    e.preventDefault();
    drag = c.dataset.hid ? { pending: true, id: c.dataset.hid, from: "hand", sx: e.clientX, sy: e.clientY }
      : { pending: true, id: c.dataset.aid, from: "area", sx: e.clientX, sy: e.clientY };
  });
  // double-click in my area: turn a title sideways or upright, flip the wave marker
  elHand.addEventListener("dblclick", e => { const c = e.target.closest("[data-aid]"); if (c) flipInArea(c.dataset.aid); });
  elHand.addEventListener("contextmenu", e => { e.preventDefault(); openMenu(e); });
  $("#tt-undo").onclick = undo; $("#tt-redo").onclick = redo; $("#tt-fit").onclick = fit;
  $("#tt-rules").onclick = () => openDrawer(S?.players === 1 ? "solo" : "rules");
  $("#tt-aid").onclick = () => openDrawer("aid");
  $("#tt-log").onclick = () => { if (isAdmin) openDrawer("log"); };
  $("#tt-menu").onclick = () => {
    if (mode !== "local" && !WATCH && !confirm(tr("離開這張線上桌？其他人會和你斷線。", "Leave this online table? The others lose their link to you."))) return;
    showMenuScreen();
  };
  $("#tt-hints").onchange = e => setHints(isAdmin && e.target.checked);
  $("#tt-lang").onclick = toggleLang;
  $("#tt-auto").onclick = () => { if (isAdmin) autoSetup(); };
  $("#tt-endturn").onclick = autoEndTurn;
  $("#tt-mic").onclick = toggleMic;
  $("#tt-sound").onclick = () => { if (voice) { voice.setHearing(!voice.hearing); renderOnline(); } };
  $("#tt-switch").onclick = liveTablesModal;
  elSeats.onclick = e => {
    const b = e.target.closest("[data-seat]");
    if (!b) return;
    const n = +b.dataset.seat;
    if (mode === "local") return switchSeat(n);
    if (watchHost && !WATCH && n === ME) {   // stop standing in for this seat
      WATCH = true; buildTable(); toast(tr("回到觀戰。", "Back to watching.")); return;
    }
    if (!WATCH) return;
    if (watchHost && S.online && !S.online[n] && confirm(tr(`${S.names[n]} 不在線上。要代為進行這個座位嗎？對方回來時會自動交還。`, `${S.names[n]} is not here. Play this seat for them? It goes back to them when they return.`))) {
      WATCH = false; ME = n; buildTable(); toast(tr(`你正在代打 ${S.names[n]}。再按一次自己的座位就回到觀戰。`, `You are playing for ${S.names[n]}. Press your seat again to go back to watching.`)); return;
    }
    ME = n; buildTable();   // watch from that player's side
  };
  window.onkeydown = e => {
    if (!onTable() || e.target.closest("input,textarea,select")) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
    else if (hover && e.key.toLowerCase() === "f") flip(hover);
    else if (hover && e.key.toLowerCase() === "r") rotate(hover);
    else if (e.key === "Escape") closeMenus();
  };
  v.addEventListener("pointerover", e => { const p = e.target.closest(".piece[data-id]"); hover = p ? p.dataset.id : null; });
}
let hover = null;
const onTable = () => !!document.getElementById("tt-world");

// two fingers on a touch screen pinch the view
const touches = new Map();
function pinchStart() {
  const [a, b] = [...touches.values()];
  drag = { pinch: true, d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, s0: view.s, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, vx: view.x, vy: view.y };
}
function onDown(e) {
  if (e.pointerType === "touch") {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2 && (!drag || drag.pan || drag.pending)) { pinchStart(); return; }
  }
  if (e.button !== 0) return;
  if (e.target.closest?.(".prologue")) return;   // reading the prologue (select, scroll) does not pan the table
  closeMenus();
  if (WATCH) {   // a watcher can only look around
    if (e.target.closest("button")) return;
    drag = { pan: true, sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y };
    return;
  }
  const mk = e.target.closest(".tmarker");
  if (busy() && (mk || e.target.closest(".tcell,.stack,.piece"))) return busyToast();
  if (mk?.dataset.track === "forgot") return;
  if (mk) { e.preventDefault(); drag = { track: mk.dataset.track, el: mk }; mk.classList.add("dragging"); return; }
  const tc = e.target.closest(".tcell");
  if (tc) { setTrack(tc.dataset.track, +tc.dataset.val); return; }
  const a = e.target.closest(".piece[data-aid]");
  if (a) {   // an item on a front: only its owner moves it
    if (S.where[a.dataset.aid] !== "a:" + ME) return toast(tr("這是其他玩家面前的東西。", "That is in front of another player."));
    e.preventDefault();
    drag = { pending: true, id: a.dataset.aid, from: "area", sx: e.clientX, sy: e.clientY };
    return;
  }
  const p = e.target.closest(".piece[data-id]");
  if (p) return startDrag(e, p.dataset.id, "table");
  const s = e.target.closest(".stack");
  if (s) {
    const st = S.stacks[s.dataset.stack];
    if (e.shiftKey) { const pt = worldPt(e); drag = { stackMove: st.id, wx: pt.x, wy: pt.y, ox: st.x, oy: st.y, snapshot: JSON.stringify(S) }; return; }
    const top = st.items[st.items.length - 1];
    if (!top) return;
    // the card leaves the pile only once the pointer moves: a click or double-click leaves the pile as it is
    e.preventDefault();
    drag = { pending: true, id: top, from: "stack:" + st.id, sx: e.clientX, sy: e.clientY };
    return;
  }
  if (e.target.closest("button")) return;
  drag = { pan: true, sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y };
}
function startDrag(e, id, from) {
  e.preventDefault();
  const snapshot = JSON.stringify(S);
  const it = S.items[id];
  const pt = worldPt(e);
  if (from !== "table") {
    // lift it out of the stack or hand onto the table under the pointer
    const st = from.startsWith("stack:") ? S.stacks[from.slice(6)] : null;
    if (it.kind === "card") it.face = from === "hand" ? 1 : from === "area" ? it.face : st && st.faceUp ? 1 : 0;
    if (it.kind === "tile" && st) it.face = st.faceUp ? 1 : 0;
    toTable(id, pt.x, pt.y);
    render();
  }
  it.z = ++S.z;
  drag = { id, from, snapshot, S0: S, dx: pt.x - it.x, dy: pt.y - it.y, moved: false, sx: e.clientX, sy: e.clientY };
  els[id]?.classList.add("dragging");
}
function onMove(e) {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!drag) return;
  if (drag.pinch) {
    if (touches.size < 2) return;
    const [a, b] = [...touches.values()];
    const r = $("#tt-view").getBoundingClientRect();
    const ns = Math.min(2.6, Math.max(0.06, drag.s0 * Math.hypot(a.x - b.x, a.y - b.y) / drag.d0));
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    // keep the point under the fingers' first midpoint under their current midpoint
    view.x = mx - r.left - (drag.mx - r.left - drag.vx) * ns / drag.s0;
    view.y = my - r.top - (drag.my - r.top - drag.vy) * ns / drag.s0;
    view.s = ns;
    applyView();
    return;
  }
  if (drag.pending) {
    if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) <= 3) return;
    const { id, from, sx, sy } = drag;
    drag = null;
    startDrag({ clientX: sx, clientY: sy, preventDefault() {} }, id, from);
    drag.moved = true;
  }
  if (drag.track) {
    const v = nearestTrackValue(drag.track, worldPt(e)), sn = trackSnap(drag.track, v);
    drag.val = v;
    drag.el.style.transform = tAt(sn.x + sn.w / 2, sn.y + sn.h / 2, 44, 44);
    return;
  }
  if (drag.pan) { view.x = drag.ox + e.clientX - drag.sx; view.y = drag.oy + e.clientY - drag.sy; applyView(); return; }
  if (drag.stackMove) {
    const st = S.stacks[drag.stackMove];
    const pt = worldPt(e);
    st.x = drag.ox + pt.x - drag.wx; st.y = drag.oy + pt.y - drag.wy;
    const el0 = stackEls[st.id], sw = el0.offsetWidth, sh = el0.offsetHeight, sc0 = C2D(st.x + sw / 2, st.y + sh / 2), sp = { x: sc0.x - sw / 2, y: sc0.y - sh / 2 }; stackEls[st.id].style.left = sp.x + "px"; stackEls[st.id].style.top = sp.y + "px"; return;
  }
  const pt = worldPt(e);
  const it = S.items[drag.id];
  if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 3) drag.moved = true;
  it.x = pt.x - drag.dx; it.y = pt.y - drag.dy;
  const el = els[drag.id];
  if (el) {
    const w = parseFloat(el.style.width), h = parseFloat(el.style.height);
    el.style.transform = tAt(it.x, it.y, w, h, it.rot);
    el.style.zIndex = 9000;
  }
  sendMove(drag, it);
  const over = dockPart(e);
  elHand.querySelector(".my-hand").classList.toggle("drop", over === "hand" && it.kind === "card");
  const mo = over ? -1 : matAt({ x: it.x, y: it.y });
  document.querySelectorAll(".board.mat").forEach(b => b.classList.toggle("dropmat", b.dataset.region === "mat" + mo));
}
// is the pointer over my area or my hand (the dock at the bottom of the screen)?
function dockPart(e) {
  const r = $("#tt-myhand").getBoundingClientRect();
  return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom ? "hand" : null;
}

function onUp(e) {
  touches.delete(e.pointerId);
  if (drag?.pinch) { if (touches.size < 2) drag = null; return; }
  if (!drag) return;
  const d = drag; drag = null;
  elHand.querySelectorAll(".drop").forEach(x => x.classList.remove("drop"));
  document.querySelectorAll(".dropmat").forEach(x => x.classList.remove("dropmat"));
  if (d.pending) return;   // a click on a pile or a hand card moves nothing
  if (d.track) { d.el.classList.remove("dragging"); if (d.val !== undefined) setTrack(d.track, d.val); else render(); return; }
  if (d.pan) return;
  if (d.stackMove && busy()) { if (S.stacks[d.stackMove]) S = JSON.parse(d.snapshot); return render(); }
  if (d.stackMove) { hist.push(d.snapshot); fut = []; S.rev++; changed(); return; }
  if (busy()) {   // someone began settling the turn while this piece was in the air: it goes back
    if (S === d.S0) S = JSON.parse(d.snapshot);
    netSend({ t: "mvend", id: d.id }); render(); return busyToast();
  }
  const it = S.items[d.id];
  els[d.id]?.classList.remove("dragging");
  if (mode !== "local") netSend({ t: "mvend", id: d.id });
  if (!d.moved && d.from === "table") return render();
  hist.push(d.snapshot); if (hist.length > 80) hist.shift(); fut = [];
  let msg = "";
  const part = dockPart(e), mat = part ? -1 : matAt({ x: it.x, y: it.y });
  if (mat >= 0 || (part === "hand" && it.kind !== "card")) {
    const q = mat >= 0 ? mat : ME;
    toArea(d.id, q);
    msg = d.from === "area" && q === ME ? "" : tr(`${who()} 把 ${nameOf(d.id)} 放到${q === ME ? "自己" : ` ${S.names[q]} `}面前`, `${who()} put ${nameOf(d.id)} in front of ${q === ME ? "themselves" : S.names[q]}`);
  } else if (part === "hand") {
    toHand(d.id, ME);
    msg = d.from === "hand" ? "" : tr(`${who()} 拿了 ${nameOf(d.id)} 到手牌`, `${who()} took ${nameOf(d.id)} into hand`);
    if (d.from.startsWith("stack:") && !S.stacks[d.from.slice(6)].faceUp) msg = tr(`${who()} 從${tr(...S.stacks[d.from.slice(6)].label)}抽了 1 張`, `${who()} drew a card from ${tr(...S.stacks[d.from.slice(6)].label)}`);
  } else {
    const pt = { x: it.x, y: it.y };
    const sid = stackAt(pt, it);
    if (sid) {
      toStack(d.id, sid, e.altKey);
      msg = tr(`${who()} 把 ${nameOf(d.id)} 放到${tr(...S.stacks[sid].label)}`, `${who()} put ${nameOf(d.id)} on ${tr(...S.stacks[sid].label)}`);
    } else {
      const sn = snapAt(pt, it);
      if (sn) { it.x = sn.x + sn.w / 2; it.y = sn.y + sn.h / 2; }
      settle(it, sn?.id);
      if (it.tk === "hold" || it.tk === "shield") { it.by = ME; it.t = S.turn; }
      if (it.node === "key") toast(tr("關鍵記憶寫進書中，門打開了：從遺忘堆拿 4 張放進棄牌堆。", "The key memory is written and the gate opens: move 4 cards from the forgotten pile to the discard pile."));
      if (d.from === "hand") msg = tr(`${who()} 打出 ${nameOf(d.id)}`, `${who()} played ${nameOf(d.id)}`);
      else if (d.from === "area") msg = tr(`${who()} 從自己的區域拿出 ${nameOf(d.id)}`, `${who()} took ${nameOf(d.id)} from their area`);
      else if (d.from.startsWith("stack:")) msg = tr(`${who()} 從${tr(...S.stacks[d.from.slice(6)].label)}拿出 ${nameOf(d.id)}`, `${who()} took ${nameOf(d.id)} from ${tr(...S.stacks[d.from.slice(6)].label)}`);
    }
  }
  S.rev++;
  if (msg) { S.log.push({ t: Date.now(), who: ME, m: msg }); if (S.log.length > 120) S.log.shift(); }
  changed();
}
function stackAt(pt, it) {
  for (const sid in S.stacks) {
    const st = S.stacks[sid];
    const tokenBin = st.accepts.startsWith("tok");
    const w = st.w || (tokenBin ? 92 : st.small ? 86 : CW + 8), h = st.h || (tokenBin ? 92 : st.small ? 86 : CH + 8);
    if (pt.x < st.x || pt.x > st.x + w || pt.y < st.y || pt.y > st.y + h) continue;
    if (st.accepts === "any") return sid;
    if (st.accepts === "card" && it.kind === "card") return sid;
    if (st.accepts === "tile" && it.kind === "tile") return sid;
    if (st.accepts === "tok:" + it.tk) return sid;
  }
  return null;
}
function snapAt(pt, it) {
  let best = null, bd = 1e9;
  for (const s of SNAPS) {
    if (!s.accept.includes(it.kind) && !s.accept.includes("tok:" + it.tk) && !s.accept.includes(ckOf(it)[0])) continue;
    if (s.id.startsWith("node") && !s.id.startsWith(`node${bookView}_`)) continue;
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    const d = Math.hypot(pt.x - cx, pt.y - cy);
    const lim = Math.max(s.w, s.h) * 0.7;
    if (d < lim && d < bd) { bd = d; best = s; }
  }
  return best;
}

function flip(id) {
  const it = S.items[id];
  if (!it || S.where[id] !== "t") return;
  if (it.tuck || it.kind === "tok" && !["root", "wave"].includes(it.tk)) return;
  commit(tr(`${who()} 翻轉了 ${nameOf(id)}`, `${who()} flipped ${nameOf(id)}`), () => { it.face = it.face ? 0 : 1; });
}
function flipInArea(id) {
  const it = S.items[id];
  if (!it || S.where[id] !== "a:" + ME) return;
  if (it.ck?.startsWith("title:")) return commit(tr(`${who()} 把稱號「${nameOf(id)}」${it.rot ? "轉正" : "橫放（已使用）"}`, `${who()} turned the ${nameOf(id)} ${it.rot ? "upright" : "sideways (used)"}`), () => { S.items[id].rot = it.rot ? 0 : 90; });
  if (it.kind === "tok" && it.tk !== "wave") return;
  commit(it.tk === "wave" ? tr(`${who()} 的破浪標記${it.face ? "用掉了" : "翻回可用"}`, `${who()} turned their wave marker ${it.face ? "to used" : "back to ready"}`)
    : tr(`${who()} 翻轉了自己區域的 1 張牌`, `${who()} flipped a card in their area`), () => { it.face = it.face ? 0 : 1; });
}
function rotate(id) {
  const it = S.items[id];
  if (!it || S.where[id] !== "t" || it.tuck) return;
  commit(it.kind === "card" ? (it.rot ? tr(`${who()} 把 ${nameOf(id)} 轉正`, `${who()} turned ${nameOf(id)} upright`) : tr(`${who()} 把 ${nameOf(id)} 橫放`, `${who()} turned ${nameOf(id)} sideways`)) : "",
    () => { it.rot = it.rot ? 0 : 90; });
}
function drawToHand(sid, seat = ME) {
  const st = S.stacks[sid];
  if (!st.items.length || !st.accepts.match(/card|any/)) return;
  const top = st.items[st.items.length - 1];
  if (S.items[top].kind !== "card") return;
  commit(tr(`${S.names[seat] || ""} 從${tr(...st.label)}抽了 1 張`, `${S.names[seat] || ""} drew from ${tr(...st.label)}`), () => toHand(top, seat));
}

// ---------------------------------------------------------------- context menu
function openMenu(e) {
  closeMenus();
  if (WATCH) {   // a watcher may still look closer at an open card
    const p = e.target.closest(".piece[data-id],[data-hid]"), it = p && S.items[p.dataset.id || p.dataset.hid];
    if (it && it.kind !== "tok" && (it.face || p.dataset.hid)) lookCloser(it, !!p.dataset.hid);
    return;
  }
  const opts = [];
  const p = e.target.closest(".piece[data-id]");
  const hc = e.target.closest("[data-hid]");
  const ac = e.target.closest("[data-aid]");
  const s = e.target.closest(".stack");
  if (hc) {
    const id = hc.dataset.hid;
    opts.push([tr("正面打出（放到出牌區）", "Play face up (to the Play area)"), () => { S.items[id].face = 1; commit(tr(`${who()} 正面打出 ${nameOf(id)}`, `${who()} played ${nameOf(id)} face up`), () => { const pt = playSpot(); toTable(id, pt.x, pt.y); S.items[id].face = 1; S.items[id].by = ME; }); }]);
    opts.push([tr("背面打出（放到出牌區）", "Play face down (to the Play area)"), () => commit(tr(`${who()} 背面打出 1 張牌`, `${who()} played a card face down`), () => { const pt = playSpot(); toTable(id, pt.x, pt.y); S.items[id].face = 0; S.items[id].by = ME; })]);
    for (let q = 0; q < S.players; q++) if (q !== ME) opts.push([tr(`交給 ${S.names[q]}（換牌）`, `Give to ${S.names[q]} (swap)`), () => commit(tr(`${who()} 交給 ${S.names[q]} 1 張牌`, `${who()} gave ${S.names[q]} a card`), () => toHand(id, q))]);
    opts.push([tr("放到記憶牌庫底", "Put on the bottom of the deck"), () => commit(tr(`${who()} 把 1 張牌放到牌庫底`, `${who()} put a card on the bottom of the deck`), () => toStack(id, "deck", true))]);
    opts.push([tr("放到我的區域", "Put in my area"), () => commit(tr(`${who()} 把 1 張牌放到自己的區域`, `${who()} put a card in their area`), () => toArea(id, ME))]);
    opts.push([tr("放大檢視", "Look closer"), () => lookCloser(S.items[id], true)]);
  } else if (ac && S.where[ac.dataset.aid] !== "a:" + ME) {
    const id = ac.dataset.aid, it = S.items[id];
    if (it.kind === "card") opts.push([tr("放大檢視", "Look closer"), () => lookCloser(it)]);
    else opts.push([tr("這是其他玩家面前的東西", "In front of another player"), null]);
  } else if (ac) {
    const id = ac.dataset.aid, it = S.items[id];
    if (it.kind === "card" || it.tk === "wave") opts.push([it.tk === "wave" ? (it.face ? tr("用掉破浪標記（翻面）", "Use the wave marker (flip)") : tr("破浪標記翻回可用", "Wave marker ready again")) : it.ck?.startsWith("title:") ? (it.rot ? tr("轉正", "Turn upright") : tr("橫放（已使用）", "Turn sideways (used)")) : tr("翻面", "Flip"), () => flipInArea(id)]);
    opts.push([tr("放到桌上", "Place on the table"), () => commit(tr(`${who()} 從自己的區域拿出 ${nameOf(id)}`, `${who()} took ${nameOf(id)} from their area`), () => {
      const pt = centerView(); toTable(id, pt.x, pt.y); })]);
    if (it.kind === "card") opts.push([tr("放進我的手牌", "Take into my hand"), () => commit(tr(`${who()} 把 1 張牌從自己的區域拿回手牌`, `${who()} took a card from their area into hand`), () => toHand(id, ME))]);
    if (it.kind === "card") opts.push([tr("放大檢視", "Look closer"), () => lookCloser(it, true)]);
    opts.push([tr("放回盒中（移出遊戲）", "Return to the box"), () => commit(tr(`${who()} 把 ${nameOf(id)} 移出遊戲`, `${who()} removed ${nameOf(id)}`), () => toStack(id, "box"))]);
  } else if (p) {
    const id = p.dataset.id, it = S.items[id];
    if (!it.tuck && (it.kind !== "tok" || ["root", "wave"].includes(it.tk))) opts.push([it.tk === "root" ? (it.face ? tr("翻回根（F）", "Back to a root (F)") : tr("開花（F）", "Bloom (F)")) : tr("翻面（F）", "Flip (F)"), () => flip(id)]);
    if (it.tuck && isMem(it)) opts.push([tr("放進遺忘堆", "To the forgotten pile"), () => commit(tr(`${who()} 把種下的 ${nameOf(id)} 放進遺忘堆`, `${who()} moved the planted ${nameOf(id)} to the forgotten pile`), () => toStack(id, "forgot"))]);
    if (it.kind === "card" && !it.tuck) {
      opts.push([it.rot ? tr("轉正（R）", "Turn upright (R)") : tr("橫放（R）", "Turn sideways (R)"), () => rotate(id)]);
      if (!it.face && !isKey(it) && ckOf(it)[0] !== "end") opts.push([tr("偷看（只有你看到）", "Peek (only you)"), () => peek(id)]);
      opts.push([tr("放進我的手牌", "Take into my hand"), () => commit(tr(`${who()} 拿了 1 張牌到手牌`, `${who()} took a card`), () => toHand(id, ME))]);
    }
    if ((it.face || isKey(it) || ckOf(it)[0] === "end") && it.kind !== "tok") opts.push([tr("放大檢視", "Look closer"), () => lookCloser(it)]);
    opts.push([tr("放回盒中（移出遊戲）", "Return to the box"), () => commit(tr(`${who()} 把 ${nameOf(id)} 移出遊戲`, `${who()} removed ${nameOf(id)}`), () => toStack(id, "box"))]);
  } else if (s) {
    const sid = s.dataset.stack, st = S.stacks[sid];
    const cards = st.accepts === "card" || st.accepts === "any";
    const topIt = S.items[st.items[st.items.length - 1]];
    if (topIt && topIt.kind !== "tok" && (topIt.kind === "card" ? st.faceUp : topIt.face)) opts.push([tr("放大檢視頂牌", "Look closer at the top card"), () => lookCloser(topIt, topIt.kind === "card")]);
    if (cards && st.items.length) {
      opts.push([tr("抽 1 張到手牌", "Draw 1 into my hand"), () => drawToHand(sid)]);
      opts.push([tr("翻開頂牌放到桌上", "Turn the top card onto the table"), () => commit(tr(`${who()} 翻開${tr(...st.label)}的頂牌`, `${who()} turned the top of ${tr(...st.label)}`), () => {
        const top = st.items[st.items.length - 1];
        // a mist card goes to the "Mist ahead" slot, a key memory to its chapter's slot; anything else to the middle of the view, clear of other piles
        // (a key memory or an ending comes out with its condition side up)
        if (/^mist\d$/.test(sid)) return putAt(top, "mistfront", 1);
        if (/^keys\d$/.test(sid)) return putAt(top, "key" + sid.slice(4), 0);
        const pt = playSpot();
        toTable(top, pt.x, pt.y); S.items[top].face = st.hide ? 0 : 1;
      })]);
      opts.push([tr("每人發 1 張", "Deal 1 to each player"), () => commit(tr(`${who()} 從${tr(...st.label)}每人發 1 張`, `${who()} dealt 1 card each`), () => { for (let q = 0; q < S.players; q++) { const top = st.items[st.items.length - 1]; if (top) toHand(top, q); } })]);
    }
    if (st.pool !== undefined && st.items.length) opts.push([tr(`擺滿第${"一二三"[st.pool]}河段的河岸（含特殊板塊，霧面朝上）`, `Fill section ${st.pool + 1}'s banks (with its special tiles, fog side up)`), () => fillReach(st.pool)]);
    if (sid === "bin_wave" && st.items.length >= S.players) opts.push([tr("每人 1 個到各自的區域", "One to each player's area"), () => commit(tr(`${who()} 發給每人 1 個破浪標記`, `${who()} gave everyone a wave marker`), () => { for (let q = 0; q < S.players; q++) toArea(st.items[st.items.length - 1], q); })]);
    if (st.items.length > 1) opts.push([tr("洗牌", "Shuffle"), () => { commit(tr(`${who()} 洗了${tr(...st.label)}`, `${who()} shuffled ${tr(...st.label)}`), () => shuffle(st.items)); shuffleAnim(sid); }]);
    if (st.items.length) opts.push([tr("整疊放到…", "Put the whole pile on…"), () => movePile(sid)]);
    if (st.items.length) opts.push([tr("查看與搜尋", "Look through / search"), () => searchStack(sid)]);
    if (cards) opts.push([st.faceUp ? tr("整疊翻成面朝下", "Turn the pile face down") : tr("整疊翻成面朝上", "Turn the pile face up"), () => commit("", () => { st.faceUp = !st.faceUp; })]);
    opts.push([tr("移動整疊：按住 Shift 拖曳", "Move the pile: Shift + drag"), null]);
  } else {
    opts.push([tr("全桌檢視", "Fit the table"), fit]);
  }
  elMenu.innerHTML = opts.map(([t, f], i) => `<button data-i="${i}"${f ? "" : " disabled"}>${esc(t)}</button>`).join("");
  elMenu.classList.remove("hidden");
  const anchor = (hc || ac || p || s)?.getBoundingClientRect();
  const mw = elMenu.offsetWidth, mh = elMenu.offsetHeight;
  const leftSide = hc?.closest('.hpos[data-col="1"]');   // a card in the hand's right-hand column: the menu opens on its left
  let x = anchor ? (leftSide ? anchor.left - mw : anchor.right) : e.clientX, y = anchor ? anchor.top : e.clientY;
  // keep it on the screen: if it would run off the right edge, open it leftwards from the same corner
  if (x + mw > window.innerWidth - 4) x = Math.max(4, (anchor ? anchor.right : x) - mw);
  if (x < 4) x = 4;
  if (y + mh > window.innerHeight - 4) y = Math.max(4, window.innerHeight - 4 - mh);
  elMenu.style.left = x + "px"; elMenu.style.top = Math.max(4, y) + "px";
  elMenu.onclick = ev => { const b = ev.target.closest("[data-i]"); if (!b) return; closeMenus(); opts[+b.dataset.i][1]?.(); };
}
const closeMenus = () => elMenu?.classList.add("hidden");
document.addEventListener("pointerdown", e => { if (elMenu && !elMenu.classList.contains("hidden") && !e.target.closest("#tt-ctx")) closeMenus(); }, true);
const centerView = () => { const r = $("#tt-view").getBoundingClientRect(); return worldPt({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }); };

const closeModal = () => $("#tt-modal")?.classList.add("hidden");
function modal(html, onClick) {
  const m = $("#tt-modal");
  m.innerHTML = `<div class="mbox"><button class="mclose">✕</button>${html}</div>`;
  m.classList.remove("hidden");
  m.onclick = e => { if (e.target === m || e.target.closest(".mclose")) { m.classList.add("hidden"); return; } onClick?.(e, () => m.classList.add("hidden")); };
}
function peek(id) {
  const r = itemHtml({ ...S.items[id], face: 1 });
  modal(`<h3>${tr("偷看（其他人看不到）", "Peek (others cannot see)")}</h3><div class="piece big ${r.cls}">${r.html}</div>`);
}
// a card (or a face-up tile) at a size that is easy to read; faceUp: show its face even if it lies face down (my own)
function lookCloser(it, faceUp = false) {
  const r = itemHtml(faceUp ? { ...it, face: 1 } : it);
  modal(`<div class="piece big ${r.cls}">${r.html}</div>`);
}
function searchStack(sid) {
  const st = S.stacks[sid];
  const seeFaces = st.faceUp || st.bin || st.accepts !== "card";
  const list = [...st.items].reverse();
  modal(`<h3>${esc(tr(...st.label))}（${st.items.length}）</h3>
    <p class="muted">${seeFaces ? tr("點一張：拿到手牌（牌）或放到桌上。頂端在最左邊。", "Click one to take it (cards go to your hand). The top is on the left.") : tr("這疊面朝下：搜尋會看到牌面。只在規則允許時使用（例如收割者）。", "This pile is face down: searching shows the faces. Use it only when a rule lets you (e.g. the Reaper).")}</p>
    <div class="slist">${list.map(id => { const it = S.items[id]; const r = itemHtml({ ...it, face: 1 }); return `<div class="piece ${r.cls}" data-pick="${id}" style="width:${CW * 1.2}px;height:${(it.kind === "card" ? CH : CW) * 1.2}px">${r.html}</div>`; }).join("")}</div>`,
  (e, close) => {
    const c = e.target.closest("[data-pick]");
    if (!c) return;
    const id = c.dataset.pick, it = S.items[id];
    close();
    commit(tr(`${who()} 從${tr(...st.label)}拿出 ${it.kind === "card" ? tr("1 張牌", "a card") : nameOf(id)}`, `${who()} took ${nameOf(id)} from ${tr(...st.label)}`), () => {
      if (it.kind === "card") toHand(id, ME);
      else { const pt = { x: st.x + 140, y: st.y + 40 }; toTable(id, pt.x, pt.y); it.face = it.tk === "root" ? 0 : 1; }
    });
  });
}

let autoRunning = false, autoStep = false;
// One player's screen carries out Auto Setup or Auto End Turn for the whole table. While it runs, the shared state names
// that screen (S.auto), and every other screen waits: nobody can move a piece in the middle of a settlement. The running
// screen keeps the mark fresh, so a lost connection frees the table by itself.
const RUN = Math.random().toString(36).slice(2) + Date.now().toString(36);
const LOCK_MS = 40000;
let lockSeen = 0, lockTimer = 0;
const lockedBy = () => (S?.auto && S.auto.id !== RUN && Date.now() - lockSeen < LOCK_MS ? S.auto : null);
const busyToast = () => toast(autoRunning ? tr("正在自動結算，請稍候。", "The turn is being settled: one moment.") : tr(`${lockedBy()?.name || ""} 正在自動結算，請稍候。`, `${lockedBy()?.name || "Someone"} is settling the turn: one moment.`));
const busy = () => (autoRunning ? !autoStep : !!lockedBy());
function seeLock(old) {   // called when a state arrives from another screen
  if (S?.auto && (S.auto.n !== old?.auto?.n || S.auto.id !== old?.auto?.id)) {
    lockSeen = Date.now();
    clearTimeout(lockTimer); lockTimer = setTimeout(() => { if (onTable()) renderOnline(); }, LOCK_MS + 200);
  }
}
function lockTable() {
  autoRunning = true;
  S.auto = { id: RUN, seat: ME, name: S.names[ME] || "", n: 1 }; S.rev++;
  sync(); renderOnline();
  const beat = setInterval(() => { if (S?.auto?.id === RUN) { S.auto.n++; S.rev++; sync(); } }, 12000);
  return () => {
    clearInterval(beat); autoRunning = false;
    if (S?.auto?.id === RUN) { delete S.auto; S.rev++; saveLocal(); sync(); }
    if (onTable()) render();
  };
}
const topOf = sid => S.stacks[sid].items[S.stacks[sid].items.length - 1];
const pause = ms => new Promise(r => setTimeout(r, ms));
let AUTO_MS = 650;   // how long each automatic step is shown

async function autoSetup() {
  if (WATCH) return watchToast();
  if (autoRunning || lockedBy()) return busyToast();
  const fresh = S.stacks.special?.items.length && !Object.values(S.items).some(it => it.kind === "tile" && S.where[it.id] === "t");
  if (!fresh) return toast(tr("自動準備只能用在還沒準備的新牌桌。", "Auto Setup works only on a table that has not been set up."));
  const unlock = lockTable();
  const lv = D.LEVELS[S.level], top = topOf;
  const step = async (msg, fn, shuffled = []) => {
    if (S?.auto?.id !== RUN) throw new Error("lock");
    const old = JSON.parse(JSON.stringify(S));
    autoStep = true;
    try { commit(tr(`自動準備：${msg[0]}`, `Auto Setup: ${msg[1]}`), fn); } finally { autoStep = false; }
    animateChanges(old);
    shuffled.forEach(shuffleAnim);
    await pause(AUTO_MS);
  };
  try {
    for (let r = 0; r < 3; r++) await step([`擺第${"一二三"[r]}河段的河岸板塊`, `lay section ${r + 1}'s bank tiles`], () => laySection(sectionTiles(r)));
    if (S.stacks.special.items.length) await step(["用不到的特殊板塊放回盒中", "the unused special tile into the Box"], () => { for (const id of [...S.stacks.special.items]) toStack(id, "box"); });
    await step(["最初的花、亡魂與霧標記", "the first flowers, the soul and the fog marker"], () => {
      putAt(top("bin_root"), "bank1L", 1); putAt(top("bin_root"), "bank1R", 1);
      putAt(top("bin_soul"), "soul0"); putAt(top("bin_fogm"), "fogm0");
    });
    await step(["洗記憶牌庫", "shuffle the memory deck"], () => shuffle(S.stacks.deck.items), ["deck"]);
    await step(["洗凶霧", "shuffle the Harsh Mist"], () => shuffle(S.stacks.harsh.items), ["harsh"]);
    await step(["每副迷霧加入 2 張凶霧，其餘放回盒中", "2 Harsh Mist into each mist deck, the rest into the Box"], () => {
      for (let r = 0; r < 3; r++) for (let i = 0; i < D.HARSH_PER_DECK; i++) { const h = top("harsh"); S.items[h].deck = r; toStack(h, "mist" + r); }
      for (const id of [...S.stacks.harsh.items]) toStack(id, "box");
    });
    await step(["洗三副迷霧", "shuffle the three mist decks"], () => [0, 1, 2].forEach(r => shuffle(S.stacks["mist" + r].items)), ["mist0", "mist1", "mist2"]);
    await step(["翻開前方的霧", "turn up the mist ahead"], () => putAt(top("mist0"), "mistfront", 1));
    await step(["迴響與黑水標記", "the echo and the black water markers"], () => {
      putAt(top("bin_echo"), "echoS");
      for (let k = 0; k < lv.bw; k++) putAt(top("bin_bw"), `bwsup${k}`);
      for (const id of [...S.stacks.bin_bw.items]) toStack(id, "box");
    });
    await step(["洗每一章的關鍵記憶", "shuffle each chapter's key memories"], () => [0, 1, 2].forEach(c => shuffle(S.stacks["keys" + c].items)), ["keys0", "keys1", "keys2"]);
    await step(["每章抽 1 張關鍵記憶（條件面朝上）", "draw 1 key memory for each chapter (condition side up)"], () => [0, 1, 2].forEach(c => putAt(top("keys" + c), `key${c}`, 0)));
    await step(["排好稱號牌", "lay out the titles"], () => D.TITLES.forEach((m, i) => putAt(S.stacks.titles.items.find(id => S.items[id].ck === "title:" + m.key), `title${i}`, 1)));
    const hand = D.HAND[S.players];
    for (let c = 0; c < hand; c++) await step([`發手牌（第 ${c + 1} 輪）`, `deal the hands (round ${c + 1})`], () => { for (let q = 0; q < S.players; q++) toHand(top("deck"), q); });
    if (lv.wave) await step(["每人 1 個破浪標記", "a wave marker to each player"], () => { for (let q = 0; q < S.players; q++) toArea(top("bin_wave"), q); });
    await step(["船槳給起始玩家", "the oar to the first player"], () => toArea(top("bin_oar"), 0));
    await step(["洗結局卡", "shuffle the endings"], () => shuffle(S.stacks.ending.items), ["ending"]);
    const drawn = S.stacks.ending.items.slice(-lv.endings).reverse();
    let pick = await askAuto(tr("結局卡：大家一起選 1 張", "The ending: choose 1 together"), tr("亡魂抵達彼岸時，卡上的條件要全部達成才獲勝。", "When the soul reaches the far shore, every condition on the card must be met to win."),
      drawn.map(id => { const [, so, k] = ckOf(S.items[id]), e = endingOf(so, k); return `<b>${esc(tr(e.zh, e.en))}</b><br><small>${(LANG === "en" ? e.ce : e.cz).map(esc).join("<br>")}</small>`; }));
    if (pick < 0) pick = 0;
    await step(["選定結局卡，其餘放回盒中", "the ending is chosen; the rest into the Box"], () => {
      putAt(drawn[pick], "endslot", 0);
      for (const id of [...S.stacks.ending.items]) { S.items[id].face = 0; toStack(id, "box"); }
      S.hint = STEPS.findIndex(x => x.phase === "turn");
    });
    toast(tr("準備完成：起始玩家開始第一個回合。", "Set-up done: the first player begins."));
  } catch (e) { if (e.message !== "lock") throw e; } finally { unlock(); }
}

// ---------------------------------------------------------------- reading the table
function boardOf() {
  const on = Object.values(S.items).filter(it => S.where[it.id] === "t");
  const at = (snapId, d = 30) => { const q = snapPos(snapId); return q ? on.filter(it => Math.hypot(it.x - q.x, it.y - q.y) < d) : []; };
  const fogTok = on.find(it => it.tk === "fogm");
  let fm = -1;   // the fog marker's place along the banks: space 1 left = 0, space 1 right = 1, space 2 left = 2 …
  if (fogTok) for (let i = 0; i < 26; i++) if (at(`fogm${(i >> 1) + 1}${i % 2 ? "R" : "L"}`, 20).includes(fogTok)) fm = i;
  const bank = (sp, side) => {
    if (sp < 1 || sp > 13) return { sp, side, idx: -1 };
    const here = at(`bank${sp}${side}`), tile = here.find(it => it.kind === "tile") || null, tok = here.find(it => ["root", "res"].includes(it.tk)) || null;
    const mem = on.find(it => it.tuck === sp + side) || null, idx = (sp - 1) * 2 + (side === "R" ? 1 : 0);
    const planted = tok?.tk === "root", kind = tile?.face ? tile.tk : null;
    // space 1 has no tile: its banks are in the fog once the marker has come that far, until a root is placed there again
    const fog = sp === 1 ? fm >= idx && !planted : !!tile && !tile.face;
    return { sp, side, idx, tile, tok, mem, kind, fog, inFog: fog && fm >= idx, bloom: planted && !!tok.face, root: planted && !tok.face, planted, res: tok?.tk === "res", nores: kind === "field" || kind === "frost" };
  };
  const both = sp => [bank(sp, "L"), bank(sp, "R")];
  const soulTok = on.find(it => it.tk === "soul");
  let soul = null;
  if (soulTok) for (let sp = 0; sp <= 14; sp++) if (at(`soul${sp}`, 45).includes(soulTok)) soul = sp;
  return { on, at, bank, both, fm, fogTok, soulTok, soul, water: sp => at(`water${sp}`, 45).find(it => it.tk === "bw") || null };
}
const bankName = b => tr(`第 ${b.sp} 格${b.side === "L" ? "左岸" : "右岸"}`, `space ${b.sp}, ${b.side === "L" ? "left" : "right"} bank`);
const memLabel = it => { const m = memOf(it); return `${icon(D.THREADS[m.th].icon)}${m.f ? fieldTag(m.f) + " " + quote(tr(m.bz, m.be)) : esc(tr(m.zh, m.en))}`; };

// The chosen ending's two conditions against the table as it stands: true, false, or null where only the players know.
function endingCheck(soul, k) {
  const B = boardOf(), T = [0, 1, 2].map(chapterThread), f = S.facts;
  const pages = [0, 1, 2].map(written), mems = pages.flatMap(w => [w[1], w[2]]).filter(Boolean).map(memOf), all = [...mems, ...pages.map(w => w.key).filter(Boolean).map(memOf)];
  const n = p => all.filter(p).length, th = t => T.filter(x => x === t).length;
  const flowers = B.on.filter(it => it.tk === "root" && it.face).length, waters = [...Array(14).keys()].filter(sp => B.water(sp)).length;
  const forgot = S.stacks.forgot.items.length, cracks = S.tracks.crack, titled = S.areas.some(a => a.some(id => S.items[id].ck?.startsWith("title:")));
  const flds = new Set(all.map(m => m.f).filter(Boolean));
  const E = {
    child: [[T[2] === 0, flowers >= 3], [th(1) >= 2, flowers <= 2], [th(2) >= 2, forgot <= 8], [new Set(T).size === 3, flds.size >= 3], [null, cracks <= 1]],
    garland: [[n(m => m.th === 0) >= 3, n(m => m.f === "Person") >= 2], [T[2] === 1, n(m => m.f === "Feeling") >= 2], [T[0] === 2, flowers >= 2], [n(m => m.th === 0) >= 2 && n(m => m.th === 1) >= 2, flowers >= 1], [null, cracks <= 2]],
    king: [[th(0) >= 2, n(m => m.f === "Deed") >= 2], [th(0) === 0, waters === 0], [T[2] === 2, !titled], [flds.size === 4, titled], [T[2] === 1, f.titleLost ? false : null]],
    bride: [[th(1) === 0, forgot <= 6], [n(m => m.th === 1) >= 3, forgot >= 4], [all.length < 9, mems.filter(m => m.f === "Person").length <= 1], [T[1] !== T[2], f.pulled ? true : null], [T[2] === 1, f.stuck <= 2 ? (f.stuck + f.stuckMarker <= 2 ? true : null) : false]],
    open: [[T[0] === 0, mems.length >= 5], [T[0] === 1, flowers <= 3], [th(0) === 0, forgot >= 5], [n(m => m.th === 0) >= 1 && n(m => m.th === 1) >= 1, th(2) >= 1], [T[2] === 1, titled]],
  };
  return E[soul][+k];
}
// the story as it is written so far, to be read aloud at the end of the game, won or lost
function storyHtml() {
  let h = "";
  for (let ch = 0; ch < 3; ch++) {
    const w = written(ch), page = STORY[S.soul][ch], last = lastThread(ch);
    if (ch > S.chapter && !w[1] && !w[2] && !w.key) break;
    h += `<h4>${chName(ch)}　${esc(tr(...page.t))}</h4><p>${esc(tr(...(page.open.length === 1 ? page.open[0] : page.open[last ?? 2])))}</p>`;
    [0, 1].forEach(i => {
      const m = memOf(w[i + 1]), cell = page.cells[i];
      if (!m) return;
      if (cell.scene) h += `<p>${esc(tr(...cell.scene))}</p>`;
      h += `<p>${fill(tr(...cellLine(ch, i, m).s), m)}</p>`;
    });
    if (w.key) h += `<p>${esc(tr(memOf(w.key).sz, memOf(w.key).se))}</p>`;
    const end = endingLine(ch);
    if (end && (S.passed[ch] || S.over)) h += `<p>${esc(tr(...end))}</p>`;
  }
  return `<div class="storyread">${h}</div>`;
}
function askAuto(title, body, choices) {
  return new Promise(res => {
    modal(`<h3>${title}</h3>${body ? `<div class="askbody">${body}</div>` : ""}<div class="askrow">${choices.map((c, i) => `<button data-ask="${i}">${c}</button>`).join("")}</div>`);
    const m = $("#tt-modal");
    m.onclick = e => {
      const b = e.target.closest("[data-ask]");
      if (b) { m.classList.add("hidden"); res(+b.dataset.ask); }
      else if (e.target.closest(".mclose")) { m.classList.add("hidden"); res(-1); }
    };
  });
}
// for the browser tests: read the table and set pieces down without the mouse
window.__nbTest = { state: () => S, snapPos, put: (id, snapId, props = {}) => commit("", () => { putAt(id, snapId); Object.assign(S.items[id], props); }), set: fn => commit("", () => fn(S)), stack: (id, sid) => commit("", () => toStack(id, sid)),
  hand: (id, q) => commit("", () => toHand(id, q)), area: (id, q) => commit("", () => toArea(id, q)), meta: id => MEM[id] || KEY[id], board: () => { const B = boardOf(); return { soul: B.soul, fm: B.fm, bank: (sp, s) => { const b = B.bank(sp, s); return { fog: b.fog, bloom: b.bloom, root: b.root, res: b.res, mem: b.mem?.ck, kind: b.kind }; }, water: sp => !!B.water(sp) }; },
  bookHas: (ch, n) => !!written(ch)[n === "key" ? "key" : +n], ending: endingCheck, thread: chapterThread, speed: ms => { AUTO_MS = ms; }, busy: () => busy(), run: RUN };

// ---------------------------------------------------------------- automatic end of the turn
// Any player at the table may press it. The players still choose everything a player chooses; this carries out "The end of
// the turn" by the rulebook: Bloombringer, the soul's action, the mist, clearing, drawing up and passing the oar. It asks
// whenever the rules leave a choice. Each step is one undoable change, shown to everyone.
async function autoEndTurn() {
  if (WATCH) return watchToast();
  if (autoRunning || lockedBy()) return busyToast();
  if (S.over) return toast(tr("這一局已經結束。", "This game is over."));
  let B = boardOf();
  if (B.soul === null) return toast(tr("找不到亡魂標記：請先完成遊戲準備。", "The soul marker is not on the river: set the game up first."));
  const oarId = Object.values(S.items).find(it => it.tk === "oar")?.id;
  const cur = oarId && S.where[oarId]?.startsWith("a:") ? +S.where[oarId].slice(2) : ME;
  const seat = q => S.names[q] || tr(`擺渡人 ${q + 1}`, `Ferryman ${q + 1}`);
  if (mode !== "local" && cur !== ME && (await askAuto(tr("自動結算回合", "Auto End Turn"), tr(`現在是 ${esc(seat(cur))} 的回合。行動都做完了嗎？`, `It is ${esc(seat(cur))}'s turn. Are all their actions done?`), [tr("做完了，開始結算", "Done: settle the turn"), tr("還沒", "Not yet")])) !== 0) return;
  if (autoRunning || lockedBy()) return busyToast();
  const unlock = lockTable();
  const lv = D.LEVELS[S.level], easy = !lv.wave;
  const STOP = Symbol("stop"), LOST = Symbol("lost"), OVER = Symbol("over");
  const notes = [];
  let handForget = 0, lost = null;   // cards still to be forgotten from hands; why the game was lost
  const lose = (zh, en) => { lost ||= [zh, en]; };
  const step = async (msg, fn) => {
    if (S?.auto?.id !== RUN) throw LOST;
    const old = JSON.parse(JSON.stringify(S));
    B = boardOf();
    autoStep = true;
    try { commit(tr(`自動結算：${msg[0]}`, `End of turn: ${msg[1]}`), fn); } finally { autoStep = false; }
    animateChanges(old);
    while (notes.length) toast(notes.shift());
    await pause(AUTO_MS);
    B = boardOf();
    while (handForget > 0 && !lost) await forgetFromHand();
    if (lost) await defeat();
  };
  const ask = async (title, body, choices) => {
    const a = await askAuto(title, body, choices);
    if (a < 0) throw STOP;
    if (S?.auto?.id !== RUN) throw LOST;
    B = boardOf();
    return a;
  };
  const back = (it, sid) => toStack(it.id, sid);
  // ---- small rules the steps share: they change S and are only called inside step()
  const fresh = () => { B = boardOf(); };
  const soulCard = () => Object.values(S.items).find(it => it.ck === "soul:" + S.soul);
  const titleOf = key => { if (S.effect.blind) return null; for (let q = 0; q < S.players; q++) { const id = S.areas[q].find(x => S.items[x].ck === "title:" + key); if (id && !S.items[id].rot) return { q, id }; } return null; };
  const spend = t => { S.items[t.id].rot = 90; };
  const waterHome = it => { const k = [0, 1, 2, 3].find(i => i < lv.bw && !boardOf().at(`bwsup${i}`, 20).some(x => x.tk === "bw")); if (k === undefined) back(it, "bin_bw"); else putAt(it.id, `bwsup${k}`); };
  const crack = () => {
    const sh = Object.values(S.items).find(it => it.tk === "shield" && /^(t|a:)/.test(S.where[it.id] || ""));
    if (sh) { back(sh, "bin_shield"); notes.push(tr("護盾標記擋下 1 道裂痕。", "The Shield marker takes the crack.")); return; }
    S.tracks.crack = Math.min(4, S.tracks.crack + 1);
    if (S.soul === "king") {   // the player whose turn it is loses their title
      const id = S.areas[cur].find(x => S.items[x].ck?.startsWith("title:"));
      if (id) {
        const i = D.TITLES.findIndex(m => S.items[id].ck === "title:" + m.key);
        putAt(id, `title${i}`, 1); S.items[id].rot = 0; S.facts.titleLost = true;
        notes.push(tr(`國王：亡魂承受裂痕，${seat(cur)} 失去稱號「${D.TITLES[i].zh}」。`, `The King: the soul took a crack, so ${seat(cur)} loses the ${D.TITLES[i].en}.`));
      }
    }
    if (S.tracks.crack >= lv.cracks) lose("裂痕數達到上限", "the soul has taken too many cracks");
  };
  const refill = () => { if (!S.stacks.deck.items.length) for (const id of shuffle([...S.stacks.discard.items])) { S.items[id].face = 0; toStack(id, "deck"); } };
  const checkForgot = () => { if (S.stacks.forgot.items.length >= lv.dissolve) lose("遺忘張數達到上限", "too many memories are forgotten"); };
  const forget = n => {
    for (let i = 0; i < n; i++) { refill(); const id = topOf("deck"); if (id) { S.items[id].face = 1; toStack(id, "forgot"); } else handForget++; }
    checkForgot();
  };
  // a planted memory is taken from the river: an ordinary one is forgotten; a key memory leaves the game and a reserve replaces it
  const loseMem = it => {
    if (isKey(it)) {
      const k = memOf(it), ch = k.ch;
      back(it, "box"); S.facts.keyLost[ch]++;
      if (S.facts.keyLost[ch] >= 2) return lose("同一章第二次失去種下的關鍵記憶", "a second key memory of the same chapter was lost");
      const res = S.stacks["keys" + ch].items, id = res[Math.floor(Math.random() * res.length)];
      if (id) putAt(id, `key${ch}`, 0);
      notes.push(tr(`失去關鍵記憶「${k.zh}」：從備用中翻開 1 張新的。`, `The key memory “${k.en}” is lost: a reserve takes its place.`));
    } else { it.face = 1; back(it, "forgot"); checkForgot(); }
  };
  const uproot = b => { if (b.planted) back(b.tok, "bin_root"); if (b.mem) loseMem(b.mem); };
  const wilt = b => { b.tok.face = 0; };
  const placeWater = sp => {
    const s = B.soul, free = x => x > s && x >= 1 && x <= 13 && !B.water(x);
    const near = [...Array(14).keys()], t = near.find(x => x >= sp && free(x)) ?? near.reverse().find(x => x < sp && free(x));
    if (t === undefined) return;
    const sup = [3, 2, 1, 0].map(k => B.at(`bwsup${k}`, 20).find(it => it.tk === "bw")).find(Boolean) || S.items[topOf("bin_bw")];
    if (!sup) return lose("必須放置黑水標記，但供應區已經沒有", "a black water marker had to be placed and none is left");
    putAt(sup.id, `water${t}`);
    B.both(t).filter(b => b.bloom && b.kind !== "frost" && b.kind !== "ember").forEach(wilt);
    fresh();
  };
  const placeRes = sp => {
    for (let x = Math.max(1, sp); x <= 13; x++) for (const b of B.both(x)) {
      if (b.res || b.nores) continue;
      const r = topOf("bin_res");
      if (!r) return notes.push(tr("供應區沒有怨念了。", "No resentment is left in the supply."));
      uproot(b); putAt(r, `bank${x}${b.side}`); fresh(); return;
    }
  };
  // the fog comes on n points: first any bank behind its marker that is face up or planted again, then onward
  const fogOn = n => {
    while (n > 0) {
      fresh();
      const at = i => B.bank((i >> 1) + 1, i % 2 ? "R" : "L");
      let i = 0;
      while (i <= B.fm && at(i).fog && !at(i).planted) i++;
      if (i > 25) return;
      const b = at(i), pair = B.both(b.sp), cost = x => (x.kind === "ember" && x.bloom ? 2 : 1);
      const flower = pair[0].bloom && pair[1].bloom && !pair[0].fog && !pair[1].fog && pair.find(x => x.kind !== "frost");
      if (flower) { if (n < cost(flower)) return; n -= cost(flower); wilt(flower); continue; }   // both banks in bloom hold the fog
      if (n < cost(b)) return;
      n -= cost(b);
      uproot(b);
      if (b.tile) b.tile.face = 0;
      if (i > B.fm && B.fogTok) putAt(B.fogTok.id, `fogm${b.sp}${b.side}`);
      if (lost) return;
    }
  };
  const tie = t => {
    S.tracks["knot" + t]++;
    if (S.tracks["knot" + t] < D.KNOT_LIMIT) return;
    S.tracks["knot" + t] = 0;
    const ch = S.chapter, s = B.soul;
    notes.push(tr(`${D.THREADS[t].zh}打到第 7 個結：${D.PENALTY[t][ch][0]}。`, `The 7th ${D.THREADS[t].en} knot: ${D.PENALTY[t][ch][1]}.`));
    if (t === 0) { placeRes(ch === 0 ? s : s + 2); if (ch === 2) crack(); }
    if (t === 1) {
      const it = Object.values(S.items).find(x => x.tk === "stuck"), now = [0, 1, 2].find(k => B.at(`stuck${k}`, 20).includes(it)) ?? -1;
      if (it && ch > now) putAt(it.id, `stuck${ch}`);
      if (ch === 2) fogOn(2);
    }
    if (t === 2) { placeWater(s + 1); if (ch > 0) placeWater(s + 3); if (ch === 2) forget(1); }
    fresh();
  };
  const untie = t => { if (S.tracks["knot" + t] > 0) S.tracks["knot" + t]--; };
  const fullest = () => [0, 1, 2].sort((x, y) => S.tracks["knot" + y] - S.tracks["knot" + x])[0];

  // ---- choices
  const forgetFromHand = async () => {
    const all = S.hands.flatMap((h, q) => h.filter(id => isMem(S.items[id])).map(id => ({ q, id })));
    if (!all.length) { handForget = 0; return; }
    const a = await ask(tr("沒有牌可以遺忘", "No card left to forget"), tr("牌庫和棄牌堆都空了：大家一起從任一位玩家的手牌選 1 張放進遺忘堆（不能選關鍵記憶）。", "The deck and the discard pile are empty: together, choose 1 card from any player's hand for the forgotten pile (never a key memory)."),
      all.map(({ q, id }) => `${esc(seat(q))}：${memLabel(S.items[id])}`));
    handForget--;
    await step(["從手牌選 1 張放進遺忘堆", "1 card from a hand is forgotten"], () => { S.items[all[a].id].face = 1; toStack(all[a].id, "forgot"); checkForgot(); });
  };
  // the n nearest or farthest of a list of banks (already in order); on a tie within a space the players choose
  const choose = async (list, n, why) => {
    if (list.length <= n) return list;
    if (n <= 0) return [];
    if (list[n - 1].sp !== list[n].sp) return list.slice(0, n);
    const pair = [list[n - 1], list[n]];
    const a = await ask(why, tr("同一格的兩岸一樣近（遠）：選哪一岸？", "Both banks of the space are equally near (or far): which one?"), pair.map(b => cap(bankName(b)) + (b.mem ? tr("（壓著記憶）", " (with a memory)") : "")));
    return [...list.slice(0, n - 1), pair[a]];
  };
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const defeat = async () => {
    await endGame(false, tr(...lost));
    throw OVER;
  };
  const endGame = async (win, why) => {
    const end = B.at("endslot", 60).find(it => it.ck?.startsWith("end:")), e = end && endingOf(ckOf(end)[1], ckOf(end)[2]);
    autoStep = true;
    try { commit(win ? tr("亡魂抵達彼岸：你們獲勝", "The soul reaches the far shore: you win") : tr(`落敗：${why}`, `You lose: ${why}`), () => { S.over = win ? { win } : { win, why }; if (win && end) S.items[end.id].face = 1; }); } finally { autoStep = false; }
    await askAuto(win ? tr("你們獲勝", "You win") : tr("落敗", "You lose"),
      `${win ? "" : `<p>${esc(why)}${tr("。", ".")}</p>`}<p class="muted">${tr("朗讀書上已經寫下的故事：", "Read aloud the story written in the Book:")}</p>${storyHtml()}${win && e ? `<h4>${esc(tr(e.zh, e.en))}</h4><div class="storyread"><p>${esc(tr(e.sz, e.se))}</p></div>` : ""}`, [tr("結束", "The end")]);
  };
  const spaceName = sp => (sp === 14 ? tr("彼岸", "the far shore") : tr(`第 ${sp} 格`, `space ${sp}`));
  const gateAt = sp => { const ch = D.GATE_BEFORE.indexOf(sp); return ch >= 0 && !S.passed[ch] ? ch : -1; };
  const gateShut = sp => { const ch = gateAt(sp); return ch >= 0 && !gateOpen(ch); };
  const hasFlower = sp => sp === 14 || B.both(sp).some(b => b.bloom);
  const canEnter = sp => sp <= 14 && !gateShut(sp) && !B.water(sp) && (hasFlower(sp) || (easy && B.both(sp).every(b => b.res)));
  const moveSoul = async (to, zh = "", en = "") => {
    await step([`亡魂前進到${to === 14 ? "彼岸" : `第 ${to} 格`}${zh}`, `the soul moves to ${to === 14 ? "the far shore" : `space ${to}`}${en}`], () => putAt(B.soulTok.id, `soul${to}`));
    const ch = gateAt(to);
    if (ch >= 0) await passGate(ch);
  };
  const passGate = async ch => {
    let t = chapterThread(ch) ?? 2;
    if (S.soul === "open" && S.threads[ch] == null) t = await ask(tr("過門：這一章走哪條絲線？", "Through the gate: which thread does this chapter take?"), tr("無名渡河：由你們選。選了哪一條，就拿那一條的獎勵。", "The Nameless Crossing: you choose, and take that thread's reward."), [0, 1, 2].map(i => `${icon(D.THREADS[i].icon)} ${thName(i)}<br><small>${esc(tr(...D.REWARDS[i]))}</small>`));
    await step([`通過${GATES[ch].zh}：這章是${D.THREADS[t].zh}`, `through the ${GATES[ch].en.split("· ")[1]}: the chapter's thread is ${D.THREADS[t].en}`], () => {
      S.passed[ch] = true; if (S.soul === "open") S.threads[ch] = t;
      if (ch < 2) S.chapter = ch + 1;
      if (S.soul === "child") soulCard().rot = 0;
    });
    const why = tr(`過門的獎勵：${thName(t)}`, `The reward for passing: ${thName(t)}`);
    if (t === 0) for (let i = 0; i < 2; i++) {
      const w = [...Array(14).keys()].filter(sp => B.water(sp));
      if (!w.length) break;
      const a = w.length <= 2 - i ? 0 : await ask(why, tr("從河上移除哪個黑水標記？", "Which black water marker is removed from the river?"), w.map(sp => cap(spaceName(sp))));
      await step(["獎勵：移除 1 個黑水標記", "reward: remove 1 black water marker"], () => waterHome(B.water(w[a])));
    }
    if (t === 1) {
      let n = 6; const total = () => S.tracks.knot0 + S.tracks.knot1 + S.tracks.knot2;
      if (total() <= n) { if (total()) await step(["獎勵：解開所有的結", "reward: untie every knot"], () => [0, 1, 2].forEach(k => { S.tracks["knot" + k] = 0; })); }
      else if ((await ask(why, tr("在命運織機上解開共 6 個結，絲線任選。", "Untie 6 knots in total, on any threads."), [tr("每次解開最多的絲線", "Always the fullest thread"), tr("自己分配", "Choose each one")])) === 0) await step(["獎勵：解開 6 個結", "reward: untie 6 knots"], () => { while (n-- > 0) untie(fullest()); });
      else for (; n > 0 && total(); n--) {
        const ks = [0, 1, 2].filter(k => S.tracks["knot" + k]);
        const a = await ask(why, tr(`還可以解開 ${n} 個結：`, `${n} knots left to untie:`), ks.map(k => `${icon(D.THREADS[k].icon)} ${thName(k)}（${S.tracks["knot" + k]}）`));
        await step([`解開${D.THREADS[ks[a]].zh} 1 個結`, `untie 1 ${D.THREADS[ks[a]].en} knot`], () => untie(ks[a]));
      }
    }
    if (t === 2 && S.stacks.forgot.items.length) {
      const top3 = () => S.stacks.forgot.items.slice(-3);
      const how = S.stacks.forgot.items.length <= 3 ? 0 : await ask(why, tr("從遺忘堆移除 3 張，放回盒中。", "Remove 3 cards from the forgotten pile to the box."), [tr("移除最上面 3 張", "The top 3"), tr("自己選", "Choose them")]);
      if (how === 0) await step(["獎勵：從遺忘堆移除 3 張", "reward: remove 3 forgotten cards"], () => { for (const id of top3()) toStack(id, "box"); });
      else for (let i = 0; i < 3; i++) {
        const l = [...S.stacks.forgot.items].reverse(), a = await ask(why, tr(`第 ${i + 1} 張：`, `Card ${i + 1}:`), l.map(id => `${memLabel(S.items[id])} <small>${esc(tr(memOf(S.items[id]).zh, memOf(S.items[id]).en))}</small>`));
        await step(["獎勵：從遺忘堆移除 1 張", "reward: remove 1 forgotten card"], () => toStack(l[a], "box"));
      }
    }
  };
  const arrive = async () => {
    const end = B.at("endslot", 60).find(it => it.ck?.startsWith("end:"));
    if (!end) { const a = await ask(tr("亡魂抵達彼岸", "The soul reaches the far shore"), tr("迷霧渡口上沒有選定的結局卡。結局卡上的條件全部達成了嗎？", "There is no chosen ending on the Misty Landing. Are all the ending's conditions met?"), [tr("全部達成", "All met"), tr("沒有", "No")]); await endGame(a === 0, tr("抵達彼岸，但結局卡上的條件沒有全部達成", "the soul arrived, but not every condition of the ending was met")); return; }
    const [, so, k] = ckOf(end), e = endingOf(so, k), res = endingCheck(so, k), f = S.facts;
    const hint = so === "bride" && +k === 4 ? tr(`（自動記錄：不能前進時遺忘 ${f.stuck} 張，「無法前進」標記另遺忘 ${f.stuckMarker} 張）`, ` (recorded: ${f.stuck} forgotten when the soul could not move, ${f.stuckMarker} more from the cannot-move marker)`) : "";
    const a = await ask(tr(`亡魂抵達彼岸：「${esc(e.zh)}」`, `The soul reaches the far shore: “${esc(e.en)}”`),
      `<p>${tr("結局卡上的條件（✔ 達成、✘ 沒有達成、？ 請你們判斷）：", "The ending's conditions (✔ met, ✘ not met, ? for you to judge):")}</p>${(LANG === "en" ? e.ce : e.cz).map((c, i) => `<p class="cond">${res[i] === null ? "？" : res[i] ? "✔" : "✘"} ${esc(c)}${i ? hint : ""}</p>`).join("")}`,
      [tr("全部達成", "All met"), tr("沒有全部達成", "Not all met")]);
    await endGame(a === 0, tr("抵達彼岸，但結局卡上的條件沒有全部達成", "the soul arrived, but not every condition of the ending was met"));
  };

  // ---- one mist card (its own words; the fog value is added up afterwards)
  const mistCard = async id => {
    const key = ckOf(S.items[id])[1], m = D.MIST_CARDS[key], s = B.soul, say = [`執行「${m.zh}」`, `carry out “${m.en}”`], title = tr(`「${m.zh}」`, `“${m.en}”`);
    const run = fn => step(say, fn), immune = b => b.kind === "frost" || b.kind === "ember";
    const ahead = far => { const l = []; for (let sp = s + 1; sp <= 13; sp++) for (const b of B.both(sp)) if (b.bloom) l.push(b); return far ? l.reverse() : l; };
    const behind = f => { const l = []; for (let sp = s; sp >= 1; sp--) for (const b of B.both(sp)) if (f(b)) l.push(b); return l; };
    // chosen banks are looked up again inside the step: the state may have been replaced meanwhile
    const wiltAll = l => l.forEach(b => { const x = B.bank(b.sp, b.side); if (x.bloom && !immune(x)) wilt(x); });
    if (key === "wither" || key === "great") { const l = await choose(ahead(true), key === "great" ? 3 : 2, title); return run(() => wiltAll(l)); }
    if (key === "storm") return run(() => wiltAll(ahead().filter(b => b.sp > s + 2)));
    if (key === "dark") { const l = await choose(behind(b => b.bloom && !immune(b)), 2, title); return run(() => (l.length ? wiltAll(l) : crack())); }
    if (key === "collapse") { const l = []; for (let sp = Math.max(1, s); sp <= 13; sp++) for (const b of B.both(sp)) if (b.root) l.push(b); const [b] = await choose(l, 1, title); return run(() => { if (b) uproot(B.bank(b.sp, b.side)); }); }
    if (key === "peel") { const [b] = await choose(behind(x => x.mem), 1, title); return run(() => { if (b) loseMem(B.bank(b.sp, b.side).mem); }); }
    return run(() => ({
      rising: () => placeWater(s + 2), resent: () => placeRes(s + 1), near: () => placeRes(s), fogret: () => {}, cold: () => forget(1), parts: () => {}, silence: () => {},
      sever: () => { const e = Object.values(S.items).find(it => it.kind === "tok" && it.tk === "echo"); if (e) putAt(e.id, "echoS"); },
      back: () => { if (s < 1) return; if (s > 1 && B.both(s - 1).every(b => b.fog)) forget(1); else putAt(B.soulTok.id, `soul${s - 1}`); },
      lights: () => { S.effect.lights = true; }, blind: () => { S.effect.blind = true; }, thunder: () => { S.effect.thunder = true; },
      under: () => { placeWater(s + 2); if (s < 13) B.both(s + 1).filter(b => b.bloom && !immune(b)).forEach(wilt); },
      twin: () => { placeRes(s + 2); placeRes(s + 2); }, swarm: () => { placeRes(s + 1); placeRes(s + 1); },
      bitter: () => forget(2), flood: () => { placeWater(s + 1); placeWater(s + 3); }, karma: () => [0, 1, 2].forEach(tie), bwret: () => placeWater(s + 1),
    })[key]?.());
  };

  try {
    // 1. Bloombringer
    const bringer = titleOf("bringer");
    if (bringer?.q === cur) {
      const roots = [B.soul, B.soul + 1].flatMap(sp => (sp >= 1 && sp <= 13 ? B.both(sp).filter(b => b.root) : []));
      if (roots.length) {
        const a = await ask(tr("引花人", "Bloombringer"), tr(`${esc(seat(cur))} 可以讓亡魂所在格或下一格的 1 個根開花。`, `${esc(seat(cur))} may make 1 root on the soul's space or the next space bloom.`), [...roots.map(b => cap(bankName(b))), tr("不使用", "Do not use it")]);
        if (a < roots.length) await step(["引花人讓 1 個根開花", "the Bloombringer makes a root bloom"], () => { B.bank(roots[a].sp, roots[a].side).tok.face = 1; spend(bringer); });
      }
    }
    // before the soul acts: the King's sword, and pushing through (Hard)
    if (S.soul === "king" && !soulCard()?.rot && B.soul < 13) {
      const near = [B.soul + 1, B.soul + 2].filter(sp => sp <= 13), hit = near.some(sp => B.water(sp) || B.both(sp).some(b => b.res && !b.inFog));
      if (hit && (await ask(tr("把劍還給湖（整局一次）", "Return the Sword (once per game)"), tr("亡魂行動之前，可以移除亡魂前方 2 格內所有的怨念與黑水標記。現在使用嗎？", "Before the soul acts, you may remove all resentment and black water within 2 spaces ahead. Use it now?"), [tr("使用", "Use it"), tr("先不用", "Not now")])) === 0)
        await step(["把劍還給湖", "Return the Sword"], () => { for (const sp of near) { B.both(sp).filter(b => b.res && !b.inFog).forEach(b => back(b.tok, "bin_res")); const w = B.water(sp); if (w) { waterHome(w); fresh(); } } soulCard().rot = 90; });
    }
    if (lv.wave) while (B.soul < 13) {
      const nx = B.soul + 1, waves = S.areas.flatMap((a, q) => a.filter(id => S.items[id].tk === "wave" && S.items[id].face).map(id => ({ q, id })));
      if (gateShut(nx) || B.water(nx) || !B.both(nx).every(b => b.res && !b.inFog) || !waves.length) break;
      const a = await ask(tr("強行前進一格", "Force forward one space"), tr("下一格兩岸都有怨念。要用掉 1 個破浪標記嗎？移除那兩個怨念，亡魂前進 1 格，承受 1 道裂痕。之後亡魂照常行動。", "Both banks of the next space hold resentment. Spend a wave marker? Remove both, the soul moves 1 space and takes 1 crack. The soul then acts as usual."), [...waves.map(w => tr(`${esc(seat(w.q))} 的破浪標記`, `${esc(seat(w.q))}'s wave marker`)), tr("不使用", "No")]);
      if (a >= waves.length) break;
      await step([`${seat(waves[a].q)} 強行前進：移除兩個怨念`, `${seat(waves[a].q)} forces forward: both resentments removed`], () => { S.items[waves[a].id].face = 0; B.both(nx).forEach(b => back(b.tok, "bin_res")); });
      await moveSoul(nx);
      await step(["強行前進：承受 1 道裂痕", "forcing forward: 1 crack"], crack);
    }
    // 2. the soul's action
    let moved = false;
    const from = B.soul, st = [0, 1, 2].find(k => B.at(`stuck${k}`, 20).some(it => it.tk === "stuck"));
    const forgetStuck = (zh, en) => step([zh, en], () => { S.facts.stuck++; forget(1); });
    if (st !== undefined) await step([`「無法前進」：亡魂不移動，遺忘 ${st + 1} 張`, `the cannot-move marker: the soul stays; forget ${st + 1}`], () => { back(B.at(`stuck${st}`, 20).find(it => it.tk === "stuck"), "bin_stuck"); S.facts.stuckMarker += st + 1; forget(st + 1); });
    else if (from < 14) {
      let go = canEnter(from + 1);
      if (!go && S.soul === "child" && !soulCard()?.rot && !gateShut(from + 1) && !B.water(from + 1)) {
        const r = B.both(from + 1).filter(b => b.root);
        if (r.length) {
          const a = await ask(tr("照亮前路（每章一次）", "Light the Way (once per chapter)"), tr("下一格有根沒有花：讓那個根開花，亡魂照常前進。現在使用嗎？", "The next space has a root but no flower: make it bloom, and the soul moves as usual. Use it now?"), [...r.map(b => tr(`使用：${bankName(b)}`, `Use it: ${bankName(b)}`)), tr("先不用", "Not now")]);
          if (a < r.length) { await step(["照亮前路：根開花", "Light the Way: the root blooms"], () => { B.bank(r[a].sp, r[a].side).tok.face = 1; soulCard().rot = 90; }); go = true; }
        }
      }
      if (go) {
        await moveSoul(from + 1); moved = true;
        const n = S.stacks.forgot.items.length, nx = B.soul + 1;
        if (B.soul < 14 && n >= 6 && !gateShut(nx)) {
          const clear = canEnter(nx), bad = nx < 14 && (!hasFlower(nx) || !!B.water(nx));
          if (n >= 10 || clear) await moveSoul(nx, "（遺忘越多，走得越急）", " (the more forgotten, the faster they go)");
          if (n >= 10 && bad) await step(["那一格沒有花或有黑水：承受 1 道裂痕", "no flower there, or black water: 1 crack"], crack);
        }
      } else if (gateShut(from + 1)) {
        toast(tr(`${GATES[gateAt(from + 1)].zh}還沒打開：關鍵記憶還沒寫進書中。`, `The ${GATES[gateAt(from + 1)].en.split("· ")[1]} is shut: the key memory is not yet in the Book.`));
        await forgetStuck("被門擋住：遺忘 1 張", "stopped by the gate: forget 1");
      } else {
        const hold = Object.values(S.items).find(it => it.tk === "hold" && /^(t|a:)/.test(S.where[it.id] || "")), lit = from >= 1 && hasFlower(from), warden = titleOf("warden");
        if (hold) toast(tr("亡魂不能前進：有堅守標記，不遺忘。", "The soul cannot move: Hold Fast, nothing is forgotten."));
        else if (!lit && warden && (await ask(tr("守魂者", "Spirit Warden"), tr(`亡魂不能前進。${esc(seat(warden.q))} 要使用守魂者嗎？亡魂留在原格，不遺忘。`, `The soul cannot move. Does ${esc(seat(warden.q))} use the Spirit Warden? The soul stays and nothing is forgotten.`), [tr("使用", "Use it"), tr("不使用", "No")])) === 0) await step(["守魂者：不遺忘", "the Spirit Warden: nothing is forgotten"], () => spend(warden));
        else if (lit) toast(tr("亡魂不能前進：所在格有花，不遺忘。", "The soul cannot move: there is a flower on its space, nothing is forgotten."));
        else if (S.soul === "bride" && !S.facts.pulled && from > 1 && !B.both(from - 1).every(b => b.fog)) await step(["新娘被拉回一格，不遺忘", "the Bride is pulled back 1 space; nothing is forgotten"], () => { putAt(B.soulTok.id, `soul${from - 1}`); S.facts.pulled = true; soulCard().rot = 90; });
        else await forgetStuck("亡魂不能前進：遺忘 1 張", "the soul cannot move: forget 1");
      }
    }
    // resentment where the soul stopped
    if (B.soul >= 1 && B.soul <= 13 && B.both(B.soul).some(b => b.res)) await step(["停在有怨念的格子：承受 1 道裂痕", "stopped beside resentment: 1 crack"], crack);
    if (B.soul === 14) { await arrive(); throw OVER; }
    // 3. the mist
    const breaker = titleOf("breaker"), deck = () => "mist" + S.chapter;
    if (breaker && S.stacks[deck()].items.length && (await ask(tr("破霧者", "Mistbreaker"), tr(`${esc(seat(breaker.q))} 要查看迷霧牌庫頂的 1 張嗎？`, `Does ${esc(seat(breaker.q))} look at the top mist card?`), [tr("查看", "Look"), tr("不使用", "No")])) === 0) {
      const id = topOf(deck()), m = D.MIST_CARDS[ckOf(S.items[id])[1]];
      const a = await ask(tr(`迷霧牌庫頂：「${m.zh}」（霧勢 ${m.fog}）`, `Top of the mist deck: “${m.en}” (fog ${m.fog})`), esc(tr(m.tz, m.te)), [tr("留在牌庫頂", "Leave it on top"), tr("放到牌庫底", "Put it on the bottom")]);
      await step(["使用破霧者", "the Mistbreaker is used"], () => { spend(breaker); if (a === 1) toStack(id, deck(), true); });
    }
    const drawMist = snapId => {   // the next card of the current chapter's deck (its discards are reshuffled when it runs out)
      const sid = deck();
      if (!S.stacks[sid].items.length) { for (const id of [...S.stacks.mistdis.items]) if (S.items[id].deck === S.chapter) { S.items[id].face = 0; toStack(id, sid); } shuffle(S.stacks[sid].items); }
      const id = topOf(sid); if (id) putAt(id, snapId, 1);
    };
    if (S.effect.thunder) await step(["遠方雷聲：再翻開 1 張迷霧牌", "Distant Thunder: reveal 1 more mist card"], () => drawMist("mistextra"));
    const cards = ["mistfront", "mistextra"].map(s => B.at(s, 60).find(it => it.ck?.startsWith("mist:"))?.id).filter(Boolean);
    if (S.effect.lights || S.effect.blind || S.effect.thunder) await step(["上一張迷霧牌的持續效果結束", "the lasting mist effect ends"], () => { S.effect = {}; });
    for (const id of cards) await mistCard(id);
    if (cards.length) await step(["迷霧牌放進迷霧棄牌堆", "the mist card goes to the mist discard"], () => cards.forEach(id => toStack(id, "mistdis")));
    if (!moved && cards.length) {
      const n = Math.max(0, cards.reduce((a, id) => a + D.MIST_CARDS[ckOf(S.items[id])[1]].fog, 0) + lv.fog);
      if (n) await step([`亡魂沒有前進：霧推進 ${n} 個河岸`, `the soul did not move: the fog comes on ${n}`], () => fogOn(n));
      else toast(tr("亡魂沒有前進，但霧勢是 0：霧不推進。", "The soul did not move, but the fog value is 0: no fog comes on."));
    }
    if (B.soul >= 1 && B.both(B.soul).every(b => b.fog)) await step(["亡魂所在格兩岸都在霧裡：遺忘 1 張", "both banks of the soul's space are in the fog: forget 1"], () => forget(1));
    await step(["翻開新的前方的霧", "turn up the new mist ahead"], () => drawMist("mistfront"));
    // 4. clearing
    const wash = [], calm = [];
    for (let sp = 1; sp <= 13; sp++) {
      if (B.water(sp) && B.both(sp).every(b => b.planted)) wash.push(sp);
      for (const b of B.both(sp)) if (b.res && !b.inFog && B.bank(sp - 1, b.side).bloom && B.bank(sp + 1, b.side).bloom) calm.push(b);
    }
    if (wash.length || calm.length) await step(["清除黑水與怨念", "clear black water and resentment"], () => { wash.forEach(sp => { waterHome(B.water(sp)); fresh(); }); calm.forEach(b => back(B.bank(b.sp, b.side).tok, "bin_res")); });
    // 5. draw up to the hand size
    const size = D.HAND[S.players];
    if (S.hands[cur].length < size) await step([`${seat(cur)} 補牌到 ${size} 張`, `${seat(cur)} draws up to ${size}`], () => { while (S.hands[cur].length < size) { refill(); const id = topOf("deck"); if (!id) break; toHand(id, cur); } });
    // 6. the oar, and what ends or readies with it
    const next = (cur + 1) % S.players;
    await step([`船槳交給 ${seat(next)}`, `the oar goes to ${seat(next)}`], () => {
      const lasting = (tk, q) => Object.values(S.items).find(it => it.tk === tk && (S.where[it.id] === "a:" + q || (S.where[it.id] === "t" && it.by === q)));
      const sh = lasting("shield", cur); if (sh && (sh.t ?? -1) < S.turn) back(sh, "bin_shield");
      const h = lasting("hold", next); if (h) back(h, "bin_hold");
      if (oarId) toArea(oarId, next);
      S.turn++;
      for (const id of S.areas[next]) if (S.items[id].ck?.startsWith("title:")) S.items[id].rot = 0;
      S.hint = STEPS.findIndex(x => x.phase === "turn");
    });
    toast(tr(`結算完成：輪到 ${seat(next)}。`, `The turn is settled: ${seat(next)} is next.`));
  } catch (e) {
    if (e === LOST) toast(tr("另一位玩家正在結算，這裡的結算已停止。", "Another player is settling the turn; this one has stopped."));
    else if (e === STOP) toast(tr("自動結算已停止；之後的步驟請手動執行，或按「回復上一步」。", "Auto End Turn has stopped; carry out the rest by hand, or press Undo."));
    else if (e !== OVER) throw e;
  } finally { unlock(); }
}
// the next free spot in the Play area
function playSpot() {
  const cols = 4, spots = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < cols; c++) spots.push({ x: PLAY.x + 30 + c * (CW + 40) + CW / 2, y: PLAY.y + 160 + r * 40 + CH / 2 });
  const taken = q => Object.values(S.items).some(it => S.where[it.id] === "t" && Math.hypot(it.x - q.x, it.y - q.y) < 30);
  return spots.find(q => !taken(q)) || spots[0];
}
// shuffling: the pile riffles for a moment (everyone sees it)
function shuffleAnim(sid) {
  const el = stackEls[sid];
  if (!el) return;
  el.classList.remove("shuffling"); void el.offsetWidth; el.classList.add("shuffling");
  setTimeout(() => el.classList.remove("shuffling"), 900);
}
// the whole pile onto another pile (the soul's memories into the deck, the left-over Harsh Mist into the Box…)
function movePile(sid) {
  const st = S.stacks[sid];
  const kinds = new Set(st.items.map(id => S.items[id].kind));
  const fits = t => t.id !== sid && !t.bin && (t.accepts === "any" || (kinds.size === 1 && t.accepts === [...kinds][0]));
  const targets = Object.values(S.stacks).filter(fits);
  modal(`<h3>${tr(`把「${tr(...st.label)}」整疊（${st.items.length}）放到：`, `Put all of “${tr(...st.label)}” (${st.items.length}) on:`)}</h3>
    <div class="pilelist">${targets.map(t => `<button data-to="${t.id}">${esc(tr(...t.label))}（${t.items.length}）</button>`).join("")}</div>`, (e, close) => {
    const b = e.target.closest("[data-to]");
    if (!b) return;
    close();
    const to = S.stacks[b.dataset.to];
    commit(tr(`${who()} 把${tr(...st.label)}整疊放到${tr(...to.label)}`, `${who()} put all of ${tr(...st.label)} on ${tr(...to.label)}`), () => {
      for (const id of [...st.items]) { if (S.items[id].kind === "card" && !to.faceUp) S.items[id].face = 0; toStack(id, to.id); }
    });
  });
}

// ---------------------------------------------------------------- hints
function renderHint() {
  if (!elHint || elHint.classList.contains("hidden")) return;
  const i = Math.max(0, Math.min(STEPS.length - 1, S.hint || 0));
  const step = STEPS[i];
  const lv = D.LEVELS[S.level];
  const ctx = { players: S.players, level: lv, soul: S.soul, ch: S.chapter, hand: D.HAND[S.players], actions: D.actionsFor(S.level, S.players, S.chapter), specials: D.specialsFor(S.players) };
  const body = typeof step.body === "function" ? step.body(ctx, LANG) : step.body;
  elHint.innerHTML = `
    <div class="hh">${tr("下一步提示", "Next step")}<button class="hclose" title="${tr("關閉", "Close")}">✕</button></div>
    <div class="phases">${PHASES.map(p => `<button data-jump="${STEPS.findIndex(s => s.phase === p.key)}" class="${step.phase === p.key ? "on" : ""}">${tr(p.zh, p.en)}</button>`).join("")}</div>
    <div class="hstep"><small>${tr(PHASES.find(p => p.key === step.phase).zh, PHASES.find(p => p.key === step.phase).en)} · ${i + 1}/${STEPS.length}</small>
      <h4>${esc(tr(step.zh, step.en))}</h4><div class="hbody">${body}</div></div>
    <div class="hnav"><button data-step="-1">◀ ${tr("上一步", "Back")}</button><button data-step="1">${tr("下一步", "Next")} ▶</button></div>
    ${step.loop !== undefined ? `<button class="hloop" data-jump="${step.loop}">${tr("下一位玩家的回合", "Next player's turn")} ↺</button>` : ""}
    <p class="muted small">${tr("提示只顯示規則的下一步，不會替你移動任何東西。所有人共用同一個步驟。", "Hints only show the next step of the rules; they never move anything for you. Everyone shares the same step.")}</p>`;
  elHint.querySelector(".hclose").onclick = () => { $("#tt-hints").checked = false; setHints(false); };
  elHint.onclick = e => {
    const b = e.target.closest("[data-step],[data-jump]");
    if (!b) return;
    if (busy()) return busyToast();
    const n = b.dataset.jump !== undefined ? +b.dataset.jump : Math.max(0, Math.min(STEPS.length - 1, (S.hint || 0) + +b.dataset.step));
    S.hint = n; S.rev++; saveLocal(); sync(); renderHint(); focusRegions();
  };
  focusRegions();
}
function focusRegions() {
  document.querySelectorAll(".board.focus").forEach(e => e.classList.remove("focus"));
  if (!elHint || elHint.classList.contains("hidden")) return;
  const step = STEPS[S.hint || 0];
    for (const r of step.focus || []) document.querySelectorAll(`[data-region="${r}"]`).forEach(e => e.classList.add("focus"));
}

// ---------------------------------------------------------------- drawers: rules and log
function openDrawer(kind) {
  const d = $("#tt-drawer");
  if (!d.classList.contains("hidden") && d.dataset.kind === kind) { d.classList.add("hidden"); return; }
  d.dataset.kind = kind;
  if (kind === "rules" || kind === "solo") {
    // the Rulebook (2-4 players) and the Solo Rulebook share the drawer; a button switches between them
    const solo = kind === "solo";
    d.innerHTML = `<div class="hh">${solo ? tr("單人模式規則書", "Solo Rulebook") : tr("規則書", "Rulebook")}<button id="rswap" class="small">${solo ? tr("規則書", "Rulebook") : tr("單人模式規則書", "Solo Rulebook")}</button><input id="rq" placeholder="${tr("搜尋…（Enter 下一個）", "Search… (Enter: next)")}"><span id="rqc" class="rqc"></span><button id="rqprev" title="${tr("上一個（Shift+Enter）", "Previous (Shift+Enter)")}">‹</button><button id="rqnext" title="${tr("下一個（Enter）", "Next (Enter)")}">›</button><button class="hclose">✕</button></div><div class="rules">${solo ? (LANG === "en" ? SOLO_HTML_EN : SOLO_HTML) : LANG === "en" ? RULES_HTML_EN : RULES_HTML}</div>
      <button class="totop" title="${tr("回到目錄", "Back to the contents")}">▲ ${tr("回到頂端", "Top")}</button>`;
    d.querySelector(".totop").onclick = () => { d.scrollTop = 0; };
    d.querySelector("#rswap").onclick = () => { openDrawer(solo ? "rules" : "solo"); d.scrollTop = 0; };
    // the rulebook's own links (its table of contents) scroll the drawer only, never the page behind it
    d.querySelector(".rules").onclick = e => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      e.preventDefault();
      const t = d.querySelector(`[id="${CSS.escape(decodeURIComponent(a.getAttribute("href").slice(1)))}"]`);
      if (t) d.scrollTop += t.getBoundingClientRect().top - d.getBoundingClientRect().top - 48;
    };
    // search: every match highlighted, "3 / 12", previous and next (Enter, Shift+Enter)
    const box = d.querySelector(".rules");
    let hits = [], at = -1, timer = 0;
    const clear = () => {
      box.querySelectorAll("mark.rqm").forEach(m => m.replaceWith(document.createTextNode(m.textContent)));
      box.normalize(); hits = []; at = -1;
    };
    const show = i => {
      if (!hits.length) { $("#rqc").textContent = $("#rq").value.trim() ? "0 / 0" : ""; return; }
      at = (i + hits.length) % hits.length;
      hits.forEach((m, j) => m.classList.toggle("cur", j === at));
      const m = hits[at];
      d.scrollTop += m.getBoundingClientRect().top - d.getBoundingClientRect().top - d.clientHeight / 3;
      $("#rqc").textContent = `${at + 1} / ${hits.length}`;
    };
    const find = () => {
      clear();
      const q = $("#rq").value.trim().toLowerCase();
      if (q) {
        const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
        const nodes = [];
        for (let n; (n = walker.nextNode());) if (n.nodeValue.toLowerCase().includes(q) && !n.parentElement.closest("svg")) nodes.push(n);
        for (const n of nodes) {
          const text = n.nodeValue, low = text.toLowerCase(), frag = document.createDocumentFragment();
          let i = 0, j;
          while ((j = low.indexOf(q, i)) >= 0) {
            if (j > i) frag.appendChild(document.createTextNode(text.slice(i, j)));
            const m = document.createElement("mark"); m.className = "rqm"; m.textContent = text.slice(j, j + q.length);
            frag.appendChild(m); hits.push(m); i = j + q.length;
          }
          if (i < text.length) frag.appendChild(document.createTextNode(text.slice(i)));
          n.replaceWith(frag);
        }
      }
      show(0);
    };
    $("#rq").oninput = () => { clearTimeout(timer); timer = setTimeout(() => { timer = 0; find(); }, 150); };
    $("#rq").onkeydown = e => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      if (timer) { clearTimeout(timer); timer = 0; find(); if (!e.shiftKey) return; }
      show(at + (e.shiftKey ? -1 : 1));
    };
    $("#rqprev").onclick = () => show(at - 1);
    $("#rqnext").onclick = () => show(at + 1);
  } else if (kind === "aid") {
    d.innerHTML = `<div class="hh">${tr("玩家輔助卡", "Player Aid")}<button class="hclose">✕</button></div><div class="rules aid">${LANG === "en" ? AID_HTML_EN : AID_HTML}</div>`;
  } else {
    d.innerHTML = `<div class="hh">${tr("紀錄", "Log")}<button class="hclose">✕</button></div><ol class="log">${[...S.log].reverse().map(l => `<li><small>${new Date(l.t).toLocaleTimeString()}</small> ${esc(l.m)}</li>`).join("")}</ol>`;
  }
  d.querySelector(".hclose").onclick = () => d.classList.add("hidden");
  d.classList.remove("hidden");
}

// ---------------------------------------------------------------- seats (local play passes one screen)
function switchSeat(n) {
  if (n === ME) return;
  const c = $("#tt-cover");
  c.innerHTML = `<div class="mbox"><h3>${tr(`請把裝置交給 ${esc(S.names[n])}`, `Pass the device to ${esc(S.names[n])}`)}</h3>
    <p>${tr("手牌會在按下按鈕後顯示。", "Their hand appears when they press the button.")}</p><button id="seatok">${tr(`我是 ${esc(S.names[n])}`, `I am ${esc(S.names[n])}`)}</button></div>`;
  c.classList.remove("hidden");
  $("#seatok").onclick = () => { ME = n; c.classList.add("hidden"); buildTable(); };
}

// ---------------------------------------------------------------- online
// ---------------------------------------------------------------- seeing the others move things
// While someone drags a piece, everyone else sees it travel (a "mv" message about 20 times a second). When a new state
// arrives, every piece that changed place glides from where it was to where it went, so a draw, a deal, a discard or a
// card turned up is seen, not just a picture that changes. Cards from or to a hand or area travel face down.
function netSend(msg) {
  if (mode === "host") link?.broadcast(msg);
  if (mode === "guest") link?.send(msg);
}
function sendMove(d, it) {
  if (mode === "local") return;
  const now = performance.now();
  if (now - (d.sentAt || 0) < 50) return;
  d.sentAt = now;
  const hidden = d.from === "hand" || d.from === "area" || (it.kind === "card" && !it.face);
  netSend({ t: "mv", id: d.id, x: Math.round(it.x), y: Math.round(it.y), face: hidden ? 0 : it.face, who: ME });
}
const ghosts = {};
function pieceSize(it) { return it.tuck ? [CW, TH] : it.kind === "card" ? [CW, CH] : it.kind === "tile" ? [RIVER.bank - 6, RIVER.bank - 6] : [TK, TK]; }
function ghostEl(id, it, face) {
  let g = ghosts[id];
  if (!g) {
    g = document.createElement("div");
    const r = itemHtml({ ...it, face });
    g.className = `piece ghost ${r.cls}`; g.innerHTML = r.html;
    const [w, h] = pieceSize(it); g.style.width = w + "px"; g.style.height = h + "px"; g.style.zIndex = 9500;
    elTable.appendChild(g); ghosts[id] = g;
  }
  return g;
}
function dropGhost(id) { ghosts[id]?.remove(); delete ghosts[id]; }
function remoteMove(msg) {
  const it = S?.items[msg.id];
  if (!it || drag?.id === msg.id) return;
  if (msg.t === "mvend") { setTimeout(() => dropGhost(msg.id), 600); return; }
  const [w, h] = pieceSize(it);
  const tf = tAt(msg.x, msg.y, w, h, it.rot || 0);
  const el = S.where[msg.id] === "t" ? els[msg.id] : null;
  if (el) { el.classList.add("remote-moving"); el.style.transform = tf; el.style.zIndex = 9500; clearTimeout(el._rm); el._rm = setTimeout(() => el.classList.remove("remote-moving"), 700); return; }
  const g = ghostEl(msg.id, it, msg.face);
  g.style.transform = tf;
}
// where a piece is, as a point on the table (piles, hands and areas included)
function placeOf(st, id) {
  const w = st.where[id];
  if (!w) return null;
  if (w === "t") return { x: st.items[id].x, y: st.items[id].y };
  if (w.startsWith("s:")) {
    const k = S.stacks[w.slice(2)];
    if (!k) return null;
    const tb = k.accepts.startsWith("tok");
    return { x: k.x + (k.w || (tb ? 92 : k.small ? 86 : CW + 8)) / 2, y: k.y + (k.h || (tb ? 92 : k.small ? 86 : CH + 8)) / 2 };
  }
  const seat = +w.slice(2);
  if (w.startsWith("a:") && MATS[seat]) { const m = MATS[seat]; return { x: m.x + m.w / 2, y: m.y + m.h / 2 }; }
  if (w.startsWith("h:") && seat !== ME && MATS[seat]) { const f = matSlots(seat).fan; return { x: f.x + f.w / 2, y: f.y + f.h / 2 }; }
  const target = seat === ME ? $("#tt-myhand") : document.querySelector(`#tt-seats [data-seat="${seat}"]`);
  if (!target) return null;
  const r = target.getBoundingClientRect();
  return worldPt({ clientX: r.left + r.width / 2, clientY: r.top + Math.min(r.height / 2, 60) });
}
function animateChanges(old) {
  if (!old || !elTable) return;
  for (const sid in S.stacks) {
    const a = old.stacks?.[sid]?.items, b = S.stacks[sid].items;
    if (a && a.length === b.length && a.length > 1 && a.join() !== b.join() && [...a].sort().join() === [...b].sort().join()) shuffleAnim(sid);
  }
  let n = 0;
  for (const id in S.items) {
    const was = old.where?.[id], now = S.where[id];
    if (!was || !now) continue;
    const moved = was !== now || (now === "t" && (old.items[id].x !== S.items[id].x || old.items[id].y !== S.items[id].y));
    if (!moved || drag?.id === id) continue;
    if (ghosts[id]) { dropGhost(id); continue; }   // we already watched it travel
    if (++n > 40) break;                            // a big undo or a deal of many: do not animate everything
    const from = placeOf(old, id), to = placeOf(S, id);
    if (!from || !to) continue;
    const it = S.items[id], [w, h] = pieceSize(it);
    const tf = p => tAt(p.x, p.y, w, h, it.rot || 0);
    if (now === "t" && els[id]) {
      const el = els[id], final = el.style.transform;
      el.style.transition = "none"; el.style.transform = tf(from); void el.offsetWidth;
      el.style.transition = "transform .45s ease"; el.style.transform = final;
      setTimeout(() => { el.style.transition = ""; }, 500);
    } else {
      const hidden = it.kind === "card" && (/^[ha]:/.test(was) || /^[ha]:/.test(now) || !it.face);
      const g = ghostEl(id + "~", it, hidden ? 0 : it.face);
      g.style.transition = "none"; g.style.transform = tf(from); void g.offsetWidth;
      g.style.transition = "transform .45s ease, opacity .45s"; g.style.transform = tf(to); g.style.opacity = ".35";
      setTimeout(() => dropGhost(id + "~"), 500);
    }
  }
}

function sync() {
  if (mode === "host") { link?.broadcast({ t: "state", S }); liveReport(); }
  if (WATCH && mode === "guest") return;
  if (mode === "guest") link?.send({ t: "state", S });
}
function startHost(code) {
  mode = "host";
  const seats = {};    // connection id -> seat
  const byClient = {}; // browser id -> seat, so a player who drops and comes back gets the same seat
  const watchers = {}; // connection id -> watcher's name (admins with a pass the server vouched for)
  const voicePeer = {}; // connection id -> that browser's peer id, while it is in voice
  liveCode = code; voiceList = [];
  S.since ||= new Date().toISOString();
  S.code = code;   // the saved game remembers its table, so the menu can tell whether an admin ended it
  const markOnline = () => { if (!S) return; S.online = S.names.map((_, q) => (q === 0 && !watchHost) || Object.values(seats).includes(q)); };
  markOnline();
  hostSide = { seats, watchers, voicePeer, markOnline };
  voice = createVoice({ myId: () => link?.id(), onChange: renderOnline });
  clearInterval(liveTimer); liveTimer = setInterval(() => liveReport(true), 45000);
  link = net.host(code, {
    open: () => {
      $("#tt-code") && ($("#tt-code").textContent = tr(`房間代碼 ${code}`, `Table code ${code}`));
      if (hostAway) toast(tr("已重新連上，其他人可以用代碼加入了。", "Back online: the others can join with the code again."));
      hostAway = false; hostRetry = 0;
    },
    away: () => { if (!hostAway) toast(tr("與配對伺服器的連線中斷，正在重新連線…這段時間其他人找不到這張桌子。", "Lost the line to the matchmaking server; reconnecting… Nobody can find the table until it is back.")); hostAway = true; },
    call: c => voice?.incoming(c),
    message: (cid, msg) => {
      if (msg.t === "hello" && msg.watch) {   // an admin asks to watch: the server says whether the pass is real
        fetch(`/api/live?verify=${encodeURIComponent(msg.watch)}&code=${code}`, { cache: "no-store" }).then(r => r.ok ? r.json() : { ok: false }).catch(() => ({ ok: false })).then(v => {
          if (!v.ok) { link.send(cid, { t: "nowatch" }); return; }
          watchers[cid] = String(msg.name || tr("管理員", "Admin")).slice(0, 18);
          link.send(cid, { t: "welcome", seat: -1, watch: true, S });
          link.send(cid, { t: "voices", list: voiceList });
          S.log.push({ t: Date.now(), who: -1, m: tr(`${watchers[cid]} 開始觀戰`, `${watchers[cid]} is watching`) });
          changed();
        });
        return;
      }
      if (hostEnded) { link.send(cid, { t: "ended" }); return; }   // the table is closing: whoever arrives now hears it ended
      if (msg.t === "voice") { setVoiceMember(cid, msg); return; }
      if (msg.t === "hello") {
        const taken = new Set(Object.values(seats)), first = watchHost ? 0 : 1;
        let seat = byClient[msg.cid];
        if (seat === undefined || taken.has(seat)) {
          seat = undefined;
          for (let q = first; q < S.players; q++) if (!taken.has(q) && !Object.values(byClient).includes(q)) { seat = q; break; }
          if (seat === undefined) for (let q = first; q < S.players; q++) if (!taken.has(q)) { seat = q; break; }
        }
        if (seat === undefined) { link.send(cid, { t: "full" }); return; }
        seats[cid] = seat;
        if (msg.cid) byClient[msg.cid] = seat;
        if (msg.name) S.names[seat] = String(msg.name).slice(0, 18);
        markOnline();
        link.send(cid, { t: "welcome", seat, S });
        link.send(cid, { t: "voices", list: voiceList });
        S.log.push({ t: Date.now(), who: seat, m: tr(`${S.names[seat]} 加入了`, `${S.names[seat]} joined`) });
        if (watchHost && !WATCH && seat === ME) { WATCH = true; buildTable(); toast(tr(`${S.names[seat]} 回來了，你回到觀戰。`, `${S.names[seat]} is back; you are watching again.`)); }
        changed(); liveReport(true);
      } else if (msg.t === "state" && msg.S && seats[cid] !== undefined && (autoRunning || (lockedBy() && autoCid !== cid))) {
        link.send(cid, { t: "state", S, force: true });   // someone else is settling the turn: this change does not count
      } else if (msg.t === "state" && msg.S && seats[cid] !== undefined && msg.S.rev >= S.rev) {
        msg.S.online = S.online; msg.S.since = S.since;
        const old = S;
        S = msg.S; autoCid = S.auto ? cid : null; seeLock(old); remoteChange(); saveLocal(); render(); animateChanges(old); link.broadcast({ t: "state", S }, cid);
      } else if ((msg.t === "mv" || msg.t === "mvend") && seats[cid] !== undefined) {
        remoteMove(msg); link.broadcast(msg, cid);
      }
    },
    leave: cid => {
      const wasSeat = seats[cid] !== undefined, wasWatcher = watchers[cid];
      delete seats[cid]; delete watchers[cid];
      if (voicePeer[cid]) setVoiceMember(cid, { on: false, id: voicePeer[cid] });
      if (autoCid === cid) { autoCid = null; if (S?.auto && !autoRunning) { delete S.auto; S.rev++; toast(tr("結算回合的玩家離線了：請檢查桌面後再繼續。", "The player settling the turn dropped out: check the table before going on.")); } }
      if (wasSeat) { markOnline(); changed(); }
      if (wasSeat || wasWatcher) liveReport(true);
    },
    error: e => {
      // the code is still held by this table's last session (a closed tab is released after a short while): try again
      if (e?.type === "unavailable-id" && hostRetry < 8 && mode === "host" && liveCode === code) {
        hostRetry++;
        if (hostRetry === 1) toast(tr(`代碼 ${code} 還被上一次的連線佔著，正在重試…`, `The code ${code} is still held by the last session; retrying…`));
        try { link?.close(); } catch { /* */ }
        setTimeout(() => { if (mode === "host" && liveCode === code && S) startHost(code); }, 4000);
        return;
      }
      toast(netError(e));
    },
  });
}
let hostAway = false, hostRetry = 0, autoCid = null;
// a connection error in words a player can act on
function netError(e) {
  const t = e?.type || "";
  if (t === "peer-unavailable") return tr("找不到這張桌子：請確認代碼，或請開桌者回到桌上（開桌者在選單按「重新開啟我開的線上桌」，會用同一個代碼重新開桌）。", "That table cannot be found: check the code, or ask the host to come back to the table (“Reopen my online table” in the host's menu reopens it under the same code).");
  if (t === "unavailable-id") return tr("這個代碼正被另一張桌子使用。請回到選單重新開一張線上桌。", "That code is in use by another table. Go back to the menu and host a new online table.");
  if (t === "network" || t === "server-error" || t === "socket-error" || t === "socket-closed") return tr("連不上配對伺服器：請檢查網路後再試一次。", "Cannot reach the matchmaking server: check the network and try again.");
  if (t === "negotiation-failed" || t === "webrtc") return tr("兩邊的網路無法直接連線（可能是公司或學校網路的防火牆）。換一個網路或用手機熱點再試。", "The two networks cannot connect directly (often a work or school firewall). Try another network or a phone hotspot.");
  if (t === "browser-incompatible") return tr("這個瀏覽器不支援線上桌，請改用最新版的 Chrome、Edge、Firefox 或 Safari。", "This browser cannot play online; use a current Chrome, Edge, Firefox or Safari.");
  return tr("連線錯誤：", "Connection error: ") + t;
}
// Undo steps back through this screen's own history. Once someone else has changed the table, that history no
// longer matches it, and undoing would wipe out their move, so it is cleared.
function remoteChange() { hist = []; fut = []; }
let hostSide = null;
// the host's list of who is in voice: one entry per browser, passed to everyone
function setVoiceMember(cid, msg) {
  if (mode !== "host") return;
  const id = String(msg.id || "");
  voiceList = voiceList.filter(m => m.id !== id);
  if (cid !== null && hostSide) { if (msg.on) hostSide.voicePeer[cid] = id; else delete hostSide.voicePeer[cid]; }
  if (msg.on && id) voiceList.push({ id, name: String(msg.name || "").slice(0, 18), seat: Number.isInteger(msg.seat) ? msg.seat : -1, mic: !!msg.mic });
  link?.broadcast({ t: "voices", list: voiceList });
  voice?.update(voiceList, link?.peer());
  liveReport(true);
}
// tell the host that I am at the table, from which seat, and whether my microphone is on; the host tells everyone
function announceVoice() {
  if (!link || !voice?.joined) return;
  const msg = { t: "voice", id: link.id(), on: true, mic: voice.micOn, seat: WATCH ? -1 : ME,
    name: WATCH ? (myWatchName || tr("觀戰者", "Watcher")) : S.names[ME] };
  mode === "host" ? setVoiceMember(null, msg) : link.send(msg);
}
// everyone at an online table is in voice from the start (listening); the microphone is each person's own switch
function joinVoice() { if (!voice || mode === "local") return; voice.join(); announceVoice(); renderOnline(); }
async function toggleMic() {
  if (!voice || mode === "local") return;
  if (voice.micOn) voice.micStop();
  else if (!(await voice.micStart())) { toast(tr("無法使用麥克風：請允許這個網站使用麥克風。", "The microphone is not available: allow this site to use it.")); return; }
  announceVoice(); renderOnline();
}
let myWatchName = "";
// the host tells the server its table is live (the dashboard lists it), at most every few seconds
let lastLive = 0, liveLater = 0;
function liveReport(force = false) {
  if (mode !== "host" || !liveCode || !S) return;
  const now = Date.now();
  clearTimeout(liveLater);
  if (!force && now - lastLive < 8000) { liveLater = setTimeout(() => liveReport(true), 8000 - (now - lastLive)); return; }
  lastLive = now;
  const forgotten = S.stacks?.forgot?.items.length || 0;
  const body = { code: liveCode, since: S.since, soul: S.soul, level: S.level, players: S.players, names: S.names, online: S.online || [],
    watchers: hostSide ? Object.keys(hostSide.watchers).length : 0, watchHost, chapter: S.chapter || 0, table: "v6",
    forgotten, cracks: S.tracks?.crack || 0, voice: voiceList.filter(m => m.mic).length };
  fetch("/api/live", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" }, keepalive: true })
    .then(r => (r.ok ? r.json() : null)).then(j => { if (j?.ended && mode === "host") endedByAdmin(); }).catch(() => {});
}
// an admin ended this table (from the menu or the Dashboard): everyone at it goes back to the menu, and the game is over
let hostEnded = false;
function endedByAdmin() {
  if (hostEnded) return;
  hostEnded = true;
  link?.broadcast({ t: "ended" });
  try { localStorage.removeItem(LS); } catch { /* */ }
  liveCode = null;   // nothing more is reported, and leaving does not overwrite the admin's end
  setTimeout(() => { leaveOnline(); hostEnded = false; S = null; hist = []; fut = []; showMenuScreen(); toast(tr("管理員已結束這一局。", "An admin has ended this game.")); }, 300);
}
// the online table a guest last sat at, so the menu can offer to go back to it (a guest cannot end it)
const GUEST = "nb-guest-table";
const guestTable = () => { try { return JSON.parse(localStorage.getItem(GUEST) || "null"); } catch { return null; } };
const forgetGuestTable = () => { try { localStorage.removeItem(GUEST); } catch { /* */ } };
function liveEnd() {
  clearInterval(liveTimer); liveTimer = 0; clearTimeout(liveLater);
  if (mode === "host" && liveCode) fetch(`/api/live?code=${liveCode}`, { method: "DELETE", keepalive: true }).catch(() => {});
  liveCode = null;
}
window.addEventListener("pagehide", () => liveEnd());
// watching: ask the server for a pass to this table, then join it without a seat
async function startWatch(code) {
  code = String(code || "").toUpperCase();
  let pass = null;
  try { const r = await fetch(`/api/live?token=${code}`, { cache: "no-store" }); const j = r.ok ? await r.json() : null; pass = j?.pass; } catch { /* offline */ }
  if (!pass) { toast(tr("無法取得觀戰資格（需要管理員帳號）。", "Could not get a pass to watch (an admin account is needed).")); return; }
  if (link) leaveOnline();
  myWatchName = tr("管理員", "Admin");
  try { const me = await (await fetch("/api/me", { cache: "no-store" })).json(); if (me?.user) myWatchName = String(me.user).slice(0, 18); } catch { /* */ }
  startGuest(code, myWatchName, pass);
  toast(tr("連線中…", "Connecting…"));
}
// leave the online table this screen is at (voice, the link, the live entry)
function leaveOnline() {
  voice?.stop(); voice = null; voiceList = [];
  liveEnd();
  try { link?.close(); } catch { /* */ }
  link = null; mode = "local"; WATCH = false; watchHost = false; hostSide = null;
}
// the live tables (admins): watch one, from the menu or while watching another
async function liveTablesModal() {
  let j = null;
  try { const r = await fetch("/api/live", { cache: "no-store" }); j = await r.json(); } catch { /* */ }
  const rows = (j?.live || []).filter(t => t.code !== (WATCH ? watchingCode : ""));
  modal(`<h3>${tr("正在進行的線上桌", "Live tables")}</h3>
    ${!j?.ok ? `<p class="muted">${esc(j?.error || tr("無法讀取。", "Could not be read."))}</p>` : !rows.length ? `<p class="muted">${tr("現在沒有其他正在進行的線上桌。", "No other table is being played right now.")}</p>` : ""}
    <div class="livelist">${rows.map(t => `<div class="liverow"><label class="liveend"><input type="checkbox" data-endpick="${esc(t.code)}"> <b>${esc(t.code)}</b></label> <span>${esc(soulName(t.soul))}・${tr(D.LEVELS[t.level]?.zh || "", D.LEVELS[t.level]?.en || "")}・${t.players}${tr(" 人", "p")}</span>
      <small>${t.names.map((n, i) => `${esc(n)}${t.online[i] ? "" : tr("（離線）", " (away)")}`).join("、")}・${tr(`第${"一二三"[t.chapter] || "一"}章`, `ch. ${t.chapter + 1}`)}${t.watchers ? tr(`・觀戰 ${t.watchers}`, ` · ${t.watchers} watching`) : ""}${t.voice ? tr(`・開麥 ${t.voice}`, ` · ${t.voice} mic on`) : ""}</small>
      <button class="primary" data-watch="${esc(t.code)}">${tr("觀戰", "Watch")}</button></div>`).join("")}</div>
    ${rows.length ? `<div class="card-row"><button id="live-end" disabled>${tr("結束所選的遊戲", "End the selected games")}</button><span class="muted small">${tr("勾選一到多張桌子；每張桌子的玩家會回到選單，那一局就此結束。", "Tick one or more tables; their players go back to the menu and the game is over.")}</span></div>` : ""}`);
  document.querySelectorAll("[data-watch]").forEach(b => b.onclick = () => { closeModal(); startWatch(b.dataset.watch); });
  const picks = () => [...document.querySelectorAll("[data-endpick]:checked")].map(c => c.dataset.endpick);
  document.querySelectorAll("[data-endpick]").forEach(c => c.onchange = () => { $("#live-end").disabled = !picks().length; });
  if ($("#live-end")) $("#live-end").onclick = () => endTables(picks()).then(ok => { if (ok) liveTablesModal(); });
}
// an admin ends one or more live tables; each host closes its table at its next report (within a minute)
async function endTables(codes) {
  if (!isAdmin || !codes.length) return false;
  if (!confirm(tr(`結束這 ${codes.length} 張桌子的遊戲（${codes.join("、")}）？玩家會回到選單，之後無法再繼續。`, `End the game at ${codes.length} table${codes.length > 1 ? "s" : ""} (${codes.join(", ")})? Their players go back to the menu and cannot continue.`))) return false;
  try {
    const r = await fetch("/api/live", { method: "POST", body: JSON.stringify({ end: codes }), headers: { "Content-Type": "application/json" } });
    const j = await r.json();
    if (!j?.ok) throw new Error(j?.error || r.status);
    toast(tr(`已結束 ${j.ended.length} 張桌子；玩家會在一分鐘內回到選單。`, `Ended ${j.ended.length} table${j.ended.length > 1 ? "s" : ""}; the players go back to the menu within a minute.`));
    return true;
  } catch (e) { toast(tr("無法結束：", "Could not end them: ") + (e?.message || e)); return false; }
}
let watchingCode = "";
function startGuest(code, name, pass = null, attempt = 0) {
  mode = "guest";
  let seated = false;
  watchingCode = pass ? code : "";
  voice = createVoice({ myId: () => link?.id(), onChange: renderOnline }); voiceList = [];
  link = net.join(code, {
    open: () => link.send(pass ? { t: "hello", name, watch: pass } : { t: "hello", name, cid: net.clientId() }),
    call: c => voice?.incoming(c),
    message: msg => {
      if (msg.t === "voices") { voiceList = msg.list || []; voice?.update(voiceList, link?.peer()); return; }
      if (msg.t === "nowatch") { toast(tr("主持人無法確認你的觀戰資格。", "The host could not confirm your pass to watch.")); return; }
      if (msg.t === "ended") { if (!pass) forgetGuestTable(); leaveOnline(); S = null; showMenuScreen(); toast(tr("這一局已被結束。", "This game has been ended.")); return; }
      if (msg.t === "welcome") { const first = !seated; seated = true; WATCH = !!msg.watch; ME = msg.watch ? 0 : msg.seat; S = msg.S; seeLock(null); hist = []; fut = [];
        if (!msg.watch) try { localStorage.setItem(GUEST, JSON.stringify({ code, name, soul: msg.S.soul, players: msg.S.players, seat: msg.seat, at: Date.now() })); } catch { /* */ }
        const go = () => { buildTable(); $("#tt-code").textContent = WATCH ? tr(`牌桌 ${code}`, `Table ${code}`) : tr(`房間 ${code}`, `Table ${code}`); };
        const arrive = () => { go(); if (first) joinVoice(); };
        first ? enterGame(arrive) : arrive(); }
      else if (msg.t === "state" && seated && msg.S && (msg.force || msg.S.rev >= S.rev)) { const old = S; S = msg.S; seeLock(old); if (!autoRunning) remoteChange(); if (onTable()) { render(); animateChanges(old); } }
      else if ((msg.t === "mv" || msg.t === "mvend") && seated && onTable()) remoteMove(msg);
      else if (msg.t === "full") toast(tr("這張桌子已經坐滿了。", "That table is full."));
    },
    close: () => toast(tr("與主持人的連線中斷了。", "Lost the host.")),
    error: e => {
      if (e?.type === "peer-unavailable" && !seated && attempt < 2) {   // the host may be reconnecting: two more tries
        if (attempt === 0) toast(tr(`正在尋找桌子 ${code}…`, `Looking for table ${code}…`));
        voice?.stop(); voice = null;
        try { link?.close(); } catch { /* */ }
        link = null;
        setTimeout(() => { if (!onTable() || WATCH) startGuest(code, name, pass, attempt + 1); }, 2000);
        return;
      }
      toast(netError(e));
    },
  });
}

// ---------------------------------------------------------------- entering a game
// A veil falls over the screen while the table is laid out, a spider lily opens on it, and the veil lifts onto the
// table. It never blocks the pointer, and it is brief for anyone who prefers reduced motion.
function enterGame(build) {
  document.querySelector(".nb-loading")?.remove();
  const quick = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const v = document.createElement("div");
  v.className = "nb-loading";
  const petals = Array.from({ length: 6 }, (_, i) => `<g transform="rotate(${i * 60} 60 60)"><path class="pt" style="--d:${i * 0.07}s" d="M60 60 C52 44 50 26 60 10 C70 26 68 44 60 60 Z"/></g>`).join("");
  const stamens = Array.from({ length: 6 }, (_, i) => { const a = (i * 60 + 30) * Math.PI / 180;
    return `<path class="st" style="--d:${0.45 + i * 0.05}s" d="M60 60 Q${(60 + 30 * Math.cos(a - 0.3)).toFixed(1)} ${(60 + 30 * Math.sin(a - 0.3)).toFixed(1)} ${(60 + 50 * Math.cos(a)).toFixed(1)} ${(60 + 50 * Math.sin(a)).toFixed(1)}"/>`; }).join("");
  v.innerHTML = `<div class="nb-lily"><svg viewBox="0 0 120 120" aria-hidden="true">${petals}${stamens}<circle class="core" cx="60" cy="60" r="5"/></svg>
    <p>${tr("擺渡人點起燈，走向河岸……", "The Ferrymen light their lamps and walk down to the river…")}</p></div>`;
  document.body.appendChild(v);
  build();
  setTimeout(() => v.classList.add("out"), quick ? 150 : 1100);
  setTimeout(() => v.remove(), quick ? 450 : 1700);
}

// ---------------------------------------------------------------- lobby
// Choosing a soul and a difficulty, to help the players pick: the two difficulties side by side, the hand size by
// player count, and each soul's special rule
function chooseTables() {
  const L = D.LEVELS, row = (h, cells) => `<tr><th>${h}</th>${cells.map(c => `<td>${c}</td>`).join("")}</tr>`;
  return `<section class="choose"><h2>${tr("選擇亡魂與難度", "Choosing a soul and a difficulty")}</h2>
    <table><thead><tr><th>${tr("難度", "Difficulty")}</th>${L.map(l => `<th>${tr(l.zh, l.en)}</th>`).join("")}</tr></thead><tbody>
      ${row(tr("霧勢加值", "Fog modifier"), L.map(l => (l.fog < 0 ? "−1" : "+0")))}
      ${row(tr("遺忘張數上限", "Forgotten limit"), L.map(l => tr(`${l.dissolve} 張`, `${l.dissolve} cards`)))}
      ${row(tr("裂痕數上限", "Crack limit"), L.map(l => tr(`${l.cracks} 個`, String(l.cracks))))}
      ${row(tr("黑水標記", "Black water markers"), L.map(l => tr(`${l.bw} 個`, String(l.bw))))}
      ${row(tr("行動", "Actions"), [tr("第一章 4、之後 3；單人 5", "4 in chapter I, then 3; solo 5"), tr("3；單人 4", "3; solo 4")])}
      ${row(tr("關鍵記憶", "Key memories"), [tr("少取 1 朵花（至少 1）", "1 flower less (at least 1)"), tr("照卡面取花", "as printed")])}
      ${row(tr("結局卡", "Endings"), L.map(l => tr(`抽 ${l.endings} 選 1`, `draw ${l.endings}, choose 1`)))}
      ${row(tr("兩岸都有怨念的格子", "Resentment on both banks"), [tr("亡魂可以走進去", "the soul may enter"), tr("用破浪標記強行前進（每人整局一次）", "force forward with a wave marker (once each per game)")])}
    </tbody></table>
    <p class="muted small">${tr("新手的第一局：選「無名渡河」和簡單難度。", "For a first game: choose the Nameless Crossing at Easy.")}</p>
    <table><thead><tr><th>${tr("人數", "Players")}</th>${[1, 2, 3, 4].map(n => `<th>${n}</th>`).join("")}</tr></thead><tbody>
      ${row(tr("手牌上限", "Hand size"), [1, 2, 3, 4].map(n => D.HAND[n]))}
    </tbody></table>
    <table class="souls"><thead><tr><th>${tr("亡魂", "Soul")}</th><th>${tr("特色規則", "Special rule")}</th></tr></thead><tbody>
      ${D.SOUL_ORDER.map(k => `<tr><th>${esc(soulName(k))}</th><td>${esc(soulTrait(k))}</td></tr>`).join("")}
    </tbody></table></section>`;
}
function showMenuScreen() {
  document.body.classList.remove("on-table");
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(LS) || "null"); } catch { /* */ }
  if (link) leaveOnline();
  const gt = guestTable();
  // A saved table, or one joined, leaves the menu only when its game is over (its host ended it, or an admin did). A host
  // who merely stepped away keeps the joined table on the menu, with a note that it is not open right now.
  for (const [c, own] of [[saved?.code, true], [gt?.code, false]]) if (c) fetch(`/api/live?status=${c}`, { cache: "no-store" }).then(r => (r.ok ? r.json() : null)).then(j => {
    if (!j?.ok || onTable()) return;
    if (own && j.endedByAdmin) { try { localStorage.removeItem(LS); } catch { /* */ } showMenuScreen(); toast(tr("管理員已結束你開的那一局。", "An admin has ended the game you hosted.")); return; }
    if (!own && (j.endedByAdmin || j.final)) { forgetGuestTable(); showMenuScreen(); toast(tr(`線上桌 ${c} 的這一局已經結束。`, `The game at online table ${c} has ended.`)); return; }
    const note = !own && $("#lb-gt-note");
    if (note) note.textContent = j.live ? tr("・開桌者在桌上，可以回去", " · the host is at the table") : tr("・開桌者目前不在桌上：請他在選單按「重新開啟我開的線上桌」", " · the host is not at the table right now: ask them to press “Reopen my online table” in their menu");
  }).catch(() => {});
  const app = $("#app");
  app.innerHTML = `<div class="lobby">
    <h1>${icon("nb-bloom")} ${tr("彼岸花渡", "Netherbloom")} <small>${tr("線上桌面", "online table")}</small></h1>
    <p class="muted">${tr("這是一張虛擬的實體桌面：牌、板塊與指示物都由你們親手移動。行動做完後，任何一位玩家都可以按「自動結算回合」，讓程式依規則執行回合結束。", "A virtual physical table: you move the cards, tiles and tokens yourselves. When the actions are done, any player can press “Auto End Turn” to have the end of the turn carried out by the rules.")}</p>
    ${gt || saved?.soul ? `<fieldset class="resume"><legend>${tr("繼續之前的遊戲", "Pick up a game")}</legend>
      ${gt ? `<div class="card-row"><button id="lb-rejoin" class="primary">${tr(`回到線上桌 ${esc(gt.code)}`, `Back to online table ${esc(gt.code)}`)}</button><span class="muted">${tr("你加入的桌", "A table you joined")}・${esc(soulName(gt.soul))}・${gt.players}${tr(" 人", "p")}<span id="lb-gt-note"></span></span></div>` : ""}
      ${saved?.soul ? `<div class="card-row"><button id="lb-resume" class="primary">${saved.code && saved.players > 1 ? tr(`重新開啟我開的線上桌 ${esc(saved.code)}`, `Reopen my online table ${esc(saved.code)}`) : tr("繼續這台裝置上的遊戲", "Continue the game on this device")}</button><button id="lb-end">${tr("結束遊戲", "End the game")}</button><span class="muted">${saved.code && saved.players > 1 ? tr("你開的桌，用同一個代碼重新開桌", "The table you hosted, reopened under the same code") : tr("在這台裝置上玩的桌", "A table played on this device")}・${esc(soulName(saved.soul))}・${saved.players}${tr(" 人", "p")}</span></div>` : ""}
    </fieldset>` : ""}
    <fieldset><legend>${tr("新的一局", "New game")}</legend>
      <label>${tr("亡魂", "Soul")} <select id="lb-soul">${D.SOUL_ORDER.map(s => `<option value="${s}">${esc(soulName(s))}</option>`).join("")}</select></label>
      <label>${tr("難度", "Difficulty")} <select id="lb-level">${D.LEVELS.map((l, i) => `<option value="${i}"${i === 0 ? " selected" : ""}>${tr(l.zh, l.en)}</option>`).join("")}</select></label>
      <label>${tr("人數", "Players")} <select id="lb-players">${[1, 2, 3, 4].map(n => `<option${n === 2 ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      <div id="lb-names"></div>
      ${isAdmin ? `<label class="adminopt"><input type="checkbox" id="lb-watchhost"> ${tr("主持但不參與（管理員）：開線上桌後只觀戰；某個座位沒人時可以代打", "Host without playing (admin): watch the online table; play a seat only while it is empty")}</label>` : ""}
      <div class="card-row"><button id="lb-local" class="primary">${tr("在這台裝置開桌", "Open the table here")}</button>
      <button id="lb-host">${tr("開線上桌（其他人用代碼加入）", "Host online (others join with a code)")}</button></div>
    </fieldset>
    ${isAdmin ? `<fieldset><legend>${tr("觀戰與結束（管理員）", "Watch and end (admin)")}</legend><button id="lb-live">${tr("查看正在進行的線上桌", "See the live tables")}</button><span class="muted small">${tr("可以觀戰，也可以結束一到多張桌子；後台也能這麼做。", "Watch them, or end one or more; the Dashboard can do the same.")}</span></fieldset>` : ""}
    <fieldset><legend>${tr("加入線上桌", "Join an online table")}</legend>
      <label>${tr("代碼", "Code")} <input id="lb-code" maxlength="5" size="6"></label>
      <label>${tr("你的名字", "Your name")} <input id="lb-myname" maxlength="18" size="12"></label>
      <button id="lb-join">${tr("加入", "Join")}</button></fieldset>
    ${chooseTables()}
    <aside class="tt-drawer lobby-drawer hidden" id="tt-drawer"></aside>
    <div class="tt-modal hidden" id="tt-modal"></div>
    <p class="muted small">${tr("開桌時，元件已經分類放好，還沒洗牌。準備步驟見規則書「遊戲準備」。", "When the table opens, the components are sorted but not shuffled. The rulebook's set-up section has the steps.")}</p>
  </div>`;
  const names = () => {
    const n = +$("#lb-players").value;
    $("#lb-names").innerHTML = Array.from({ length: n }, (_, i) => `<label>${tr(`擺渡人 ${i + 1}`, `Ferryman ${i + 1}`)} <input data-name="${i}" maxlength="18" size="10" value="${tr(`擺渡人 ${i + 1}`, `Ferryman ${i + 1}`)}"></label>`).join("");
  };
  $("#lb-players").onchange = names; names();
  const opts = () => ({ soul: $("#lb-soul").value, level: +$("#lb-level").value, players: +$("#lb-players").value,
    names: [...document.querySelectorAll("[data-name]")].map(i => i.value.trim() || i.defaultValue) });
  if ($("#lb-rejoin")) $("#lb-rejoin").onclick = () => { startGuest(gt.code, gt.name); toast(tr("連線中…", "Connecting…")); };
  // an online game the host saved reopens online under the same code, so the others can come back to their seats
  if ($("#lb-resume")) $("#lb-resume").onclick = () => enterGame(() => {
    S = saved; delete S.auto; ME = 0; hist = []; fut = [];
    if (saved.code && saved.players > 1) { watchHost = false; WATCH = false; hostRetry = 0; startHost(saved.code); buildTable(); saveLocal(); joinVoice(); liveReport(true); }
    else { mode = "local"; buildTable(); }
  });
  // end the saved game for good (it cannot be continued afterwards)
  if ($("#lb-end")) $("#lb-end").onclick = () => {
    if (!confirm(tr("結束這一局？存檔會被刪除，之後無法再繼續。", "End this game? Its save is deleted and it cannot be continued."))) return;
    try { localStorage.removeItem(LS); } catch { /* */ }
    if (saved.code) fetch(`/api/live?code=${saved.code}&final=1`, { method: "DELETE", keepalive: true }).catch(() => {});   // its guests' menus drop it
    S = null; hist = []; fut = [];
    showMenuScreen(); toast(tr("這一局已結束。", "The game has ended."));
  };
  $("#lb-local").onclick = () => enterGame(() => { newTable(opts()); ME = 0; mode = "local"; hist = []; fut = []; buildTable(); saveLocal(); track("start"); });
  $("#lb-host").onclick = () => {
    const o = opts();
    if (o.players < 2) { toast(tr("線上桌需要 2–4 人。", "Online tables need 2–4 players.")); return; }
    const wh = isAdmin && !!$("#lb-watchhost")?.checked;
    if (wh) myWatchName = tr("主持人", "Host");
    enterGame(() => { newTable(o); ME = 0; hist = []; fut = []; watchHost = wh; WATCH = wh; const code = net.newCode(); startHost(code); buildTable(); saveLocal(); joinVoice(); liveReport(true); track("start"); });
  };
  if ($("#lb-live")) $("#lb-live").onclick = liveTablesModal;
  $("#lb-join").onclick = () => {
    const code = $("#lb-code").value.trim().toUpperCase();
    if (code.length !== 5) { toast(tr("請輸入 5 個字母的代碼。", "Enter the 5-letter code.")); return; }
    startGuest(code, $("#lb-myname").value.trim());
    toast(tr("連線中…", "Connecting…"));
  };
}

// ---------------------------------------------------------------- play log (who opened which table; nothing about the game itself)
function track(ev) {
  if (!S) return;
  S.sid ||= uid("g");
  const body = JSON.stringify({ sid: S.sid, ev, mode, players: S.players, soul: S.soul, lantern: S.level + 1, names: S.names, table: "v6" });
  fetch("/api/track", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
}

// ---------------------------------------------------------------- misc
function toast(m) {
  const t = $("#toasts");
  if (!t) return;
  const d = document.createElement("div"); d.className = "toast"; d.textContent = m; t.appendChild(d);
  setTimeout(() => d.remove(), 3200);
}
let isAdmin = false;
function toggleLang() {
  LANG = LANG === "zh" ? "en" : "zh"; markLang();
  try { localStorage.setItem("nb-lang", LANG); } catch { /* */ }
  const lb = $("#btn-lang");
  if (lb) lb.textContent = LANG === "zh" ? "English" : "中文";
  labelTopbar();
  S && onTable() ? buildTable() : showMenuScreen();
}
function labelTopbar() {
  if ($("#btn-rules")) $("#btn-rules").textContent = tr("規則書", "Rulebook");
  if ($("#btn-aid")) $("#btn-aid").textContent = tr("玩家輔助卡", "Player Aid");
}
async function boot() {
  try {
    const svg = await (await fetch("/assets/symbols.svg")).text();
    const rays = `<symbol id="nb-rays" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.4" fill="currentColor"/><g stroke="currentColor" stroke-width="1.9" stroke-linecap="round">${
      Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, r1 = i % 2 ? 7 : 6.6, r2 = i % 2 ? 9.6 : 11.4;
        return `<line x1="${(12 + r1 * Math.cos(a)).toFixed(2)}" y1="${(12 + r1 * Math.sin(a)).toFixed(2)}" x2="${(12 + r2 * Math.cos(a)).toFixed(2)}" y2="${(12 + r2 * Math.sin(a)).toFixed(2)}"/>`; }).join("")}</g></symbol>`;
    const holder = document.createElement("div"); holder.style.display = "none"; holder.innerHTML = svg.replace("</svg>", rays + "</svg>"); document.body.prepend(holder);
  } catch { /* icons are optional */ }
  const lb = $("#btn-lang");
  if (lb) {
    lb.textContent = LANG === "zh" ? "English" : "中文";
    lb.onclick = toggleLang;
  }
  labelTopbar();
  if ($("#btn-rules")) $("#btn-rules").onclick = () => openDrawer("rules");
  if ($("#btn-aid")) $("#btn-aid").onclick = () => openDrawer("aid");
  window.addEventListener("resize", () => { if (S && onTable()) fit(); });
  const watchParam = new URLSearchParams(location.search).get("watch");
  if (watchParam) history.replaceState(null, "", location.pathname);
  fetch("/api/me", { cache: "no-store" }).then(r => (r.ok ? r.json() : null)).then(me => {
    if (me?.admin) { isAdmin = true; $("#btn-dash")?.classList.remove("hidden"); $("#tt-dash")?.classList.remove("hidden"); if (!onTable()) showMenuScreen(); else adminTools(); }
    if (watchParam) startWatch(watchParam);
  }).catch(() => {});
  showMenuScreen();
}
boot();

export const _test = { newTable: o => { newTable(o); return S; }, deckIds, cardInfo: ck => cardInfo(ck), itemHtml, putAt, boardOf, endingCheck, chapterThread, buildSnaps, setS: x => { S = x; }, bookPageHtml, story: storyHtml };
