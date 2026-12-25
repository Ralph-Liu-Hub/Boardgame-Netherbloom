// Broad UI sweep of the manual table: collects every console error / page error / failed same-origin request.
const { chromium } = require("playwright");
const BASE = process.env.BASE || "http://localhost:8765";
const problems = [];
const note = (where, what) => { problems.push(`${where}: ${what}`); console.log("PROBLEM", where, what); };

let browser;
async function open() {   // a signed-in admin on a page of their own
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  let stage = "load";
  page.on("pageerror", e => note(stage, "pageerror " + e.message));
  page.on("console", m => { if (m.type() === "error" && !/fonts|peerjs|insights|api\/|Failed to load resource/.test(m.text())) note(stage, "console " + m.text()); });
  page.on("requestfailed", r => { if (r.url().startsWith(BASE) && !/\/api\/|_vercel/.test(r.url())) note(stage, "requestfailed " + r.url()); });
  page.on("response", r => { if (r.url().startsWith(BASE) && r.status() >= 400 && !/\/api\/|_vercel/.test(r.url())) note(stage, `HTTP ${r.status()} ${r.url()}`); });

  await page.goto(BASE + "/index.html");
  // Next-step hints, Auto Setup and the Log are the admin's tools: sign in as the test admin
  await page.evaluate(() => fetch("/api/login", { method: "POST", body: JSON.stringify({ user: "admin", pass: "pw" }) }));
  await page.reload();
  await page.waitForSelector("#lb-local");

  return { page, set: x => { stage = x; } };
}

// 1) every soul x difficulty x player count opens a table; every item renders; every card face renders in both languages
async function sweep(lang) {
  const { page, set } = await open();
  let stage = ""; const at = x => { stage = x; set(x); };
  if (lang === "en") { await page.click("#btn-lang"); await page.waitForSelector("#lb-local"); }
  const souls = await page.$$eval("#lb-soul option", os => os.map(o => o.value));
    for (const soul of souls) for (const level of [0, 1]) for (const players of [1, 2, 3, 4]) {
      at(`open ${lang} ${soul} L${level} ${players}p`);
      if (await page.$("#tt-menu")) await page.click("#tt-menu");
      await page.waitForSelector("#lb-local");
      if (lang === "en") {
        const names = await page.$$eval("#lb-soul option", os => os.map(o => o.textContent));
        if (names.some(n => /[\u4e00-\u9fff]/.test(n))) note(stage, "Chinese soul names in English mode: " + names.join(", "));
      }
      await page.selectOption("#lb-soul", soul);
      await page.selectOption("#lb-level", String(level));
      await page.selectOption("#lb-players", String(players));
      await page.click("#lb-local");
      await page.waitForSelector("#tt-world");
      if (lang === "en") {   // no Chinese left on the table in English mode (boards, Book, cards, fronts)
        const zh = await page.evaluate(() => { const m = document.querySelector("#tt-world").innerText.match(/[^\s]*[\u4e00-\u9fff][^\s]*/g); return m ? m.slice(0, 5) : []; });
        if (zh.length) note(stage, "Chinese on the table in English mode: " + zh.join(" "));
        if (soul === souls[0] && level === 0 && players === 1) {   // the Rulebook drawer shows the English edition
          await page.click("#tt-rules");   // a solo game opens the Solo Rulebook; its button switches to the Rulebook
          const sz = await page.evaluate(() => { const t = document.querySelector("#tt-drawer .rules").innerText; return { cjk: (t.match(/[\u4e00-\u9fff]/g) || []).length, solo: t.includes("What is different") }; });
          if (sz.cjk || !sz.solo) note(stage, `the Solo Rulebook drawer in English mode: ${sz.cjk} Chinese characters, its own part ${sz.solo}`);
          await page.click("#rswap");
          const rz = await page.evaluate(() => { const t = document.querySelector("#tt-drawer .rules").innerText; return { cjk: (t.match(/[\u4e00-\u9fff]/g) || []).length, en: t.includes("Special rules") }; });
          if (rz.cjk || !rz.en) note(stage, `the Rulebook drawer in English mode: ${rz.cjk} Chinese characters, special rules ${rz.en}`);
          await page.click("#tt-rules");
        }
      }
      const r = await page.evaluate(() => {
        const S = JSON.parse(localStorage.getItem("nb-table-v6a"));
        const out = { items: Object.keys(S.items).length, bad: [] };
        // every table piece has content and lies inside the world
        document.querySelectorAll("#tt-items .piece[data-id]").forEach(el => {
          if (!el.innerHTML.trim()) out.bad.push("empty piece " + el.dataset.id);
        });
        for (const [id, it] of Object.entries(S.items)) {
          if (S.where[id] === "t" && (it.x < 0 || it.y < 0 || it.x > 3040 || it.y > 2500 || Number.isNaN(it.x))) out.bad.push(`off-table ${id} ${it.ck || it.tk} ${it.x},${it.y}`);
          if (!S.where[id]) out.bad.push("nowhere " + id);
        }
        // every stack points at real items, no duplicates anywhere
        const seen = {};
        for (const st of Object.values(S.stacks)) for (const id of st.items) { if (!S.items[id]) out.bad.push("ghost item " + id); seen[id] = (seen[id] || 0) + 1; }
        for (const h of S.hands) for (const id of h) seen[id] = (seen[id] || 0) + 1;
        for (const a of S.areas) for (const id of a) seen[id] = (seen[id] || 0) + 1;
        for (const [id, n] of Object.entries(seen)) if (n > 1) out.bad.push("duplicate " + id);
        // bank tiles: 26 banks filled
        out.tilesOnRiver = Object.values(S.items).filter(it => it.kind === "tile" && S.where[it.id] === "t").length;
        out.tiles = Object.values(S.items).filter(it => it.kind === "tile").length;
        out.bw = Object.values(S.items).filter(it => it.tk === "bw").length;
        out.deck = S.stacks.deck.items.length;
        out.wave = Object.values(S.items).filter(it => it.tk === "wave").length;
        return out;
      });
      if (r.bad.length) note(stage, r.bad.slice(0, 5).join("; "));
      if (r.tilesOnRiver !== 0 || r.tiles !== 31) note(stage, `tiles: ${r.tilesOnRiver} on the river (0 expected), ${r.tiles} in all (31)`);
      if (r.deck !== 40) note(stage, "memory deck " + r.deck);
      if (r.wave !== (level ? 4 : 0)) note(stage, "wave markers " + r.wave);
      // render every card face via the search modal of each stack would be slow; check all card faces through the module
      const faces = await page.evaluate(async () => {
        const m = await import("/assets/table.js");
        const S = JSON.parse(localStorage.getItem("nb-table-v6a"));
        const bad = [];
        for (const it of Object.values(S.items)) if (it.kind === "card") {
          try { const c = m._test.cardInfo(it.ck); if (!c.html || /undefined|NaN|\[object/.test(c.html + (c.backHtml || ""))) bad.push(it.ck); } catch (e) { bad.push(it.ck + " " + e.message); }
        }
        return bad;
      });
      if (faces.length) note(stage, "card faces: " + faces.slice(0, 5).join(", "));
      // the whole table HTML must not show undefined/NaN
      const txt = await page.evaluate(() => document.querySelector("#app").innerHTML);
      const m = txt.match(/.{0,60}(undefined|NaN|\[object Object\]).{0,40}/);
      if (m) note(stage, "text: " + m[0]);
    }
  if (lang === "zh") await page.screenshot({ path: (process.env.OUT || require("os").tmpdir()) + "/nb-e2e-table.png" });
  console.log(`tables ${lang} done`);
}

// 2) every hint step renders for every player count
async function hints() {
  const { page, set } = await open();
  let stage = ""; const at = x => { stage = x; set(x); };
  for (const players of [1, 2, 3, 4]) {
    at(`hints ${players}p`);
    if (await page.$("#tt-menu")) await page.click("#tt-menu"); await page.waitForSelector("#lb-local");
    await page.selectOption("#lb-players", String(players));
    await page.click("#lb-local"); await page.waitForSelector("#tt-world");
    if (!(await page.isChecked("#tt-hints"))) await page.click("#tt-hints");
    const n = await page.evaluate(async () => (await import("/assets/table-hints.js")).STEPS.length);
    for (let i = 0; i < n; i++) {
      const h = await page.$eval("#tt-hint", e => e.innerHTML);
      const m = h.match(/.{0,60}(undefined|NaN|\[object Object\]).{0,40}/);
      if (m) note(stage + " step " + i, m[0]);
      await page.click('#tt-hint [data-step="1"]');
    }
    // the phase buttons and loop button
    const nb = await page.$$eval("#tt-hint .phases button", b => b.length);
    for (let i = 0; i < nb; i++) await page.click(`#tt-hint .phases button >> nth=${i}`);
    if (await page.$("#tt-hint .hloop")) await page.click("#tt-hint .hloop");
  }
  console.log("hints done");
}

(async () => {
  browser = await chromium.launch();
  const jobs = {
    zh: () => sweep("zh"), en: () => sweep("en"), hints,
    moves: async () => { const { page, set } = await open(); await require("./interactions.cjs")(page, set, note, BASE); console.log("interactions done"); },
  };
  const pick = process.env.PART ? process.env.PART.split(",") : Object.keys(jobs);   // PART=moves to run one part
  await Promise.all(pick.map(k => jobs[k]().catch(e => note(k, "crash " + e.message))));   // each on its own page, side by side
  console.log("TOTAL PROBLEMS", problems.length);
  await browser.close();
  if (problems.length) process.exitCode = 1;
})().catch(e => { console.error("SWEEP CRASH", e); process.exit(1); });
