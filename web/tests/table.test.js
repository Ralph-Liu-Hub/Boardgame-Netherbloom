// Checks the table's component data against the V6 rulebook and components, and the automatic parts that need no browser.
import assert from "node:assert/strict";
import * as D from "../public/assets/table-data.js";
import { MEMORIES, KEYS, ENDINGS, MIST_DECKS, HARSH } from "../public/assets/table-cards.js";
import { BOOK, GATES, threadOf, lineFor } from "../public/assets/table-book.js";
import { PROLOGUE } from "../public/assets/table-prologue.js";
import { STEPS, PHASES } from "../public/assets/table-hints.js";
import * as R from "../public/assets/rules-v6.js";

const count = o => Object.values(o).reduce((a, n) => a + n, 0), SOULS = ["open", "child", "garland", "king", "bride"];
const zhOnly = s => /[\u4e00-\u9fff]/.test(s);

// the component list: 40 memories, 45 key memories, 25 endings, 59 mist cards, 5 titles, 2 difficulties, 31 tiles
assert.equal(MEMORIES.length, 40);
assert.equal(KEYS.length, 45);
assert.equal(ENDINGS.length, 25);
assert.equal(HARSH.length, 8, "8 Harsh Mist");
assert.equal(MIST_DECKS.reduce((a, d) => a + count(d), 0) + HARSH.length, 59, "59 mist cards");
for (const k of [...HARSH, ...MIST_DECKS.flatMap(d => Object.keys(d))]) assert.ok(D.MIST_CARDS[k], `mist card ${k}`);
assert.equal(D.TITLES.length, 5);
assert.deepEqual(D.LEVELS.map(l => [l.en, l.fog, l.dissolve, l.cracks, l.bw, l.endings, !!l.wave]), [["Easy", -1, 15, 4, 4, 3, false], ["Hard", 0, 13, 3, 3, 2, true]]);
assert.deepEqual([1, 2, 3, 4].map(p => D.HAND[p]), [7, 6, 6, 5], "hand limits");
assert.deepEqual([0, 1].map(l => [1, 2, 3, 4].map(p => D.actionsFor(l, p, 0))), [[5, 4, 4, 4], [4, 3, 3, 3]], "actions in chapter I");
assert.deepEqual([0, 1].map(l => [1, 2, 3, 4].map(p => D.actionsFor(l, p, 1))), [[5, 3, 3, 3], [4, 3, 3, 3]], "actions later");
assert.deepEqual(D.GATE_BEFORE, [5, 9, 14]);
assert.equal(D.KNOT_LIMIT, 7);

// every card has its words in both languages; Oblivion memories have no field, the others have one
const words = (o, zh, en, what) => { for (const k of zh) assert.ok(zhOnly([o[k]].flat().join()), `${what}: ${k}`); for (const k of en) { const t = [o[k]].flat().join(); assert.ok(t.trim() && !zhOnly(t), `${what}: ${k} "${t}"`); } };
for (const m of MEMORIES) {
  words(m, ["zh", "tz"], ["en", "te"], m.id);
  assert.equal(!!m.f, m.th !== 2, `${m.id}: only Obsession and Acceptance have a field`);
  if (m.f) words(m, ["bz"], ["be"], m.id);
}
for (const s of SOULS) {
  for (const ch of [0, 1, 2]) assert.equal(KEYS.filter(k => k.soul === s && k.ch === ch).length, 3, `${s} chapter ${ch + 1}: 3 key memories`);
  assert.equal(ENDINGS.filter(e => e.soul === s).length, 5, `${s}: 5 endings`);
  assert.ok(D.SOULS[s] && PROLOGUE[s].zh && PROLOGUE[s].en, `${s}: its soul card and prologue`);
}
for (const k of KEYS) { words(k, ["zh", "tz", "sz"], ["en", "te", "se"], k.id); assert.ok(k.n >= 1, `${k.id} takes off flowers`); }
for (const e of ENDINGS) { words(e, ["zh", "cz", "sz"], ["en", "ce", "se"], `${e.soul} ending ${e.k}`); assert.equal(e.cz.length, e.ce.length); }
for (const [k, m] of Object.entries(D.MIST_CARDS)) { words(m, ["zh"], ["en"], k); assert.ok(m.fog >= 0 && m.fog <= 2, `${k}: fog ${m.fog}`); }

// tile pools fill every bank for every player count
for (const players of [1, 2, 3, 4]) {
  const specials = [1, 2, 3, 4].map(p => D.specialsFor(p).length)[players - 1];
  assert.equal(specials, players === 2 ? 2 : 3, `${players} players: special tiles`);
}
assert.equal(D.TILE_POOLS.reduce((a, p) => a + count(p.pool), 0) + D.SPECIAL_TILES.length, 31, "31 bank tiles");
for (const players of [1, 2, 3, 4]) D.TILE_POOLS.forEach((p, r) => {
  const special = D.SPECIAL_TILES.filter(t => t.section === r && D.specialsFor(players).includes(t.sp)).length;
  assert.ok(count(p.pool) + special >= p.spaces.length * 2, `section ${r + 1}: enough tiles for both banks (${players} players)`);
});

// the Book: every chapter has its lines, and every field and thread a table can produce finds one
const FIELDS = [...new Set(MEMORIES.filter(m => m.f).map(m => m.f))];
assert.equal(FIELDS.length, 4);
for (const s of SOULS) BOOK[s].forEach((page, ch) => {
  assert.equal(page.cells.length, 2, `${s} ${ch}: two memory cells`);
  page.cells.forEach((cell, i) => {
    for (const f of s === "open" ? FIELDS : cell.f) for (const now of [0, 1, 2]) for (const last of ch ? [0, 1, 2] : [null]) {
      const line = lineFor(cell, f, now, last);
      assert.ok(line && zhOnly(line.s[0]) && !zhOnly(line.s[1]), `${s} chapter ${ch + 1} cell ${i + 1}: a line for ${f} (thread ${now}, before ${last})`);
    }
  });
});
assert.equal(GATES.length, 3);
assert.deepEqual([threadOf([0]), threadOf([1, 1, 0]), threadOf([0, 1])], [0, 1, 2], "the chapter's thread: the majority, a tie is Oblivion");

// the hints read in both languages at every table
for (const st of STEPS) for (const players of [1, 2, 3, 4]) for (const lv of [0, 1]) for (const g of ["zh", "en"]) {
  const html = st.body({ players, level: D.LEVELS[lv], soul: "child", ch: 0, hand: D.HAND[players], actions: D.actionsFor(lv, players, 0), specials: D.specialsFor(players) }, g);
  assert.ok(!/undefined|NaN|\[object/.test(html), st.en); if (g === "en") assert.ok(!zhOnly(html), st.en);
}
assert.ok(PHASES.every(p => STEPS.some(s => s.phase === p.key)));
// the rulebooks never name a version
for (const [k, html] of Object.entries(R)) { const text = html.replace(/base64,[^"]+/g, ""); assert.ok(!/V[56]/.test(text), k); if (k.endsWith("_EN")) assert.ok(!zhOnly(text), k); }
console.log("table data ok");
