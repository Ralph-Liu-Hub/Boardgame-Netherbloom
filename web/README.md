English | [正體中文](README.zh-TW.md)

# Netherbloom web table

A **manual virtual table** for Netherbloom V6, for publisher previews, hosted on Vercel. It works like a physical table
(or Screentop.gg): players move every card, tile and token by hand. **The page carries out rules only when a player presses
"Auto End Turn".**

- **The table**: the River (15 spaces, two banks each), the Mist area, the Loom of the Fates, the three chapter pages of
  the Book of Remembrance (each written as a page of story with two memory slots and a key memory slot), the Ledger,
  the key memories, the ending, the titles and the supply. "Fit" fills the window with the boards.
- **Your own column**: the right-hand side of your screen holds your area (title, wave marker, the oar) above your hand. Nobody else's hand or area is drawn; the seat buttons show only what is public (hand
  size, title, wave marker used). The board fills the rest of the window under a single top bar.
- **Play area and Box**: put a card you play in the Play area while it is read and carried out; drag anything removed
  from the game into the Box (right-click it to look through and take things back).
- **Next-step hints**: when switched on, a strip along the bottom of the board; the board makes room for it.
- **Seeing the others play**: online, you watch other players drag pieces as they do it, and every change glides from
  where it was to where it went (cards to or from a hand travel face down).
- **Moving things**: drag any card, tile or token; it snaps to the nearest space, bank, track cell or book slot. Double-click
  (or `F`) flips; `R` turns a card sideways or upright. Drag from a pile to take its top card; drop on a pile to
  put a card on top (`Alt` for the bottom); `Shift`+drag moves a whole pile. Right-click for more: draw, deal one each,
  shuffle, look through, peek at a face-down card, give a card to another player, return to the box.
- **Hands**: the bar along the bottom holds your hand. Other players see only how many cards you hold.
- **Next-step hints** (a switch in the top bar): an optional panel that walks through set-up, the turn, the end of the turn,
  the gate and the far shore, and lights up the boards each step touches. It only describes; it never moves anything.
  Everyone at the table shares the same step.
- **Set-up**: opening a table sorts every component into its own labelled pile or tray, unshuffled. The players set the game
  up themselves, step by step with the hints. An admin can press "Auto Setup" instead.
- **Auto End Turn**: any player at any seat, on one screen or online, can have the page carry out the end of the turn: the
  soul's move, forgetting, the fog, the mist card, the gate, drawing back to the hand limit and passing the oar. It stops to
  ask whenever the players have a choice. While it runs nobody else can move pieces; one undo step is kept for each change.
- **Undo / redo** (`Ctrl+Z` / `Ctrl+Y`) and a **log** of every manual action. The table is saved in the browser and can be resumed.
- **Rulebook**: the Rulebook, Solo Rulebook and Player Aid (`docs/rules/zh-TW/V6`, `docs/rules/en/V6`) in a searchable drawer.
- **Same screen or online**: one device passed around the table (a cover screen hides the hands between seats), or 2–4
  players on their own computers. The host's browser holds the table; others join with a five-letter code over WebRTC (PeerJS).
- **Login**: every page and asset sits behind `/login`. The account, password and cookie-signing secret are Vercel environment
  variables (`NB_USER`, `NB_PASS`, `NB_SECRET`), never source code.

```bash
cd web
npm test                                           # component data and Book pages, login and play-log checks
npm run test:e2e                                   # browser tests (Playwright + Chromium): every soul / difficulty / player count,
                                                   # automatic end of turn, whole bot games, drag and drop, piles, tracks, hints, lobby, phone, touch, pinch, online play
python3 -m http.server 8765 --directory public     # local play without login
python3 tools/build_rules.py                       # after changing docs/rules/*/V6
```

## Deploying

Live at **https://netherbloom.vercel.app** (Vercel project `netherbloom`, team ralph-liu-hub). The project serves `public/`, has no install step, and needs `NB_USER`, `NB_PASS` and `NB_SECRET` set in its environment.

The table loads its ES modules directly (`public/assets/table.js`), so no bundling step is needed.

Vercel builds a preview for every pull request on this repository (root directory `web`).

| Path | What it does |
|---|---|
| `middleware.js` | Sends anyone without a valid session cookie to `/login` |
| `api/login.js`, `api/logout.js`, `api/_session.js` | Sign-in and the signed HttpOnly cookie |
| `public/assets/table.js` | The manual table: boards, pieces, piles, hands, context menu, undo, hints panel, online sync, lobby |
| `public/assets/table-data.js` | Threads, Mist decks, tiles, titles, difficulties, souls |
| `public/assets/table-cards.js` | Every card with its words in both languages: memories, key memories, endings, Mist |
| `public/assets/table-book.js`, `table-prologue.js` | The Book of Remembrance: chapter pages and prologues |
| `public/assets/table-hints.js` | The next-step hints |
| `public/assets/rules-v6.js` | Generated: the rulebooks and player aids |
| `public/assets/net.js` | Online play over WebRTC |

## Languages

The table runs in Traditional Chinese or English (the button at the top right). Everything follows the language:
the interface, cards, boards, the Book, the hints, the rulebooks and the player aids.

The V5 card and story data that `print/v5` still uses now lives in `print/v5/data`.
