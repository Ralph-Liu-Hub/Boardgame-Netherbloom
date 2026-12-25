// V6 component data for the manual table: threads, Mist decks, bank tiles, titles, difficulties, souls and the Loom.
// The cards with their own words (memories, key memories, endings, Mist) are in table-cards.js, the Book in table-book.js.
import { MIST_CARDS as MC, MIST_DECKS, HARSH } from "./table-cards.js";
export { MIST_DECKS, HARSH };

export const THREADS = [
  { zh: "執念", en: "Obsession", icon: "nb-obsession", col: "#b8323a" },
  { zh: "釋懷", en: "Acceptance", icon: "nb-acceptance", col: "#e6d3a3" },
  { zh: "忘卻", en: "Oblivion", icon: "nb-oblivion", col: "#5fb3b8" },
];

export const SLOT_NAMES = {
  Place: { zh: "地點", en: "Place", icon: "nb-slot-place" },
  Person: { zh: "人物", en: "Person", icon: "nb-slot-person" },
  Deed: { zh: "事蹟", en: "Deed", icon: "nb-slot-deed" },
  Feeling: { zh: "感受", en: "Feeling", icon: "nb-slot-feeling" },
};

// the thread printed on each Mist card's back, beside its fog strength
const MIST_TH = { rising: 2, resent: 0, near: 0, wither: 1, fogret: 2, cold: 2, parts: 1, collapse: 0, sever: 1, back: 2, peel: 1, lights: 1, silence: 1,
  under: 2, twin: 0, great: 1, bitter: 2, flood: 2, swarm: 0, storm: 1, karma: 2, dark: 0, blind: 0, thunder: 2, bwret: 2 };
export const MIST_CARDS = Object.fromEntries(Object.entries(MC).map(([k, m]) => [k, { ...m, th: MIST_TH[k] }]));
export const DECK_NAMES = [{ zh: "淺霧", en: "Pale Mist" }, { zh: "濃霧", en: "Thick Mist" }, { zh: "深霧", en: "Deep Mist" }];
export const HARSH_PER_DECK = 2;

// Bank tiles: kind -> faces
export const TILE_KINDS = {
  fertile: { zh: "沃土", en: "Fertile", icon: "nb-fertile", tz: "沒有特殊效果。", te: "No special effect." },
  stony: { zh: "石地", en: "Stony", icon: "nb-stony", tz: "不能放置根。", te: "No roots here." },
  spring: { zh: "記憶之泉", en: "Memory Spring", icon: "nb-memorysite", tz: "翻開時，翻開牌庫頂 1 張記憶牌壓在這個根下；已壓一張時二選一。", te: "When turned up: tuck the top memory card under this root (if one is there, keep one)." },
  field: { zh: "花田", en: "Flower Field", icon: "nb-bloom", tz: "放置的根立即開花。不能放置怨念。", te: "A root placed here blooms at once. No resentment here." },
  frost: { zh: "寒霜", en: "Frost", icon: "nb-fog", tz: "這裡的花不會翻回根。不能放置怨念。", te: "Flowers here never turn back into roots. No resentment here." },
  ember: { zh: "餘燼", en: "Ember", icon: "nb-light", tz: "有花時，霧要用 2 點霧勢。黑水、迷霧牌不讓花翻回根。", te: "With a flower here, the fog needs 2 points. Black water and mist cards cannot wilt it." },
  echo: { zh: "回聲岩", en: "Echo Rock", icon: "nb-echo", tz: "從這裡寫進書中時，迴響可以移到任一絲線。", te: "Writing from here: move the echo to any thread." },
};
export const TILE_POOLS = [   // each river section: its spaces and the tiles its banks are drawn from
  { spaces: [2, 3, 4], pool: { fertile: 4, stony: 2, spring: 1, field: 1 } },
  { spaces: [5, 6, 7, 8], pool: { fertile: 3, stony: 2, spring: 1, field: 1, frost: 1, ember: 1 } },
  { spaces: [9, 10, 11, 12, 13], pool: { fertile: 4, stony: 2, spring: 1, ember: 1, echo: 1, field: 1, frost: 1 } },
];
// the special tiles (marked on the fog side) shuffled into a section, by player count. sp: 2 = section II's Flower
// Field, 3 = section III's Flower Field, 4 = section III's Frost
export const SPECIAL_TILES = [{ sp: 2, tk: "field", section: 1 }, { sp: 3, tk: "field", section: 2 }, { sp: 4, tk: "frost", section: 2 }];
export const specialsFor = players => (players === 2 ? [2, 3] : [2, 3, 4]);
export const SECTIONS = [{ zh: "日光蘭之路", en: "The Asphodel Road" }, { zh: "哀悼之野", en: "The Fields of Mourning" }, { zh: "忘川之岸", en: "The Banks of Lethe" }];
export const sectionOf = sp => (sp <= 4 ? 0 : sp <= 8 ? 1 : 2);
export const GATE_BEFORE = [5, 9, 14];   // the space each chapter's gate stands before

export const TITLES = [
  { key: "weaver", th: 0, zh: "織根者", en: "Rootweaver", tz: "你可以在石地上放置根。", te: "You may place roots on Stony." },
  { key: "warden", th: 0, zh: "守魂者", en: "Spirit Warden", tz: "亡魂本回合不能前進時，持有者可以讓亡魂留在原格，且不需將牌庫頂的記憶牌放入遺忘堆。持有者不必是本回合的玩家。亡魂被門擋住時、「濃霧蔽眼」生效期間不能使用。", te: "When the soul cannot move this turn, the holder (on any turn) may keep it in place and forget nothing. Not when a gate stops the soul, nor during Blinding Fog." },
  { key: "bringer", th: 1, zh: "引花人", en: "Bloombringer", tz: "你的回合結束時，讓亡魂所在格或下一格的 1 個根開花。", te: "At the end of your turn, make 1 root on the soul's space or the next space bloom." },
  { key: "breaker", th: 2, zh: "破霧者", en: "Mistbreaker", tz: "迷霧步驟之前，查看迷霧牌庫頂的 1 張，可以把它放到牌庫底。", te: "Before the mist step, look at the top mist card; you may put it on the bottom." },
  { key: "reaper", th: 2, zh: "收割者", en: "Reaper", tz: "你的第一個行動之前，查看記憶牌庫頂的 2 張，可以用其中 0、1 或 2 張替換你的手牌。換下的牌與沒拿的牌，以任意順序放回牌庫頂或牌庫底。", te: "Before your first action, look at the top 2 memory cards and replace 0, 1 or 2 hand cards with them. Put the returned and untaken cards on the top or bottom of the deck in any order." },
];
export const titleCost = t => [
  `支付 3 朵花（國王的局 2 朵），並棄 1 張${THREADS[t.th].zh}手牌換取。每輪使用一次，用完橫放。`,
  `Pay 3 flowers (2 with the King) and discard 1 ${THREADS[t.th].en} card to take it. Once per round; turn it sideways after use.`,
];

export const LEVELS = [
  { zh: "簡單", en: "Easy", fog: -1, dissolve: 15, cracks: 4, bw: 4, endings: 3, wave: false,
    lz: ["霧勢 −1", "遺忘張數上限 15 張", "裂痕數上限 4 個", "黑水標記 4 個", "關鍵記憶少取 1 朵花（至少 1）", "手牌：單人 7、2–3 人 6、4 人 5", "行動：第一章 4、之後 3；單人 5", "結局卡抽 3 選 1", "亡魂可走進兩岸有怨念的格子"],
    le: ["Fog −1", "Forgotten limit 15 cards", "Crack limit 4", "4 black water markers", "Key memories cost 1 flower less (at least 1)", "Hand: solo 7, 2–3 players 6, 4 players 5", "Actions: 4 in chapter I, then 3; solo 5", "Draw 3 endings, choose 1", "The soul may enter a space with resentment on both banks"] },
  { zh: "困難", en: "Hard", fog: 0, dissolve: 13, cracks: 3, bw: 3, endings: 2, wave: true,
    lz: ["霧勢 +0", "遺忘張數上限 13 張", "裂痕數上限 3 個", "黑水標記 3 個", "關鍵記憶照卡面取花", "手牌：單人 7、2–3 人 6、4 人 5", "行動：3 個（單人 4 個）", "結局卡抽 2 選 1", "破浪標記每人 1 個"],
    le: ["Fog +0", "Forgotten limit 13 cards", "Crack limit 3", "3 black water markers", "Key memories cost the flowers printed", "Hand: solo 7, 2–3 players 6, 4 players 5", "Actions: 3 (solo 4)", "Draw 2 endings, choose 1", "1 wave marker for each player"] },
];
export const HAND = { 1: 7, 2: 6, 3: 6, 4: 5 };
export const actionsFor = (level, players, ch) => (players === 1 ? (level === 0 ? 5 : 4) : level === 0 && ch === 0 ? 4 : 3);

export const SOUL_ART = { open: "soul-nameless", child: "soul-child", garland: "soul-garland", king: "soul-king", bride: "soul-bride" };
export const SOUL_ORDER = ["open", "child", "garland", "king", "bride"];
export const SOULS = {
  child: { zh: "最後火光的孩子", en: "The Child of the Last Flame", rz: "照亮前路", re: "Light the Way", tz: "每章一次：亡魂本回合不能前進、而下一格有根沒有花時，讓那個根開花，亡魂照常前進。用過就把這張牌橫放，過門時轉正。",
    te: "Once per chapter: if the soul cannot move because the next space has a root but no flower, that root blooms and the soul moves. Turn this card sideways; upright again at the next gate." },
  garland: { zh: "花環少女", en: "The Garland Girl", rz: "送花", re: "Giving Flowers", tz: "把記憶寫進書中時，取下的花照常翻回根；之後再讓亡魂所在格或前方 1 個連得上的根開花（可以是剛翻回的那個）。",
    te: "When you write a memory into the book, the flower you take off turns back into a root as usual; then make 1 connected root on the soul's space or ahead bloom (it may be the one that just turned back)." },
  king: { zh: "渡船上的國王", en: "The King on the Barge", rz: "把劍還給湖", re: "Return the Sword", tz: "整局一次，亡魂行動之前（不佔行動），移除亡魂前方 2 格內所有怨念與黑水標記。支付花朵換取稱號時少付 1 朵。在某位玩家的回合中亡魂承受裂痕時，那位玩家失去稱號。",
    te: "Once per game, before the soul acts (free), remove all resentment and black water markers within 2 spaces ahead of the soul. Titles cost 1 flower less. When the soul takes a crack during a player's turn, that player loses their title." },
  bride: { zh: "留在冥府的新娘", en: "The Bride Who Stayed Below", rz: "不能回頭", re: "She Does Not Look Back", tz: "只能從亡魂所在格或後一格把記憶寫進書中。整局第一次亡魂不能前進而要遺忘時，改為把亡魂拉回一格，不遺忘。",
    te: "Memories can be written into the book only from the soul's space or the space behind it. The first time the soul cannot move and would forget, pull it back 1 space instead; forget nothing." },
  open: { zh: "無名渡河", en: "The Nameless Crossing", rz: "自己選的名字", re: "A Name of Its Own", tz: "書上的一般記憶格沒有欄位限制。亡魂通過門時，這章走哪條絲線由你們選。",
    te: "The book's memory cells have no field restrictions. When the soul passes a gate, you choose that chapter's thread." },
};

export const KNOT_LIMIT = 7;
export const BONUS = [
  ["這回合下一次把記憶寫進書中時，不必取下花。", "Your next write into the book this turn keeps its flower."],
  ["讓 1 個根開花。", "Make 1 root bloom."],
  ["這張牌不打結，再解開 1 個結。", "This card ties no knot; untie 1 more."],
];
export const PENALTY = [
  [["亡魂所在格放 1 個怨念", "1 resentment on the soul's space"], ["前方第 2 格放 1 個怨念", "1 resentment 2 spaces ahead"], ["前方第 2 格放 1 個怨念＋1 道裂痕", "1 resentment 2 spaces ahead + 1 crack"]],
  [["亡魂下次不移動，遺忘 1 張", "The soul skips its next move; forget 1"], ["亡魂下次不移動，遺忘 2 張", "The soul skips its next move; forget 2"], ["亡魂下次不移動，遺忘 3 張，再將 2 個河岸板塊翻回霧面朝上", "The soul skips its next move; forget 3; turn 2 more bank tiles fog side up"]],
  [["下一格放 1 個黑水", "1 black water on the next space"], ["下一格與前方第 3 格各放 1 個黑水", "1 black water on the next space and 1 on the 3rd space ahead"], ["下一格與前方第 3 格各放 1 個黑水＋遺忘 1 張", "1 black water on the next space and 1 on the 3rd space ahead + forget 1"]],
];
export const REWARDS = [["從河上移除 2 個黑水標記", "Remove 2 black water markers from the river"], ["在命運織機上解開共 6 個結", "Untie 6 knots in total on the Loom"], ["從遺忘堆移除 3 張，放回盒中", "Remove 3 cards from the forgotten pile to the box"]];
