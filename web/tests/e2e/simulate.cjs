// Plays whole games with a careless bot: every soul, difficulty and player count. Each turn ends with Auto End Turn, and
// after every turn the table is checked (nothing lost or doubled, hands full, the oar passed, the lock let go).
//   npm run test:e2e runs it; PARTS=8 (default) pages play side by side.
const { chromium } = require("playwright");
const BASE = process.env.BASE || "http://localhost:8765";
const PARTS = +process.env.PARTS || 8, TURNS = +process.env.TURNS || 45;
const BOT = async ({ TURNS, MERCY }) => {   // MERCY: how often cracks and black water are taken away, so that most games get far
  const T = window.__nbTest, bad = [], sleep = ms => new Promise(ok => setTimeout(ok, ms));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  T.speed(0);
  const asked = new Set();
  const run = async sel => {
    const btn = document.querySelector(sel);
    btn.click();
    const t0 = performance.now();
    do {
      await sleep(0);
      const c = [...document.querySelectorAll("#tt-modal:not(.hidden) [data-ask]")];
      if (c.length) {
        const h = document.querySelector("#tt-modal h3")?.textContent || "", body = document.querySelector("#tt-modal").textContent;
        asked.add(h.replace(/「[^」]*」|“[^”]*”|[：:].*$/g, ""));
        if (/undefined|NaN|\[object|null/.test(body)) bad.push("text: " + body.slice(0, 200));
        // unpicked endings: say "all met" half the time; a choice inside the settling is random but never "stop"
        pick(c).click();
      }
      if (performance.now() - t0 > 20000) { bad.push("stuck: " + (document.querySelector("#tt-modal:not(.hidden)")?.textContent || "").slice(0, 200)); return false; }
    } while (T.busy() || document.querySelector("#tt-modal:not(.hidden)"));
    return true;
  };
  const S = () => T.state(), n0 = Object.keys(S().items).length;
  const check = when => {
    const s = S(), seen = {};
    const see = (id, w) => { if (seen[id]) bad.push(`${when}: ${id} is in ${seen[id]} and ${w}`); seen[id] = w; if (s.where[id] !== w) bad.push(`${when}: ${id} in ${w} but where says ${s.where[id]}`); };
    for (const [k, st] of Object.entries(s.stacks)) st.items.forEach(id => see(id, "s:" + k));
    s.hands.forEach((h, q) => h.forEach(id => see(id, "h:" + q))); s.areas.forEach((h, q) => h.forEach(id => see(id, "a:" + q)));
    for (const id of Object.keys(s.items)) if (!seen[id] && s.where[id] !== "t") bad.push(`${when}: ${id} (${s.items[id].ck || s.items[id].tk}) is nowhere: ${s.where[id]}`);
    if (Object.keys(s.items).length !== n0) bad.push(`${when}: ${Object.keys(s.items).length} pieces, not ${n0}`);
    const on = {}; for (const it of Object.values(s.items)) if (s.where[it.id] === "t") { const k = `${it.kind}/${it.tk === "res" ? "root" : it.kind === "tok" ? it.tk : ""}/${Math.round(it.x)},${Math.round(it.y)}/${it.pg ?? ""}`; if (on[k]) bad.push(`${when}: two ${it.ck || it.tk} on one place (${on[k]})`); on[k] = it.ck || it.tk; }
    for (const [k, v] of Object.entries(s.tracks)) if (!(v >= 0 && v <= 7)) bad.push(`${when}: ${k} = ${v}`);
    if (s.auto) bad.push(`${when}: the table is still locked`);
  };
  if (!await run("#tt-auto")) return { bad, asked: [...asked] };
  check("set-up");
  const lim = [7, 6, 6, 5][S().players - 1];
  if (S().hands.some(h => h.length !== lim)) bad.push("set-up hands " + S().hands.map(h => h.length));
  const items = f => Object.values(S().items).filter(f), top = k => S().stacks[k].items.at(-1);
  let t = 0;
  for (; t < TURNS && !S().over; t++) {
    const B = T.board(), s = S(), oar = items(i => i.tk === "oar")[0], q = +(s.where[oar.id].slice(2) || 0), ch = s.chapter;
    // the bot's "actions": flowers ahead, now and then a planted memory, resentment, black water, a title; write the chapter
    for (let k = 0; k < 2 + (Math.random() < .6 ? 1 : 0); k++) {
      const sp = Math.min(13, Math.max(1, B.soul + (Math.random() < .75 ? 1 : Math.floor(Math.random() * 4)))), side = pick(["L", "R"]), b = T.board().bank(sp, side);
      if (b.fog && b.kind === null && sp > 1) T.set(x => { const p = T.snapPos(`bank${sp}${side}`); for (const it of Object.values(x.items)) if (it.kind === "tile" && x.where[it.id] === "t" && Math.hypot(it.x - p.x, it.y - p.y) < 5) it.face = 1; });
      if (b.root) T.set(x => { const p = T.snapPos(`bank${sp}${side}`); for (const it of Object.values(x.items)) if (it.tk === "root" && x.where[it.id] === "t" && Math.hypot(it.x - p.x, it.y - p.y) < 5) it.face = 1; });
      else if (!b.res && !b.bloom && s.stacks.bin_root.items.length) { T.put(top("bin_root"), `bank${sp}${side}`, { face: Math.random() < .8 ? 1 : 0 }); if (!b.mem && S().hands[q].length > 1 && Math.random() < .4) T.put(pick(S().hands[q]), `mem${sp}${side}`, { face: 1 }); }
    }
    if (Math.random() < .15) { const i = pick(items(i => i.ck?.startsWith("title:") && s.where[i.id] === "t")); if (i && !s.areas[q].some(x => s.items[x].ck?.startsWith("title:"))) T.area(i.id, q); }
    if (Math.random() < .1 && s.stacks.bin_hold.items.length) T.area(top("bin_hold"), q);
    if (Math.random() < .1 && s.stacks.bin_shield.items.length) T.area(top("bin_shield"), q);
    if (Math.random() < .3) T.set(x => { x.tracks["knot" + Math.floor(Math.random() * 3)] = 1 + Math.floor(Math.random() * 6); });
    if (Math.random() < .5 && S().hands[q].length) for (const n of ["1", "2"]) if (!T.bookHas(ch, n) && S().hands[q].length) { T.put(S().hands[q][0], `node${ch}_${n}`, { face: 1 }); break; }
    if (T.bookHas(ch, "2") && !T.bookHas(ch, "key") && Math.random() < .5) { const k = items(i => i.ck?.startsWith("key:") && s.where[i.id] === "t" && T.meta(i.ck.split(":")[1])?.ch === ch && !i.tuck)[0]; if (k) T.put(k.id, `node${ch}_key`, { face: 1 }); }
    if (Math.random() < MERCY) T.set(x => { x.tracks.crack = 0; const f = [0, 1, 2, 3].find(k => { const p = T.snapPos("bwsup" + k); return !Object.values(x.items).some(i => i.tk === "bw" && x.where[i.id] === "t" && Math.hypot(i.x - p.x, i.y - p.y) < 5); }), w = Object.values(x.items).find(i => i.tk === "bw" && x.where[i.id] === "t" && [...Array(14).keys()].some(sp => { const p = T.snapPos("water" + sp); return p && Math.hypot(i.x - p.x, i.y - p.y) < 20; })); if (w && f !== undefined) Object.assign(w, { x: T.snapPos("bwsup" + f).x, y: T.snapPos("bwsup" + f).y }); });
    if (s.stacks.forgot.items.length > 8) for (let i = 0; i < 5; i++) T.stack(top("forgot"), "discard");
    const was = S().turn;
    if (!await run("#tt-endturn")) break;
    check(`turn ${t + 1}`);
    if (!S().over) {
      if (S().turn !== was + 1) bad.push(`turn ${t + 1}: the count went ${was} -> ${S().turn}`);
      if (S().players > 1 && S().where[oar.id] !== "a:" + (q + 1) % S().players) bad.push(`turn ${t + 1}: the oar is in ${S().where[oar.id]}`);
      const left = S().stacks.deck.items.length + S().stacks.discard.items.length;
      if (S().hands[q].length < lim && left) bad.push(`turn ${t + 1}: hand ${S().hands[q].length} of ${lim}, ${left} cards left`);
    }
    if (bad.length > 5) break;
  }
  return { bad, turns: t, over: S().over?.win ?? null, why: S().over?.why, soul: T.board().soul, asked: [...asked] };
};
(async () => {
  const browser = await chromium.launch(), problems = [], asked = new Set(), games = [];
  const probe = await browser.newPage(); await probe.goto(BASE + "/index.html"); await probe.waitForSelector("#lb-soul");
  const souls = await probe.$$eval("#lb-soul option", o => o.map(x => x.value));
  for (const soul of souls) for (const level of ["0", "1"]) for (const players of ["1", "2", "3", "4"]) games.push({ soul, level, players });
  const total = games.length, tally = { win: 0, lose: 0, open: 0 };
  await Promise.all(Array.from({ length: PARTS }, async (_, i) => {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage();
    let now = "";
    page.on("pageerror", e => problems.push(`${now}: pageerror ${e.stack?.split("\n").slice(0, 3).join(" ")}`));
    await page.addInitScript(l => localStorage.setItem("nb-lang", l), i % 2 ? "en" : "zh");
    await page.goto(BASE + "/index.html");
    await page.evaluate(() => fetch("/api/login", { method: "POST", body: JSON.stringify({ user: "admin", pass: "pw" }) }));
    for (let g; (g = games.shift());) {
      now = `${g.soul}/${g.level}/${g.players}p`;
      await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("nb-table")) localStorage.removeItem(k); });
      await page.goto(BASE + "/index.html"); await page.waitForSelector("#lb-local");
      await page.selectOption("#lb-soul", g.soul); await page.selectOption("#lb-level", g.level); await page.selectOption("#lb-players", g.players);
      await page.click("#lb-local"); await page.waitForSelector("#tt-world");
      const r = await page.evaluate(BOT, { TURNS, MERCY: +g.level ? .8 : .6 });
      r.asked.forEach(a => asked.add(a));
      tally[r.over === null ? "open" : r.over ? "win" : "lose"]++;
      if (process.env.VERBOSE) console.log(now, JSON.stringify({ ...r, asked: undefined }));
      problems.push(...r.bad.map(b => `${now}: ${b}`));
    }
  }));
  console.log(`${total} games: ${tally.win} won, ${tally.lose} lost, ${tally.open} still going after ${TURNS} turns; questions asked: ${[...asked].join(" / ")}`);
  await browser.close();
  console.log(problems.length ? "FAIL simulate\n" + problems.slice(0, 40).join("\n") : "PASS simulate");
  process.exit(problems.length ? 1 : 0);
})();
