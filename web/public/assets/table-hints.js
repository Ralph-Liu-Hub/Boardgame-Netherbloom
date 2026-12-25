// The optional "next step" panel: the order of play from the rulebook. It only describes; it never moves anything.
export const PHASES = [
  { key: "setup", zh: "準備", en: "Set-up" },
  { key: "turn", zh: "你的回合", en: "Your turn" },
  { key: "end", zh: "回合結束", en: "End of turn" },
  { key: "gate", zh: "過門", en: "The gate" },
  { key: "shore", zh: "彼岸", en: "Far shore" },
];
const ul = items => `<ul>${items.filter(Boolean).map(i => `<li>${i}</li>`).join("")}</ul>`;
// a step: its phase, title, the boards it lights up, and its lines in both languages (written from the game in play)
const st = (phase, zh, en, focus, z, e, more = {}) => ({ phase, zh, en, focus, body: (c, g) => ul((g === "en" ? e : z)(c)), ...more });

export const STEPS = [
  st("setup", "1. 河岸板塊", "1. The bank tiles", ["setup", "river"],
    c => ["在準備區的三疊河段板塊上各按右鍵「擺滿第…河段的河岸」：特殊板塊和隨機抽出的板塊會洗在一起，霧面朝上放好；剩下的不看，放回盒中。", `特殊板塊：第二河段是 1 塊花田；第三河段是花田${c.specials.includes(4) ? "、寒霜各 1 塊" : " 1 塊（2 人局不用寒霜，放回盒中）"}。`, "第 1 格沒有板塊。"],
    c => ["On the set-up board, right-click each of the three section piles, “Fill section …'s banks”: its special tiles and tiles drawn at random are shuffled together and laid fog side up; the rest go in the box unseen.", `Special tiles: section II has 1 Flower Field; section III has 1 Flower Field${c.specials.includes(4) ? " and 1 Frost" : " (with 2 players the Frost goes back in the box)"}.`, "Space 1 has no tiles."]),
  st("setup", "2. 最初的花與亡魂", "2. The first flowers and the soul", ["river", "supply"],
    () => ["從供應區拖 2 個根／花到第 1 格的左岸與右岸，雙擊翻成花。", "把亡魂標記放在此岸（第 0 格）中央，霧標記放在第 1 格之前。"],
    () => ["Drag 2 root/flower tokens from the supply onto both banks of space 1 and double-click them to flowers.", "Put the soul marker in the centre of the near shore (space 0) and the fog marker just before space 1."]),
  st("setup", "3. 記憶牌庫與迷霧牌庫", "3. The memory and mist decks", ["ledger", "landing", "setup"],
    () => ["記憶牌庫按右鍵「洗牌」。", "凶霧洗牌，拖 2 張到淺霧、2 張到濃霧、2 張到深霧；剩下 2 張不看，放回盒中。", "三副迷霧各自洗牌，翻開淺霧的第 1 張放在「前方的霧」。"],
    () => ["Right-click the memory deck and shuffle it.", "Shuffle the Harsh Mist and drag 2 cards onto Pale Mist, 2 onto Thick Mist and 2 onto Deep Mist; the last 2 go in the box unseen.", "Shuffle the three mist decks and turn the first Pale Mist card onto “Mist ahead”."]),
  st("setup", "4. 關鍵記憶與結局卡", "4. Key memories and the ending", ["landing"],
    c => ["每一章的「備用」洗牌，抽 1 張條件面朝上放在左邊的格子；其餘 2 張面朝下備用。", `結局卡洗牌，抽 ${c.level.endings} 張，大家一起選 1 張，條件面朝上放在亡魂牌旁；其餘放回盒中。`],
    c => ["Shuffle each chapter's reserves and draw 1 onto the slot to its left, condition side up; the other 2 stay face down.", `Shuffle the endings, draw ${c.level.endings} and choose 1 together: put it beside the Soul card, condition side up. The rest go in the box.`]),
  st("setup", "5. 織機、渡帳與稱號", "5. The Loom, Ledger and titles", ["loom", "ledger", "supply"],
    c => ["迴響標記放在織機旁。", `黑水標記放 ${c.level.bw} 個到渡帳的圓格${c.level.bw < 4 ? "，其餘放回盒中" : ""}。`, "5 張稱號牌排在供應區上方。"],
    c => ["Put the echo marker beside the Loom.", `Put ${c.level.bw} black water markers on the Ledger's circles${c.level.bw < 4 ? "; the rest go in the box" : ""}.`, "Lay the 5 titles in the row at the top of the supply."]),
  st("setup", "6. 玩家準備", "6. The players", ["ledger", "supply"],
    c => [`每人抽 ${c.hand} 張記憶牌：這也是手牌上限。`, c.level.wave && "每人拿 1 個破浪標記，藍色面朝上。", c.players > 1 && "最近搭過船的玩家拿船槳，成為起始玩家。", c.players > 1 && "隱臆之約：可以說手上的絲線、欄位與記憶文字；不能說牌名和效果，也不能給別人看手牌。"],
    c => [`Everyone draws ${c.hand} memory cards: this is also the hand limit.`, c.level.wave && "Everyone takes 1 wave marker, blue side up.", c.players > 1 && "Whoever was on a boat most recently takes the oar and goes first.", c.players > 1 && "The covenant: you may tell others the threads, fields and memory text in your hand, but not card names or effects, and never show your cards."]),

  st("turn", "第一個行動之前", "Before your first action", ["supply", "river"],
    c => [`可以從亡魂所在格或身後取下 ${c.soul === "king" ? 2 : 3} 朵花（翻回根），並棄 1 張同絲線的手牌，拿 1 張稱號。${c.players > 1 ? "每人最多 1 個。" : "新的稱號取代舊的，舊的移出遊戲。"}`, "收割者的持有者：查看記憶牌庫頂的 2 張，可以替換手牌。", "你的稱號轉正。"],
    c => [`You may take off ${c.soul === "king" ? 2 : 3} flowers (they turn back into roots) from the soul's space or behind it and discard 1 card of the title's thread to take a title. ${c.players > 1 ? "At most 1 each." : "A new title replaces the old one, which leaves the game."}`, "The Reaper's holder: look at the top 2 memory cards and swap them with cards in hand.", "Turn your title upright."]),
  st("turn", "你的行動", "Your actions", ["river", "book", "play", "loom"],
    c => [`<b>這回合 ${c.actions} 個行動</b>，同一種可以做好幾次：`, "<b>執行手牌效果</b>：執行效果；在牌的絲線上打 1 個結；迴響移到這條絲線（本來就在，就執行加成）；進棄牌堆（印著「遺忘這張牌」的進遺忘堆）。", "<b>種下記憶</b>：放 1 個根並把牌壓在下面，或壓在亡魂所在格或前方還沒有記憶的根或花底下。打 1 個結。", "<b>把記憶寫進書中</b>：從亡魂所在格或身後，把壓著記憶的花翻回根，把那張記憶放進本章欄位相符的空格。", "<b>翻開關鍵記憶</b>：條件都符合時，取下指定的花，翻開、執行效果、放進手牌。", c.players > 1 ? "<b>換牌</b>：和另一位玩家各換 1 張。" : "<b>換牌</b>：1 張手牌放到牌庫底，看牌庫頂 2 張，拿 1 張，另 1 張放到牌庫底。", c.level.wave && "<b>強行前進一格</b>（不佔行動，每人整局 1 次）：下一格兩岸都有怨念、沒有黑水和關著的門時，把破浪標記翻面，移除兩個怨念，亡魂前進並承受 1 道裂痕。", "行動都做完後，按上方的「自動結算回合」，或照下面的步驟手動執行。"],
    c => [`<b>${c.actions} actions this turn</b>, the same one as often as you like:`, "<b>Play a card's effect</b>: carry it out; tie 1 knot on its thread; move the echo there (already there: carry out the bonus); discard it (“Forget this card” goes to the forgotten pile).", "<b>Plant a memory</b>: place 1 root with the card under it, or slide it under a root or flower without a memory on the soul's space or ahead. Tie 1 knot.", "<b>Write a memory into the Book</b>: on the soul's space or behind it, turn a flower with a memory back into a root and put that memory in this chapter's empty cell with a matching field.", "<b>Turn up the key memory</b>: when its conditions are met, take off the flowers, turn it up, carry out its effect and take it into your hand.", c.players > 1 ? "<b>Swap</b>: exchange 1 card with another player." : "<b>Swap</b>: put 1 card on the bottom of the deck, look at the top 2, keep 1 and put the other on the bottom.", c.level.wave && "<b>Force forward one space</b> (free, once each per game): when both banks of the next space hold resentment, with no black water and no shut gate, flip your wave marker, remove both, move the soul there and take 1 crack.", "When the actions are done, press “Auto End Turn” above, or follow the next steps by hand."]),

  st("end", "1. 引花人與亡魂行動", "1. Bloombringer and the soul's action", ["river", "ledger"],
    c => ["引花人的持有者可以讓亡魂所在格或下一格的 1 個根開花。", "渡帳上有「無法前進」標記：亡魂不移動，遺忘那一格的張數，把標記拿回。", `下一格有花${c.level.wave ? "" : "（或兩岸都有怨念）"}、沒有黑水、沒有被門擋住：亡魂前進 1 格。遺忘 6–9 張時，下一格也有花且沒有黑水就再走 1 格；10 張以上一定再走 1 格（沒有花或有黑水：1 道裂痕）。`, "不能前進：被門擋住就遺忘 1 張。其他情況只執行第一個符合的：堅守標記；守魂者；所在格有花" + (c.soul === "bride" ? "；新娘第一次被拉回一格" : "") + "；都沒有就遺忘 1 張。", "停下的格子有怨念：1 道裂痕。"],
    c => ["The Bloombringer's holder may make 1 root on the soul's space or the next space bloom.", "Cannot-move marker on the Ledger: the soul stays, forget as many as its circle says, and take the marker back.", `The next space has a flower${c.level.wave ? "" : " (or resentment on both banks)"}, no black water and no shut gate: the soul moves 1 space. At 6–9 forgotten it moves 1 more if that space also has a flower and no black water; at 10 or more it always moves 1 more (no flower, or black water: 1 crack).`, "It cannot move: at a shut gate, forget 1. Otherwise only the first that fits: Hold Fast; the Spirit Warden; a flower on its space" + (c.soul === "bride" ? "; the Bride's first time, she is pulled back 1 space" : "") + "; else forget 1.", "Resentment on the space where it stops: 1 crack."]),
  st("end", "2. 迷霧", "2. The mist", ["landing", "river"],
    c => ["執行前方的霧，放進迷霧棄牌堆。", `亡魂這回合沒有前進：把「霧勢${c.level.fog ? " − 1" : ""}」個河岸翻回霧面，從霧標記之後往前，同一格先左岸。根和花移除，壓著的記憶也失去。兩岸都開花的格子，每點霧勢讓 1 朵花翻回根。`, "亡魂所在格兩岸都是霧面：遺忘 1 張。", "翻開本章迷霧牌庫的下一張。"],
    c => ["Carry out the mist ahead and put it in the mist discard.", `The soul did not move this turn: turn as many banks fog side up as the fog value${c.level.fog ? " minus 1" : ""}, onward from the fog marker, left bank first. Roots and flowers go, and the memories under them are lost. Where both banks are in bloom, each point only turns 1 flower back into a root.`, "Both banks of the soul's space are fog side up: forget 1.", "Turn up the next card of this chapter's mist deck."]),
  st("end", "3. 清除、補牌、交出船槳", "3. Clear, draw up, pass the oar", ["river", "ledger"],
    c => ["兩岸都有根或花的格子：黑水放回供應區。不在霧中的怨念，同一側的前一格和後一格都有花：放回供應區。", `補牌到 ${c.hand} 張。牌庫用完就把棄牌堆洗勻。`, c.players > 1 ? "把船槳交給左手邊的玩家。" : "開始下一個回合。"],
    c => ["Black water on a space with a root or flower on both banks goes back to the supply. So does resentment outside the fog with flowers before and after it on the same side.", `Draw up to ${c.hand} cards. When the deck runs out, shuffle the discard pile.`, c.players > 1 ? "Pass the oar to the player on your left." : "Begin the next turn."], { loop: 6 }),

  st("gate", "寫進關鍵記憶、通過門", "The key memory and the gate", ["book", "landing", "ledger"],
    c => ["關鍵記憶放進 ★ 格時：從遺忘堆拿 4 張放進棄牌堆，本章的門打開。", c.soul === "open" ? "亡魂通過門時：這一章走哪條絲線，由你們選。" : "亡魂通過門時：本章的一般記憶，執念和釋懷哪一種多，這章就是那條絲線；一樣多是忘卻。", "獎勵：執念，從河上移除 2 個黑水標記；釋懷，解開共 6 個結；忘卻，從遺忘堆移除 3 張放回盒中。", "之後的迷霧改用新一章的牌庫" + (c.soul === "child" ? "，亡魂牌轉正" : "") + "。"],
    c => ["When the key memory goes into the ★ cell: move 4 cards from the forgotten pile to the discard pile, and the chapter's gate opens.", c.soul === "open" ? "When the soul passes the gate, you choose the chapter's thread." : "When the soul passes the gate: whichever of Obsession and Acceptance has more ordinary memories on this page is the chapter's thread; a tie is Oblivion.", "Reward: Obsession, remove 2 black water markers from the river; Acceptance, untie 6 knots in total; Oblivion, remove 3 forgotten cards to the box.", "From now on use the new chapter's mist deck" + (c.soul === "child" ? ", and turn the Soul card upright" : "") + "."]),
  st("shore", "亡魂抵達彼岸", "The soul reaches the far shore", ["landing", "book"],
    () => ["檢查結局卡：條件全部達成，你們獲勝，把它翻到故事面朗讀；沒有全部達成，你們落敗。", "不論勝負，最後都朗讀書上已經寫下的故事。"],
    () => ["Check the ending: if every condition is met you win; turn it over and read its story. If not, you lose.", "Won or lost, read aloud the story written in the Book."]),
];
