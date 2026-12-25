// The players set the whole game up themselves: follow the set-up hints on a 3-player Hard table and check the result.
const { chromium } = require("playwright");
const BASE = process.env.BASE || "http://localhost:8765";
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const problems = [];
  page.on("pageerror", e => problems.push("pageerror " + e.message));
  const S = () => page.evaluate(() => JSON.parse(localStorage.getItem("nb-table-v6a")));
  const expect = (c, m) => { if (!c) problems.push(m); };
  const menu = async (sel, label, zoom) => {
    await page.click("#tt-fit");
    if (zoom) await page.click(`.zoombtn[data-zoom="${zoom}"]`);
    await page.click(sel, { button: "right" });
    await page.click(`#tt-ctx button >> text=${label}`);
    await page.waitForTimeout(60);
  };
  const center = async sel => { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const drag = async (from, to) => {
    await page.mouse.move(from.x, from.y); await page.mouse.down();
    await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 }); await page.mouse.move(to.x, to.y, { steps: 4 }); await page.mouse.up();
    await page.waitForTimeout(60);
  };
  await page.goto(BASE + "/index.html");
  // Next-step hints, Auto Setup and the Log are the admin's tools: sign in as the test admin
  await page.evaluate(() => fetch("/api/login", { method: "POST", body: JSON.stringify({ user: "admin", pass: "pw" }) }));
  await page.reload();
  await page.waitForSelector("#lb-local");
  await page.selectOption("#lb-level", "1"); await page.selectOption("#lb-players", "3");
  await page.click("#lb-local"); await page.waitForSelector("#tt-world");
  expect(!!(await page.$(".nb-loading")), "a loading veil covers the table as it opens");
  await page.waitForSelector(".nb-loading", { state: "detached", timeout: 4000 }).catch(() => problems.push("the loading veil never lifts"));
  let s = await S();
  expect(Object.values(s.items).every(it => it.kind !== "tile" || s.where[it.id] !== "t"), "no tile is on the River before set-up");

  // 1. tiles: each section's special tiles and random others fill its banks
  await page.click("#tt-fit"); await page.click('.zoombtn[data-zoom="setup"]');
  for (const r of [0, 1, 2]) await menu(`.stack[data-stack="pool${r}"]`, "擺滿第", "setup");
  s = await S();
  const onRiver = Object.values(s.items).filter(it => it.kind === "tile" && s.where[it.id] === "t");
  expect(onRiver.length === 24, "24 bank tiles on the River: " + onRiver.length);
  expect(onRiver.every(t => t.face === 0), "laid fog side up");
  expect(onRiver.filter(t => t.sp).length === 3, "the 3 special tiles are on the River (3 players)");
  expect([0, 1, 2].every(r => s.stacks["pool" + r].items.length === 0), "the piles are empty (the rest went to the Box)");
  expect(new Set(onRiver.map(t => `${Math.round(t.x)},${Math.round(t.y)}`)).size === 24, "no two tiles share a bank");

  // 2. the memory deck: shuffled face down (the pile riffles)
  const deck0 = s.stacks.deck.items.join();
  await menu('.stack[data-stack="deck"]', "洗牌", "ledger");
  expect(await page.$('.stack[data-stack="deck"].shuffling'), "shuffling animates the pile");
  s = await S();
  expect(s.stacks.deck.items.length === 40 && s.stacks.deck.items.join() !== deck0, "40 cards in the deck, shuffled");
  expect(s.stacks.deck.items.every(id => s.items[id].face === 0), "the deck is face down");

  const MIST = await page.evaluate(async () => (await import("/assets/table-data.js")).MIST_DECKS.map(d => Object.values(d).reduce((a, n) => a + n, 0)));
  // 3. Mist: 2 Harsh Mist into each deck, shuffle, the rest to the Box
  await menu('.stack[data-stack="harsh"]', "洗牌", "setup");
  await page.click("#tt-fit");
  for (const r of [0, 1, 2]) for (let i = 0; i < 2; i++) await drag(await center('.stack[data-stack="harsh"]'), await center(`.stack[data-stack="mist${r}"]`));
  for (const r of [0, 1, 2]) await menu(`.stack[data-stack="mist${r}"]`, "洗牌", "landing");
  await menu('.stack[data-stack="harsh"]', "整疊放到…", "setup");
  await page.click('#tt-modal [data-to="box"]');
  s = await S();
  expect(MIST.every((n, r) => s.stacks["mist" + r].items.length === n + 2), "each Mist deck has its cards plus 2 Harsh Mist: " + [0, 1, 2].map(r => s.stacks["mist" + r].items.length));
  expect(s.stacks.harsh.items.length === 0, "the other Harsh Mist went to the Box");

  // 4. a click on a tray takes nothing; a drag brings the soul to the near shore
  await page.click("#tt-fit"); await page.click('.zoombtn[data-zoom="supply"]');
  const soulFrom = await center('.stack[data-stack="bin_soul"]');
  await drag(soulFrom, soulFrom);
  s = await S();
  expect(s.stacks.bin_soul.items.length === 1, "a click on a tray takes nothing");
  await page.click("#tt-fit");
  await drag(await center('.stack[data-stack="bin_soul"]'), await center(".lane.shore >> nth=0"));
  s = await S();
  expect(s.stacks.bin_soul.items.length === 0, "the soul marker comes out of its tray");

  // 5. Hard: a wave marker for every player
  await menu('.stack[data-stack="bin_wave"]', "每人 1 個到各自的區域", "supply");
  s = await S();
  expect(s.areas.every(a => a.length === 1 && s.items[a[0]].tk === "wave"), "each area holds a wave marker");
  expect(s.stacks.bin_wave.items.length === 1, "one wave marker is left (4 in the box, 3 players)");

  // 6. the first Mist is turned up
  await menu('.stack[data-stack="mist0"]', "翻開頂牌放到桌上", "landing");
  s = await S();
  const ahead = Object.values(s.items).filter(it => it.kind === "card" && s.where[it.id] === "t" && /^mist:/.test(it.ck));
  expect(ahead.length === 1 && ahead[0].face === 1, "one Mist card face up on the table");

  // Auto Setup on fresh tables: every step done by the rulebook, animated; the players choose the ending
  const auto = async (level, players) => {
    await page.click("#tt-menu"); await page.waitForSelector("#lb-local");
    await page.selectOption("#lb-level", String(level)); await page.selectOption("#lb-players", String(players));
    await page.click("#lb-local"); await page.waitForSelector("#tt-world");
    await page.click("#tt-auto");
    await page.waitForSelector("[data-ask]", { timeout: 60000 });
    const n = await page.locator("[data-ask]").count();
    await page.click("[data-ask] >> nth=1");
    await page.waitForFunction(() => !document.querySelector("#tt-auto").disabled, null, { timeout: 60000 });
    const s = await S(), it = Object.values(s.items), on = f => it.filter(x => s.where[x.id] === "t" && f(x)), T = `Auto Setup (${level ? "Hard" : "Easy"}, ${players}p): `;
    expect(n === (level ? 2 : 3), T + `choose 1 of ${level ? 2 : 3} endings, asked with ${n}`);
    expect(on(x => x.kind === "tile").length === 24 && on(x => x.sp).length === (players === 2 ? 2 : 3), T + "24 bank tiles with the special ones");
    expect(s.hands.every(h => h.length === { 1: 7, 2: 6, 3: 6, 4: 5 }[players]), T + "hands " + s.hands.map(h => h.length));
    expect(s.areas.every((a, q) => a.filter(id => s.items[id].tk === "wave").length === level && a.some(id => s.items[id].tk === "oar") === (q === 0)), T + "wave markers on Hard only; the oar on the first player's front");
    expect(MIST.every((n, r) => s.stacks["mist" + r].items.length === n + 2 - (r === 0 ? 1 : 0)), T + "mist decks with 2 Harsh Mist (the first one turned up)");
    expect(on(x => x.tk === "bw").length === (level ? 3 : 4) && s.stacks.bin_bw.items.length === 0, T + "black water markers");
    expect(on(x => x.ck?.startsWith("title:")).length === 5 && on(x => x.ck?.startsWith("key:")).length === 3 && on(x => x.ck?.startsWith("end:")).length === 1, T + "titles, key memories and the ending");
    expect(on(x => x.tk === "root" && x.face).length === 2 && on(x => x.kind === "tok" && ["soul", "fogm", "echo"].includes(x.tk)).length === 3, T + "2 flowers, the soul, the fog marker and the echo");
  };
  for (const [level, players] of (process.env.SETUPS || "0:2,1:4").split(",").map(x => x.split(":").map(Number))) await auto(level, players);
  const tileOk = await page.evaluate(() => {
    const slots = [...document.querySelectorAll(".bankslot")].map(e => e.getBoundingClientRect());
    const tl = [...document.querySelectorAll("#tt-items > .piece.tile")].map(e => e.getBoundingClientRect());
    return tl.every(t => slots.some(q => Math.abs(q.x + q.width / 2 - t.x - t.width / 2) < 3 && Math.abs(q.y + q.height / 2 - t.y - t.height / 2) < 3));
  });
  expect(tileOk, "Auto Setup: every tile sits on a bank slot on screen");
  console.log("PROBLEMS", problems.length, problems);
  if (problems.length) process.exitCode = 1;
  await browser.close();
})().catch(e => { console.error("CRASH", e.message); process.exit(1); });
