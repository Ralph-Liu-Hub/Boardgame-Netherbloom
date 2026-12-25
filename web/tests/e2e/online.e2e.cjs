const { chromium } = require("playwright");
const BASE = process.env.BASE || "http://localhost:8765";
(async () => {
  const browser = await chromium.launch();
  const problems = [];
  const mk = async name => {
    const ctx = await browser.newContext({ viewport: { width: 1300, height: 850 } });
    // the sandbox cannot reach unpkg or the public PeerJS server: serve the same library locally and use a local server
    await ctx.route(/unpkg\.com\/peerjs/, r => r.fulfill({ path: require.resolve("peerjs/dist/peerjs.min.js"), contentType: "application/javascript" }));
    await ctx.addInitScript(PEER_PORT => {
      let real;
      Object.defineProperty(window, "Peer", {
        configurable: true,
        get() { return real; },
        set(P) {
          real = class extends P {
            constructor(id, opts) {
              if (typeof id === "object") { opts = id; id = undefined; }
              const o = { ...(opts || {}), host: "127.0.0.1", port: PEER_PORT, path: "/", secure: false };
              o.config = { iceServers: [] };
              id === undefined ? super(o) : super(id, o);
            }
          };
        },
      });
    }, +process.env.PEER_PORT || 9000);
    const p = await ctx.newPage();
    p.on("pageerror", e => problems.push(name + " pageerror " + e.message));
    p.on("console", m => { if (m.type() === "error" && !/fonts|insights|api\//.test(m.text())) problems.push(name + " console " + m.text()); });
    await p.goto(BASE + "/index.html"); await p.waitForSelector("#lb-local");
    return p;
  };
  const A = await mk("host"), B = await mk("guest");
  await A.selectOption("#lb-players", "3");
  await A.click("#lb-host");
  await A.waitForFunction(() => /\b[A-Z0-9]{5}\b/.test(document.querySelector("#tt-code")?.textContent || ""), null, { timeout: 30000 });
  const code = (await A.textContent("#tt-code")).match(/[A-Z0-9]{5}/)[0];
  console.log("code", code);
  const join = async (P, name) => { await P.fill("#lb-code", code); await P.fill("#lb-myname", name); await P.click("#lb-join"); await P.waitForSelector("#tt-world", { timeout: 30000 }); };
  await join(B, "Bea");
  const seatsA = await A.$$eval("#tt-seats .seat", b => b.map(x => x.textContent.trim()));
  console.log("host seats", seatsA);
  if (!seatsA.some(s => s.startsWith("Bea"))) problems.push("host does not show Bea");
  // guest draws by double-click; host sees the hand count
  await B.click("#tt-fit"); await B.click('.zoombtn[data-zoom="ledger"]');
  await B.dblclick('.stack[data-stack="deck"]');
  await A.waitForTimeout(1500);
  const hcA = await A.$$eval("#tt-seats .seat b", b => b.map(x => +x.textContent));
  console.log("host hand counts", hcA);
  if (hcA[1] !== 1) problems.push("host did not see the guest's draw: " + hcA);
  // host moves a track; guest sees it
  await A.click("#tt-fit"); await A.click('.zoombtn[data-zoom="ledger"]');
  await A.click('.tcell[data-track="crack"][data-val="1"]');
  await B.waitForTimeout(1500);
  const crackB = await B.evaluate(() => document.querySelector('.tmarker[data-track="crack"]').title);
  console.log("guest cracks", crackB);
  if (!/1$/.test(crackB)) problems.push("guest did not see 1 crack: " + crackB);
  // guest moves the crack marker to 2, then the host presses undo: the guest's move must stay
  await B.click('.tcell[data-track="crack"][data-val="2"]');
  await A.waitForTimeout(1500);
  await A.keyboard.press("Control+z");
  await A.waitForTimeout(1500);
  const crackA = await A.evaluate(() => document.querySelector('.tmarker[data-track="crack"]').title);
  console.log("host cracks after undo", crackA);
  if (!/2$/.test(crackA)) problems.push("host undo wiped the guest's move: " + crackA);
  // live movement: while the guest drags a card, the host sees it travel; then it lands where the guest put it
  {
    await B.click("#tt-fit"); await B.click('.zoombtn[data-zoom="ledger"]');
    const r = await B.locator('.stack[data-stack="deck"]').boundingBox();
    const sx = r.x + r.width / 2, sy = r.y + r.height / 2;
    const deckBefore = await A.evaluate(() => JSON.parse(localStorage.getItem("nb-table-v6a")).stacks.deck.items.length);
    await B.mouse.move(sx, sy); await B.mouse.down();
    for (let i = 1; i <= 8; i++) { await B.mouse.move(sx + i * 25, sy + i * 6); await B.waitForTimeout(60); }
    await A.waitForTimeout(500);
    const seen = await A.evaluate(() => !!document.querySelector(".piece.ghost, .piece.remote-moving"));
    console.log("host sees the drag live:", seen);
    if (!seen) problems.push("host did not see the guest's drag while it happened");
    await B.mouse.up(); await A.waitForTimeout(1500);
    const deckAfter = await A.evaluate(() => JSON.parse(localStorage.getItem("nb-table-v6a")).stacks.deck.items.length);
    console.log("host's deck before/after the drag:", deckBefore, deckAfter);
    if (deckAfter !== deckBefore - 1) problems.push("the dragged card did not leave the host's deck");
  }
  // guest reloads (drops) and rejoins: same seat
  await B.reload(); await B.waitForSelector("#lb-local");
  await A.waitForTimeout(1500);
  await join(B, "Bea");
  await A.waitForTimeout(1500);
  const seatsA2 = await A.$$eval("#tt-seats .seat", b => b.map(x => x.textContent.trim()));
  console.log("host seats after rejoin", seatsA2);
  const handB = await B.$$("#tt-hand [data-hid]");
  if (handB.length !== 1) problems.push("rejoined guest lost their hand/seat: " + handB.length);
  // a third player joins: seat 2
  const C = await mk("guest2");
  await join(C, "Cid");
  await A.waitForTimeout(1500);
  const seatsA3 = await A.$$eval("#tt-seats .seat", b => b.map(x => x.textContent.trim()));
  console.log("host seats with 3", seatsA3);
  if (!seatsA3[2]?.startsWith("Cid")) problems.push("third player seat wrong: " + seatsA3);
  // Auto End Turn: any player at the table may press it; everyone sees each step; nobody moves anything meanwhile
  {
    const st = P => P.evaluate(() => JSON.parse(JSON.stringify(window.__nbTest.state())));
    const oarOf = s => s.where[Object.values(s.items).find(i => i.tk === "oar").id];
    for (const [who, P] of [["host", A], ["Bea", B], ["Cid", C]]) if (!(await P.locator("#tt-endturn").isVisible())) problems.push(who + " has no Auto End Turn button");
    // a table ready to play: only the pieces the settlement needs, put out by the host
    await A.evaluate(() => { const T = window.__nbTest, s = T.state(), top = k => s.stacks[k].items.at(-1);
      T.put(top("bin_soul"), "soul0"); T.put(top("bin_fogm"), "fogm0"); T.put(top("bin_root"), "bank1L", { face: 1 }); T.put(top("bin_root"), "bank1R", { face: 1 }); T.area(top("bin_oar"), 1); T.put(top("mist0"), "mistfront", { face: 1 }); });
    await A.evaluate(() => { const T = window.__nbTest, s = T.state(), p = T.snapPos("mistfront"); T.set(x => { Object.values(x.items).find(i => x.where[i.id] === "t" && i.ck?.startsWith("mist:") && Math.hypot(i.x - p.x, i.y - p.y) < 40).ck = "mist:parts"; }); });
    await B.waitForFunction(() => { const s = window.__nbTest.state(); return s.where[Object.values(s.items).find(i => i.tk === "oar").id] === "a:1" && window.__nbTest.board().soul === 0; }, null, { timeout: 5000 });
    // a guest settles their own turn
    const pressAll = async (P, others) => {
      await P.click("#tt-endturn");
      const ask = await P.waitForSelector("#tt-modal:not(.hidden) [data-ask]", { timeout: 700 }).catch(() => null);
      if (ask) await P.click('#tt-modal:not(.hidden) [data-ask="0"]');
      for (const O of others) await O.waitForFunction(() => document.querySelector("#tt-endturn").disabled, null, { timeout: 5000 }).catch(() => problems.push("another player's buttons lock while a turn is settled"));
      return !!ask;
    };
    const asked1 = await pressAll(B, [A, C]);
    if (asked1) problems.push("the player whose turn it is was asked to confirm");
    const rev = (await st(C)).tracks.crack;
    await C.evaluate(() => window.__nbTest.set(s => { s.tracks.crack = 3; }));   // a move made while Bea's turn is settled does not count
    for (const P of [A, B, C]) await P.waitForFunction(() => !window.__nbTest.state().auto && !document.querySelector("#tt-endturn").disabled, null, { timeout: 25000 }).catch(() => problems.push("the table is let go after the settlement"));
    await A.waitForTimeout(600);
    let [sa, sb, sc] = [await st(A), await st(B), await st(C)];
    if ([sa, sb, sc].some(s => oarOf(s) !== "a:2")) problems.push("a guest's settlement passes the oar for everyone: " + [sa, sb, sc].map(oarOf));
    if ([sa, sb, sc].some(s => s.hands[1].length !== 6)) problems.push("Bea drew up to 6 on every screen: " + [sa, sb, sc].map(s => s.hands[1].length));
    if ([sa, sb, sc].some(s => s.tracks.crack !== rev)) problems.push("a move made during the settlement was let through: " + [sa, sb, sc].map(s => s.tracks.crack));
    console.log("after Bea's settlement: oar", oarOf(sa), "turn", sa.turn);
    // the third player's turn: the host settles it for them, after confirming
    if (!(await pressAll(A, [B, C]))) problems.push("settling another player's turn asks first");
    for (const P of [A, B, C]) await P.waitForFunction(() => !window.__nbTest.state().auto && !document.querySelector("#tt-endturn").disabled, null, { timeout: 25000 }).catch(() => problems.push("let go after the host's settlement"));
    await A.waitForTimeout(600);
    [sa, sb, sc] = [await st(A), await st(B), await st(C)];
    if ([sa, sb, sc].some(s => oarOf(s) !== "a:0")) problems.push("the host's settlement passes the oar for everyone: " + [sa, sb, sc].map(oarOf));
    // a guest who leaves in the middle of a settlement does not leave the table locked
    await A.evaluate(() => { const T = window.__nbTest; T.area(Object.values(T.state().items).find(i => i.tk === "oar").id, 1); });
    await B.waitForFunction(() => { const s = window.__nbTest.state(); return s.where[Object.values(s.items).find(i => i.tk === "oar").id] === "a:1"; }, null, { timeout: 5000 });
    await pressAll(B, [A]); await B.close();
    await A.waitForFunction(() => !document.querySelector("#tt-endturn").disabled, null, { timeout: 45000 }).catch(() => problems.push("the table stays locked after the settling player left"));
  }
  // the static test server has no /api: those 404/501s are expected and not counted
  const real = problems.filter(p => !/Failed to load resource/.test(p));
  console.log("PROBLEMS", real.length, real);
  if (real.length) process.exitCode = 1;
  await browser.close();
})().catch(e => { console.error("CRASH", e.message); process.exit(1); });
