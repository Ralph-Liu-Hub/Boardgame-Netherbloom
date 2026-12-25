// Auto End Turn: every player at the table has the button, and it carries out the end of a turn by the rulebook.
// Each scene below starts from the same set-up table, moves a few pieces, presses the button and checks the outcome.
const { chromium } = require("playwright");
const BASE = process.env.BASE || "http://localhost:8765";
const PARTS = 6;

// runs in the page: `scene` is a function's source; T is the table, H the helpers below
const SCENE = async ({ base, body, answers }) => {
  const T = window.__nbTest, S = () => T.state(), sleep = ms => new Promise(ok => setTimeout(ok, ms));
  T.speed(0);
  T.set(s => { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, JSON.parse(base)); });
  const near = (snap, f = () => true, d = 8) => { const p = T.snapPos(snap); return Object.values(S().items).find(i => S().where[i.id] === "t" && f(i) && Math.hypot(i.x - p.x, i.y - p.y) < d); };
  const top = sid => S().stacks[sid].items.at(-1);
  const H = {
    T, S, near, top,
    soul: sp => T.put(Object.values(S().items).find(i => i.tk === "soul").id, "soul" + sp),
    tile: (b, face = 1, kind) => T.set(s => { const t = near("bank" + b, i => i.kind === "tile"); if (t) { t.face = face; t.tk = kind || (["field", "frost", "ember", "stony"].includes(t.tk) ? "fertile" : t.tk); } }),
    flower: (...bs) => bs.forEach(b => { H.tile(b); const old = near("bank" + b, i => i.tk === "root"); T.put(old ? old.id : top("bin_root"), "bank" + b, { face: 1 }); }),
    root: (...bs) => bs.forEach(b => { H.tile(b); T.put(top("bin_root"), "bank" + b, { face: 0 }); }),
    res: (...bs) => bs.forEach(b => { H.tile(b); const old = near("bank" + b, i => i.tk === "root"); if (old) T.stack(old.id, "bin_root"); T.put(top("bin_res"), "bank" + b); }),
    clear: (...bs) => bs.forEach(b => { const old = near("bank" + b, i => i.tk === "root"); if (old) T.stack(old.id, "bin_root"); }),
    water: sp => T.put(Object.values(S().items).find(i => i.tk === "bw" && S().where[i.id] === "t" && [0, 1, 2, 3].some(k => near("bwsup" + k, x => x === i))).id, "water" + sp),
    mem: (b, id) => { id ||= S().stacks.deck.items[0]; T.put(id, "mem" + b, { face: 1 }); return id; },
    fog: b => T.put(Object.values(S().items).find(i => i.tk === "fogm").id, "fogm" + b),
    mist: (k, snap = "mistfront") => T.set(s => { const i = near(snap, x => x.ck?.startsWith("mist:"), 40); i.ck = "mist:" + k; }),
    forgotten: n => { for (let i = 0; i < n; i++) T.stack(S().stacks.deck.items[0], "forgot"); },
    title: (k, q) => T.area(Object.values(S().items).find(i => i.ck === "title:" + k).id, q),
    token: (tk, q) => T.area(Object.values(S().items).find(i => i.tk === tk).id, q),
    write: (ch, n, th) => { const id = [...S().stacks.deck.items, ...S().hands.flat()].find(x => { const m = T.meta(S().items[x].ck.split(":")[1]); return m.f && (th === undefined || m.th === th); }); T.put(id, `node${ch}_${n}`, { face: 1 }); return id; },
    key: ch => { const k = near("key" + ch, i => i.ck?.startsWith("key:"), 40); T.put(k.id, `node${ch}_key`, { face: 1 }); return k.id; },
    knots: (a, b, c) => T.set(s => Object.assign(s.tracks, { knot0: a, knot1: b, knot2: c })),
    B: () => T.board(), n: sid => S().stacks[sid].items.length,
  };
  H.mist("parts");
  const f = new Function("H", "return (" + body + ")(H)");
  const { check } = f(H) || {};
  const before = JSON.parse(JSON.stringify(S())), asked = [];
  document.querySelector("#tt-endturn").click();
  const t0 = performance.now();
  do {
    await sleep(0);
    const c = [...document.querySelectorAll("#tt-modal:not(.hidden) [data-ask]")];
    if (c.length) {
      const title = document.querySelector("#tt-modal h3")?.textContent || "";
      asked.push(title + " | " + document.querySelector("#tt-modal").textContent);
      const k = Object.keys(answers || {}).find(k => title.includes(k)), v = k === undefined ? 0 : answers[k];
      (c[Array.isArray(v) ? v.shift() ?? 0 : v] || c[0]).click();
    }
    if (performance.now() - t0 > 15000) return ["stuck at: " + document.querySelector("#tt-modal")?.textContent.slice(0, 100)];
  } while (T.busy() || document.querySelector("#tt-modal:not(.hidden)"));
  const bad = [];
  check?.((c, m) => { if (!c) bad.push(m + " | log: " + S().log.slice(-7).map(l => l.m).join(" / ")); }, before, asked);
  return bad;
};

// [name, options {level, players, soul, answers}, scene]
const HARD2 = { soul: "open", level: "1", players: "2" }, EASY2 = { soul: "open", level: "0", players: "2" };
const SCENES = [
  ["a flower ahead: the soul moves, no fog comes on", HARD2, H => { H.mist("fogret"); return { check: (ok, b) => {
    ok(H.B().soul === 1, "the soul is on space 1"); ok(H.B().fm === -1, "the fog marker has not moved"); ok(H.n("forgot") === 0, "nothing is forgotten");
    ok(H.S().hands[0].length === 6, "the hand is 6"); ok(H.S().where[Object.values(H.S().items).find(i => i.tk === "oar").id] === "a:1", "the oar passed"); ok(H.S().turn === b.turn + 1, "the turn counted");
    ok(H.n("mistdis") === 1 && H.near("mistfront", i => i.ck?.startsWith("mist:"), 40), "the mist went to its discard and a new one is up"); } }; }],
  ["it draws up to the hand limit", HARD2, H => { for (const id of H.S().hands[0].slice(0, 4)) H.T.stack(id, "discard"); return { check: ok => ok(H.S().hands[0].length === 6, "6 cards in hand") }; }],
  ["the deck is empty: the discard pile is shuffled in", HARD2, H => { for (const id of [...H.S().stacks.deck.items]) H.T.stack(id, "discard"); for (const id of H.S().hands[0].slice(0, 2)) H.T.stack(id, "discard"); return { check: ok => { ok(H.S().hands[0].length === 6, "6 cards in hand"); ok(H.n("discard") === 0, "the discard pile is gone"); } }; }],
  ["no flower ahead, a flower on its space: nothing forgotten, the fog takes space 1's flowers one by one", HARD2, H => { H.soul(1); H.mist("silence"); return { check: ok => {
    ok(H.B().soul === 1, "the soul stays"); ok(H.n("forgot") === 0, "nothing is forgotten"); ok(!H.B().bank(1, "L").bloom && H.B().bank(1, "L").root && H.B().bank(1, "R").bloom, "fog 1: only the left flower turns back into a root"); ok(H.B().fm === -1, "the marker stays before space 1"); } }; }],
  ["no flower anywhere: forget 1", HARD2, H => { H.soul(1); H.clear("1L", "1R"); return { check: ok => { ok(H.n("forgot") === 1, "1 forgotten"); ok(H.S().facts.stuck === 1, "counted"); } }; }],
  ["the fog goes bank by bank, takes the roots and loses the memories", HARD2, H => { H.soul(3); H.flower("3L", "2R"); H.fog("1R"); H.clear("1L", "1R"); const m = H.mem("2R"); H.mist("fogret"); return { check: ok => {
    ok(H.B().fm === 3, "the marker stands on space 2 right, not " + H.B().fm); ok(H.B().bank(2, "R").fog && !H.B().bank(2, "R").bloom, "2R is fog again without its flower"); ok(H.S().where[m] === "s:forgot", "its memory is forgotten"); ok(H.B().bank(3, "L").bloom, "3L is untouched"); } }; }],
  ["the fog first takes back what was opened behind its marker", HARD2, H => { H.soul(4); H.flower("4L"); H.fog("3R"); H.clear("1L", "1R"); ["2L", "2R", "3L", "3R"].forEach(b => H.tile(b, 0)); H.root("2R"); H.mist("silence"); return { check: ok => {
    ok(H.B().bank(2, "R").fog && !H.B().bank(2, "R").root, "2R was taken first"); ok(H.B().fm === 5, "the marker stays on 3R"); } }; }],
  ["easy: the fog is 1 weaker", EASY2, H => { H.soul(1); H.mist("silence"); return { check: ok => ok(H.B().bank(1, "L").bloom && H.B().bank(1, "R").bloom, "fog 1 - 1 = 0") }; }],
  ["ember: 2 points of fog, frost never wilts", HARD2, H => { H.soul(3); H.flower("3L", "2L", "2R"); H.tile("2L", 1, "frost"); H.tile("2R", 1, "ember"); H.fog("1R"); H.clear("1L", "1R"); H.mist("fogret"); return { check: ok => { ok(H.B().bank(2, "L").bloom, "the frost flower holds"); ok(H.B().bank(2, "R").root, "the ember flower took 2 points"); } }; }],
  ["both banks of the soul's space in the fog: forget 1 more", HARD2, H => { H.soul(2); H.tile("2L", 0); H.tile("2R", 0); return { check: ok => ok(H.n("forgot") === 2, "1 for not moving and 1 for the fog, not " + H.n("forgot")) }; }],
  ["black water stops the soul", HARD2, H => { H.soul(1); H.flower("2L"); H.water(2); return { check: ok => ok(H.B().soul === 1 && H.n("forgot") === 0, "it stays by its flower") }; }],
  ["black water on a space with both banks planted is cleared", HARD2, H => { H.root("3L", "3R"); H.water(3); return { check: ok => ok(!H.B().water(3), "cleared") }; }],
  ["resentment between two flowers is cleared, others stay", HARD2, H => { H.flower("4L", "6L"); H.res("5L", "9L"); return { check: ok => { ok(!H.B().bank(5, "L").res, "5L is cleared"); ok(H.B().bank(9, "L").res, "9L stays"); } }; }],
  ["stopping beside resentment: 1 crack", HARD2, H => { H.soul(1); H.flower("2L"); H.res("2R"); return { check: ok => ok(H.B().soul === 2 && H.S().tracks.crack === 1, "1 crack") }; }],
  ["the shield takes the crack", HARD2, H => { H.soul(1); H.flower("2L"); H.res("2R"); H.token("shield", 1); return { check: ok => ok(H.S().tracks.crack === 0 && H.n("bin_shield") === 1, "no crack; the shield is gone") }; }],
  ["hold fast: nothing forgotten, and it ends when its placer's turn begins", HARD2, H => { H.soul(1); H.clear("1L", "1R"); H.token("hold", 1); return { check: ok => ok(H.n("forgot") === 0 && H.n("bin_hold") === 1, "held, then back in the supply") }; }],
  ["the shut gate: forget 1 even with a flower on its space", HARD2, H => { H.soul(4); H.flower("4L", "5L"); H.token("hold", 0); return { check: ok => ok(H.B().soul === 4 && H.n("forgot") === 1, "stopped, 1 forgotten") }; }],
  ["the open gate: the thread, the reward, the next chapter and its mist", { ...HARD2, soul: "child" }, H => { H.soul(4); H.flower("4L", "5L"); H.write(0, 1, 0); H.key(0); H.water(7); H.water(8); return { check: ok => {
    ok(H.B().soul === 5 && H.S().chapter === 1 && H.S().passed[0], "through the gate into chapter 2"); ok(!H.B().water(7) && !H.B().water(8), "Obsession: 2 black water removed"); ok(H.near("mistfront", i => i.deck === 1, 40), "the mist ahead comes from the Thick Mist"); } }; }],
  ["an Oblivion chapter removes 3 forgotten cards", { ...HARD2, soul: "child" }, H => { H.soul(4); H.flower("4L", "5L"); H.key(0); H.forgotten(3); return { check: ok => ok(H.n("forgot") === 0 && H.n("box") >= 3, "3 to the box") }; }],
  ["an Acceptance chapter unties 6 knots", { ...HARD2, soul: "child" }, H => { H.soul(4); H.flower("4L", "5L"); H.write(0, 1, 1); H.key(0); H.knots(4, 3, 2); return { check: ok => ok(H.S().tracks.knot0 + H.S().tracks.knot1 + H.S().tracks.knot2 === 3, "9 - 6 = 3") }; }],
  ["the Nameless Crossing chooses its thread", { ...HARD2, answers: { 過門: 2 } }, H => { H.soul(4); H.flower("4L", "5L"); H.key(0); return { check: (ok, b, asked) => { ok(asked.some(a => a.includes("過門")), "it asked"); ok(H.S().threads[0] === 2, "Oblivion was chosen"); } }; }],
  ["6 forgotten: a second step onto a flower", HARD2, H => { H.flower("2L"); H.forgotten(6); return { check: ok => ok(H.B().soul === 2, "on space 2") }; }],
  ["6 forgotten: no second step without a flower", HARD2, H => { H.forgotten(6); return { check: ok => ok(H.B().soul === 1 && H.S().tracks.crack === 0, "on space 1") }; }],
  ["10 forgotten: always a second step, 1 crack without a flower", HARD2, H => { H.forgotten(10); return { check: ok => ok(H.B().soul === 2 && H.S().tracks.crack === 1, "on space 2 with 1 crack") }; }],
  ["the second step never passes a shut gate", HARD2, H => { H.soul(3); H.flower("4L", "5L"); H.forgotten(10); return { check: ok => ok(H.B().soul === 4 && H.S().tracks.crack === 0, "stops on 4") }; }],
  ["the cannot-move marker on II: stays, forgets 2, marker back", HARD2, H => { H.T.put(H.top("bin_stuck"), "stuck1"); return { check: ok => ok(H.B().soul === 0 && H.n("forgot") === 2 && H.n("bin_stuck") === 1, "stayed, forgot 2") }; }],
  ["hard: resentment on both banks stops the soul unless a wave marker is spent", { ...HARD2, answers: { 強行前進: 0 } }, H => { H.soul(1); H.res("2L", "2R"); return { check: ok => { ok(H.B().soul === 2 && H.S().tracks.crack === 1, "forced onto space 2 with 1 crack"); ok(!H.B().bank(2, "L").res && !H.B().bank(2, "R").res, "both removed"); ok(Object.values(H.S().items).filter(i => i.tk === "wave" && !i.face).length === 1, "1 marker flipped"); } }; }],
  ["easy: the soul walks between resentment and takes 1 crack", EASY2, H => { H.soul(1); H.res("2L", "2R"); return { check: ok => ok(H.B().soul === 2 && H.S().tracks.crack === 1 && H.B().bank(2, "L").res, "on space 2, 1 crack, resentment stays") }; }],
  ["the Spirit Warden, also held by another player", { ...HARD2, answers: { 守魂者: 0 } }, H => { H.soul(1); H.clear("1L", "1R"); H.title("warden", 1); return { check: ok => ok(H.n("forgot") === 0, "nothing forgotten") }; }],
  ["Blinding Fog: no title can be used", HARD2, H => { H.soul(1); H.clear("1L", "1R"); H.title("warden", 1); H.T.set(s => { s.effect.blind = true; }); return { check: ok => ok(H.n("forgot") === 1 && !H.S().effect.blind, "1 forgotten, and the effect ends at the mist step") }; }],
  ["the Bloombringer opens the next space", { ...HARD2, answers: { 引花人: 0 } }, H => { H.soul(1); H.clear("1L", "1R"); H.root("2L"); H.title("bringer", 0); return { check: ok => ok(H.B().soul === 2, "the soul moved onto the new flower") }; }],
  ["the Mistbreaker sends the top card to the bottom", { ...HARD2, answers: { 破霧者: 0, 迷霧牌庫頂: 1 } }, H => { H.title("breaker", 1); const id = H.top("mist0"); return { check: ok => ok(H.S().stacks.mist0.items[0] === id, "it is at the bottom") }; }],
  ["the Child: Light the Way", { ...HARD2, soul: "child", answers: { 照亮前路: 0 } }, H => { H.soul(1); H.root("2R"); return { check: ok => { ok(H.B().soul === 2, "moved"); ok(Object.values(H.S().items).find(i => i.ck === "soul:child").rot === 90, "the card is turned"); } }; }],
  ["the Bride is pulled back once", { ...HARD2, soul: "bride" }, H => { H.soul(3); H.tile("2L"); return { check: ok => ok(H.B().soul === 2 && H.n("forgot") === 0 && H.S().facts.pulled, "back on 2, nothing forgotten") }; }],
  ["the Bride's first pull does not cross into the fog", { ...HARD2, soul: "bride" }, H => { H.soul(3); H.tile("2L", 0); H.tile("2R", 0); return { check: ok => ok(H.B().soul === 3 && H.n("forgot") >= 1, "stays and forgets") }; }],
  ["the King loses the title of the player whose turn it is", { ...HARD2, soul: "king", answers: { 把劍還給湖: 1 } }, H => { H.soul(1); H.flower("2L"); H.res("2R"); H.title("weaver", 0); return { check: ok => ok(!H.S().areas[0].some(x => H.S().items[x].ck?.startsWith("title:")) && H.S().facts.titleLost, "the title is back") }; }],
  ["the King returns the Sword", { ...HARD2, soul: "king", answers: { 把劍還給湖: 0 } }, H => { H.soul(1); H.res("2R"); H.flower("2L"); H.water(3); return { check: ok => ok(!H.B().bank(2, "R").res && !H.B().water(3) && H.S().tracks.crack === 0, "cleared, no crack") }; }],
  ["mist: Karma ties a knot on every thread; the 7th carries out the penalty", HARD2, H => { H.soul(1); H.flower("2L"); H.knots(6, 6, 6); H.mist("karma"); return { check: ok => { ok(H.S().tracks.knot0 === 0 && H.S().tracks.knot1 === 0 && H.S().tracks.knot2 === 0, "all back to 0"); ok(H.B().bank(2, "L").res || H.B().bank(2, "R").res, "chapter I Obsession: resentment on the soul's space"); ok(H.near("stuck0", i => i.tk === "stuck", 20), "chapter I Acceptance: the marker on circle 1"); ok(H.B().water(3), "chapter I Oblivion: black water on the next space"); } }; }],
  ["mist: black water turns that space's flowers into roots", HARD2, H => { H.flower("3L"); H.mist("rising"); return { check: ok => ok(H.B().water(3) && H.B().bank(3, "L").root, "space 3 (2 ahead of space 1)") }; }],
  ["mist: resentment removes a flower and its memory", HARD2, H => { H.flower("2L"); const m = H.mem("2L"); H.mist("resent"); return { check: ok => ok(H.B().bank(2, "L").res && H.S().where[m] === "s:forgot", "the left bank first") }; }],
  ["mist: Distant Thunder brings 2 cards next time", HARD2, H => { H.T.set(s => { s.effect.thunder = true; }); return { check: ok => ok(H.n("mistdis") === 2, "2 cards done, not " + H.n("mistdis")) }; }],
  ["lost: the forgotten limit", HARD2, H => { H.soul(1); H.clear("1L", "1R"); H.forgotten(12); return { check: ok => ok(H.S().over?.win === false, "13 forgotten") }; }],
  ["easy: 13 forgotten is not yet lost", EASY2, H => { H.soul(1); H.clear("1L", "1R"); H.forgotten(12); return { check: ok => ok(!H.S().over && H.n("forgot") === 13, "13 of 15") }; }],
  ["lost: the cracks", HARD2, H => { H.soul(1); H.flower("2L"); H.res("2R"); H.T.set(s => { s.tracks.crack = 2; }); return { check: ok => ok(H.S().over?.win === false, "3 cracks") }; }],
  ["lost: no black water left", HARD2, H => { H.water(6); H.water(7); H.water(8); H.mist("rising"); return { check: ok => ok(H.S().over?.win === false, "a 4th was needed") }; }],
  ["a planted key memory is lost: a reserve; the second time you lose", HARD2, H => { H.flower("2L"); const k = H.near("key0", i => i.ck?.startsWith("key:"), 40).id; H.T.put(k, "mem2L", { face: 1 }); H.mist("resent"); return { check: ok => { ok(H.S().where[k] === "s:box" && H.S().facts.keyLost[0] === 1, "it leaves the game"); ok(H.near("key0", i => i.ck?.startsWith("key:"), 40) && H.n("keys0") === 1 && !H.S().over, "a reserve is up"); } }; }],
  ["the far shore: won", { ...HARD2, answers: { 亡魂抵達彼岸: 0 } }, H => { H.soul(13); H.T.set(s => { s.passed = [true, true, false]; s.chapter = 2; }); H.key(2); return { check: ok => ok(H.B().soul === 14 && H.S().over?.win === true, "won") }; }],
  ["the far shore: the ending not met", { ...HARD2, answers: { 亡魂抵達彼岸: 1 } }, H => { H.soul(13); H.T.set(s => { s.passed = [true, true, false]; s.chapter = 2; }); H.key(2); return { check: ok => ok(H.S().over?.win === false, "lost") }; }],
  ["the far shore's gate needs chapter III's key", HARD2, H => { H.soul(13); H.T.set(s => { s.passed = [true, true, false]; s.chapter = 2; }); return { check: ok => ok(H.B().soul === 13 && H.n("forgot") >= 1, "stopped") }; }],
];

(async () => {
  const browser = await chromium.launch(), problems = [];
  const expect = (c, m) => { if (!c) problems.push(m); };
  const mk = async user => {
    const p = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage();
    p.on("pageerror", e => problems.push(user + " pageerror " + e.message));
    await p.goto(BASE + "/index.html"); await p.waitForSelector("#lb-local");
    await p.evaluate(async u => fetch("/api/login", { method: "POST", body: JSON.stringify({ user: u, pass: "pw" }) }), user);
    await p.reload(); await p.waitForSelector("#lb-local");
    return p;
  };
  const open = async (p, o) => { await p.selectOption("#lb-soul", o.soul); await p.selectOption("#lb-level", o.level); await p.selectOption("#lb-players", o.players); await p.click("#lb-local"); await p.waitForSelector("#tt-world"); };

  // the tables the scenes start from, set up by an admin with Auto Setup
  const kinds = [...new Set(SCENES.map(([, o]) => `${o.soul}/${o.level}/${o.players}`))], bases = {};
  await Promise.all(kinds.map(async k => {
    const [soul, level, players] = k.split("/"), A = await mk("admin");
    await open(A, { soul, level, players });
    expect(await A.locator("#tt-auto").isVisible() && await A.locator("#tt-endturn").isVisible(), "an admin sees Auto Setup and Auto End Turn");
    await A.click("#tt-endturn"); await A.waitForTimeout(100);
    expect(await A.evaluate(() => window.__nbTest.state().turn) === await A.evaluate(() => window.__nbTest.state().turn) && !(await A.evaluate(() => window.__nbTest.busy())), "before set-up it does nothing");
    await A.evaluate(() => window.__nbTest.speed(0)); await A.click("#tt-auto");
    await A.waitForSelector('[data-ask="0"]'); await A.click('[data-ask="0"]');
    await A.waitForFunction(() => !window.__nbTest.busy());
    bases[k] = await A.evaluate(() => JSON.stringify(window.__nbTest.state()));
    await A.context().close();
  }));

  // a player who is not an admin has the button too, and it works; the admin tools stay hidden
  const queue = SCENES.map((s, i) => [i, ...s]);
  let ran = 0;
  await Promise.all(Array.from({ length: PARTS }, async (_, w) => {
    const P = await mk("player");
    await open(P, HARD2);
    if (!w) {
      expect(await P.locator("#tt-endturn").isVisible() && await P.locator("#tt-endturn").isEnabled(), "a player sees Auto End Turn");
      for (const id of ["#tt-hintsw", "#tt-auto", "#tt-log"]) expect(await P.locator(id).isHidden(), "a player does not see " + id);
      expect(await P.textContent("#tt-undo") === "回復上一步" && await P.textContent("#tt-redo") === "取消回復", "Undo and Redo read 回復上一步 / 取消回復");
    }
    for (let s; (s = queue.shift());) {
      const [, name, o, fn] = s;
      const bad = await P.evaluate(SCENE, { base: bases[`${o.soul}/${o.level}/${o.players}`], body: fn.toString(), answers: o.answers }).catch(e => ["threw " + e.message.split("\n")[0]]);
      ran++;
      problems.push(...bad.map(b => `${name}: ${b}`));
    }
    if (!w) {   // Undo takes back the last step
      const oar = () => P.evaluate(() => { const s = window.__nbTest.state(); return s.where[Object.values(s.items).find(i => i.tk === "oar").id]; });
      await P.evaluate(SCENE, { base: bases["open/1/2"], body: "H => ({})" });
      expect(await oar() === "a:1", "the oar passed"); await P.click("#tt-undo"); expect(await oar() === "a:0", "Undo takes back the last step (the oar)");
    }
  }));
  console.log(`${ran} scenes`);
  await browser.close();
  console.log(problems.length ? "FAIL autoturn\n" + problems.join("\n") : "PASS autoturn");
  process.exit(problems.length ? 1 : 0);
})();
