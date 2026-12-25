// The Book of Life: three chapter sheets for every soul (正體中文 / English), as printed.
// A chapter: { t: title, open: 1 opening, or 3 by the last chapter's thread [Obsession, Acceptance, Oblivion],
//   cells: two ordinary-memory cells { f: fields, scene, q, lines: [{ f: field, th: this chapter's thread, last: last
//   chapter's threads, q, s: sentence }] }, end: 3 endings by this chapter's thread, or { Person, Place } by the second
//   memory's field (the Bride's last page) }. "＿＿" / "__" is where the memory's name goes.
const P = "Person", L = "Place", D = "Deed", F = "Feeling";
const ln = (f, zh, en, o = {}) => ({ f, s: [zh, en], ...o });

export const BOOK = {
  child: [
    { t: ["最冷的那一夜", "The Coldest Night"],
      open: [["那是一年中最冷的一夜，也是一年的最後一夜。她赤著腳站在街角，手裡握著一整把沒賣出去的火光。沒有人看見她。", "It was the coldest night of the year, and the last. She stood barefoot on the street corner, holding a whole bundle of little flames no one had bought. No one saw her."]],
      cells: [
        { f: [F, P], scene: ["雪越下越大，街上的腳印一個個被蓋住。", "The snow fell harder; one by one the footprints in the street were covered."], q: ["她要追著人求，還是躲起來？", "Will she chase after people and beg, or hide?"],
          lines: [ln(P, "我追著人求，每一張臉都像＿＿。", "I chased after people and begged; every face looked like __."), ln(F, "我躲進牆角，心裡只有＿＿。", "I hid in the corner of a wall, with nothing in my heart but __.")] },
        { f: [D, F], lines: [ln(D, "我不肯回家，心裡想著自己曾經＿＿。", "I would not go home; I kept thinking of the time I __.", { th: 0 }), ln(D, "我不再叫賣，想起自己也曾經＿＿。", "I stopped calling out my wares, and remembered that I too once __.", { th: 1 }), ln(F, "我已經不太冷了，只剩＿＿。", "I am not so cold anymore; all that is left is __.", { th: 2 })] }],
      end: [["她不肯回家，也不肯放手。她要在火光裡，找到一個溫暖的地方。", "She will not go home, and she will not let go. In the flames she will find somewhere warm."], ["她不再等人停下腳步。她劃亮一根火光，只為了自己。", "She no longer waits for anyone to stop. She strikes a flame just for herself."], ["她忘了自己為什麼站在這裡。她想不起家在哪個方向，靠著牆坐下，劃亮了一根火光。", "She forgot why she was standing there. She cannot remember which way home is; she sits down against the wall and strikes a flame."]] },
    { t: ["火光裡的東西", "What Lives in the Flames"],
      open: [["第一根火光亮起，她看見一座大鐵爐。她把手伸過去，火就熄了。她又劃了一根。", "The first flame flares, and she sees a great iron stove. She reaches out her hands, and the flame goes out. She strikes another."], ["第一根火光亮起，她看見一座大鐵爐。她沒有伸手，只是看著，覺得暖和了一點。", "The first flame flares, and she sees a great iron stove. She does not reach out; she only watches, and feels a little warmer."], ["第一根火光亮起，她看見一座大鐵爐，卻想不起自己剛才有多冷。", "The first flame flares, and she sees a great iron stove, but she cannot remember how cold she was a moment ago."]],
      cells: [
        { f: [F, L], q: ["下一根火光裡，出現了什麼？", "What appears in the next flame?"], lines: [ln(L, "火光裡，出現了＿＿。", "In the flame appears __."), ln(F, "火光裡，我又想起＿＿。", "In the flame, I remember __ again.")] },
        { f: [D, P], scene: ["火光熄了，眼前又是那面又冷又濕的牆。", "The flame goes out; before her is the cold, wet wall again."], q: ["再劃一根，這次是誰？", "One more, and who is it this time?"], lines: [ln(P, "火光裡，有＿＿。", "In the flame there is __."), ln(D, "火光裡，我看見自己正在＿＿。", "In the flame, I see myself __.")] }],
      end: [["她一根接一根地劃，火柴很快就燒完了。她不讓那些東西離開。手裡只剩最後一把了。", "She strikes them one after another, and the matches are soon gone. She will not let those things leave. Only the last bundle is left in her hand."], ["最後一根火光裡，有一顆落下的星星。奶奶說過：星星落下，就有一個靈魂要回家了。", "In the last flame there is a falling star. Grandmother used to say: when a star falls, a soul is going home."], ["火光裡好像有一個人，她認不出是誰。暖爐、烤鵝、聖誕樹，一樣接一樣消失。她不記得它們出現過。", "There seems to be someone in the flame, but she cannot tell who. The stove, the roast goose, the Christmas tree vanish one after another. She does not remember that they were ever there."]] },
    { t: ["來帶我回家的人", "The One Who Came to Take Me Home"],
      open: [["她把最後一把火光全部劃亮，好把看見的東西都留住。光裡，站著一個人。", "She strikes the whole last bundle at once, to keep everything she has seen. In the light stands someone."], ["她劃亮最後一根火光，不害怕它熄滅。光裡，站著一個人。", "She strikes the last flame, unafraid of it going out. In the light stands someone."], ["她不知道自己在等什麼。最後一根火光亮起，光裡站著一個人。", "She does not know what she is waiting for. The last flame flares, and in its light stands someone."]],
      cells: [
        { f: [P], lines: [ln(P, "火光裡站著的，是＿＿。", "Standing in the flame is __.")] },
        { f: [D, L], scene: ["火光開始搖晃，那個人的臉也跟著模糊。", "The flame begins to flicker, and the face blurs with it."], lines: [ln(D, "為了留住她，我把自己曾經＿＿的事，都說給她聽。", "To keep her here, I told her everything about the time I __.", { th: 0 }), ln(L, "她說，要帶我去＿＿。", "She says she will take me to __.", { th: 1 }), ln(L, "我只記得＿＿。", "All I remember is __.", { th: 2 })] }],
      end: [["雪落在她的睫毛上，沒有融化。最後一根火光，在她手裡熄滅。", "Snow settles on her eyelashes and does not melt. The last flame goes out in her hand."], ["雪停了。她被抱了起來，抱得很緊。", "The snow has stopped. She is lifted up and held tight."], ["天快亮了。雪落在她的睫毛上，她已經不記得那個人是誰。", "Dawn is near. Snow settles on her eyelashes; she no longer remembers who that person was."]] },
  ],
  garland: [
    { t: ["每個人一朵花", "A Flower for Everyone"],
      open: [["春天來的時候，她在溪邊採花。她要為她愛的每一個人，都編一朵。", "When spring came, she picked flowers by the brook. For everyone she loved, she would weave one."]],
      cells: [
        { f: [F, P, L], q: ["第一朵花，要給誰？", "Who gets the first flower?"], lines: [ln(P, "第一朵花，我給了＿＿。", "The first flower, I gave to __."), ln(L, "第一朵花，我放在＿＿。", "The first flower, I laid at __."), ln(F, "第一朵花，我留給自己，為了記住＿＿。", "The first flower, I kept for myself, to remember __.")] },
        { f: [F, P, L], scene: ["一陣風吹散了籃子裡的花瓣。", "A gust of wind scatters the petals in her basket."], lines: [ln(L, "我每天都去＿＿，等他來拿他那一朵。", "Every day I went to __, waiting for him to come for his.", { th: 0 }), ln(F, "每送出一朵，我就想起＿＿。", "With every flower I gave away, I remembered __.", { th: 1 }), ln(P, "我編了一朵花，卻忘了它是給＿＿的。", "I wove a flower, but forgot it was meant for __.", { th: 2 })] }],
      end: [["他那一朵，一直沒有人來拿。她把最好看的那一朵藏起來，等他開口。", "No one ever came for his. She hides the loveliest one away, waiting for him to ask."], ["她把花一朵一朵送出去，自己一朵也沒留，卻覺得很快樂。", "She gives the flowers away one by one and keeps none for herself, yet she is happy."], ["她編了好多花，卻忘了是為誰編的。", "She weaves so many flowers, but forgets whom they were for."]] },
    { t: ["裝作不認識我的人", "The One Who Pretended Not to Know Me"],
      open: [["父親死了。他們匆匆埋了他，沒有儀式。她站在墓旁，等那個許諾要娶她的人來扶她。", "Her father is dead. They buried him in haste, without rites. She stands by the grave, waiting for the man who promised to marry her to come and hold her up."], ["父親死了。她把剩下的花都放在他的墓上，然後去找那個許諾要娶她的人。", "Her father is dead. She lays all her remaining flowers on his grave, then goes to find the man who promised to marry her."], ["父親死了。她站在墓前，想不起自己為什麼要哭。", "Her father is dead. She stands before the grave and cannot remember why she should cry."]],
      cells: [
        { f: [P], lines: [ln(P, "父親下葬那天，我一直想著＿＿。", "The day my father was buried, I kept thinking of __.")] },
        { f: [D, F], scene: ["墳上沒有立碑，雨很快就把泥土沖平了。", "No stone was set on the grave, and the rain soon washed the earth flat."], lines: [ln(F, "他說不認識我。我心裡只剩＿＿。", "He said he did not know me. All that was left in my heart was __.", { th: 0 }), ln(D, "我沒有追上去。我想起自己曾經＿＿。", "I did not run after him. I remembered the time I __.", { th: 1 }), ln(D, "我好像曾經＿＿，為了誰呢？", "I think I once __, but for whom?", { th: 2 })] }],
      end: [["她開始唱歌，唱著情人與墳墓，唱得每個人都不敢看她。", "She begins to sing, of lovers and of graves, until no one can bear to look at her."], ["她把剩下的花編成花環，一邊唱，一邊往溪邊走去。", "She weaves the flowers that are left into a garland and walks toward the brook, singing."], ["她唱的歌，開始沒有歌詞。她拿著花環，一邊唱，一邊往溪邊走去。", "The songs she sings begin to lose their words. Carrying the garland, she walks toward the brook, singing."]] },
    { t: ["溪上的垂柳", "The Willow over the Brook"],
      open: [["她一直唱著那首歌，走到了溪邊。他沒有跟來。", "She kept singing that song all the way to the brook. He did not follow."], ["她拿著花環走到溪邊，要把它掛在垂柳上。", "She carries the garland to the brook, to hang it on the willow."], ["她不知道自己怎麼走到溪邊的。歌還在唱。", "She does not know how she came to the brook. The song goes on."]],
      cells: [
        { f: [F], lines: [ln(F, "我把它放在胸口：＿＿。", "I hold it to my chest: __.")] },
        { f: [D, P], scene: ["柳枝低低地垂在水面上。", "The willow branches hang low over the water."], lines: [ln(D, "水漫上來時，我還在＿＿。", "When the water rose, I was still __.", { th: 0 }), ln(P, "最後，我原諒了＿＿。", "In the end, I forgave __.", { th: 1 }), ln(D, "我已經不記得自己曾經＿＿。", "I no longer remember that I once __.", { th: 2 })] }],
      end: [["花環上的花，一朵一朵落進水裡。溪水托著她的衣裙，她漂了一會兒，還在唱。", "The flowers of the garland fall into the water one by one. The brook bears up her dress; she floats a while, still singing."], ["她把花環掛在垂柳上，然後輕輕滑進水裡。水很涼，很溫柔。", "She hangs the garland on the willow, then slips gently into the water. The water is cool, and very kind."], ["溪水托著她的衣裙。她已經不記得，這首歌是唱給誰的。", "The brook bears up her dress. She no longer remembers who the song was for."]] },
  ],
  king: [
    { t: ["最後一支軍隊", "The Last Army"],
      open: [["他贏下了每一場仗，除了最後一場。日落時，戰場上只剩烏鴉，和一頂沾了泥的王冠。", "He won every battle but the last. At sunset only crows were left on the field, and a crown caked with mud."]],
      cells: [
        { f: [L], lines: [ln(L, "我站在＿＿，數著還活著的人。", "I stood at __, counting the living.")] },
        { f: [D, F, P, L], scene: ["烏鴉落在倒下的旗幟上。", "Crows settle on the fallen banners."], lines: [
          ln(D, "防線早已失守，我想起自己曾經＿＿，就不肯後退。", "The line was long broken, but I remembered the time I __, and would not fall back.", { th: 0, q: ["防線已經失守，他要怎麼守？", "The line has already broken; how will he hold?"] }),
          ln(F, "我不肯摘下王冠，心裡只有＿＿。", "I would not take off the crown; my heart held only __.", { th: 0 }),
          ln(P, "我摘下王冠，交給了＿＿。", "I took off the crown and gave it to __.", { th: 1, q: ["殘兵要回家了，那頂王冠怎麼辦？", "The last of the army is going home; what becomes of the crown?"] }),
          ln(L, "我把最後的殘兵送回＿＿。", "I sent the last of my soldiers back to __.", { th: 1 }),
          ln(F, "日落時，我心裡只剩＿＿。", "At sunset, all that was left in my heart was __.", { th: 2, q: ["日落之後，他還記得什麼？", "After sunset, what does he still remember?"] }),
          ln(P, "我只記得＿＿，其他都想不起來了。", "I remember only __; nothing else comes back.", { th: 2 })] }],
      end: [["最後一個傳令兵沒有回來。他戴著沾了泥的王冠回到城堡，不准任何人提起這場仗。", "The last messenger did not return. He returns to the castle wearing the muddy crown, and forbids anyone to speak of the battle."], ["他把王冠放在別人手裡。戰爭結束了，但還有一件事沒有結束。", "He places the crown in another’s hands. The war is over, but one thing is not."], ["他回到城堡，想不起自己打了幾年的仗，只覺得很累。", "He returns to the castle and cannot remember how many years he fought; he only feels tired."]] },
    { t: ["王后與摯友", "The Queen and the Friend"],
      open: [["他死守著王座，像死守那道早已失守的防線。", "He clings to the throne as he clung to that long-broken line."], ["他回到城堡。城堡很安靜，安靜得讓他想起了王后，和他最好的朋友。", "He returns to the castle. It is quiet, so quiet that he thinks of the queen, and of his dearest friend."], ["他回到一座不太認得的城堡。", "He returns to a castle he hardly recognises."]],
      cells: [
        { f: [L], lines: [ln(L, "我死守在＿＿，不肯離開。", "I held fast at __ and would not leave.", { last: [0] }), ln(L, "我回到＿＿，那裡已經沒有人在等我。", "I went back to __, and no one was waiting for me there.", { last: [1, 2] })] },
        { f: [F, P], q: ["他怎麼得知真相？", "How does he learn the truth?"], lines: [ln(P, "讓我心碎的，是＿＿。", "What broke my heart was __."), ln(F, "有人在我耳邊說了那件事。那一夜，我心裡是＿＿。", "Someone whispered it in my ear. That night my heart was __.")] }],
      end: [["圓桌邊的位子，一個接一個空了。同袍分成兩邊，刀劍相向。他贏了這場內戰，卻失去了一半的騎士，和全部的朋友。", "The seats around the round table empty, one after another. Brothers in arms split into two sides and draw swords on each other. He won the civil war, but lost half his knights and all his friends."], ["圓桌邊的位子，一個接一個空了。他原諒了他們，卻來不及告訴他們。王國已經開始崩塌。", "The seats around the round table empty, one after another. He forgave them, but too late to tell them. The kingdom has begun to fall."], ["圓桌邊的位子，一個接一個空了。他不再記得背叛，也不再記得愛。他只是很累。", "The seats around the round table empty, one after another. He no longer remembers the betrayal, nor the love. He is only tired."]] },
    { t: ["湖中之手", "The Hand in the Lake"],
      open: [["他拖著致命的傷回到湖邊。那柄劍還在他手裡，他不肯放。", "He drags his mortal wound back to the lake. The sword is still in his hand, and he will not let it go."], ["他倒在最後一片戰場上。他知道，那柄劍該回去了。", "He falls on the last battlefield. He knows the sword must go back."], ["他倒在一片戰場上，手裡握著一柄劍，卻想不起它是從哪裡來的。", "He falls on a battlefield, a sword in his hand, and cannot remember where it came from."]],
      cells: [
        { f: [P], lines: [ln(P, "躺在黑色的渡船上，我想起了＿＿。", "Lying on the black barge, I remembered __.")] },
        { f: [D, F], scene: ["湖面起了霧。", "Mist rises on the lake."], lines: [ln(F, "我捨不得放手，心裡只有＿＿。", "I could not bear to let go; my heart held only __.", { th: 0 }), ln(D, "我這一生曾經＿＿，那就夠了。", "In this life I once __, and that is enough.", { th: 1 }), ln(F, "我只感覺到＿＿。", "All I can feel is __.", { th: 2 })] }],
      end: [["騎士回來說，劍已經扔了。他知道那是謊話。渡船駛進霧裡，再也看不見岸。", "The knight comes back and says the sword has been thrown away. He knows it is a lie. The barge sails into the mist, and the shore is lost from sight."], ["三位蒙面的女子守著他，一路沒有說話。", "Three veiled women keep watch over him, silent all the way."], ["渡船駛進霧裡。他想不起那柄劍，是從哪裡來的。", "The barge sails into the mist. He cannot remember where the sword came from."]] },
  ],
  bride: [
    { t: ["正午的婚禮", "The Wedding at Noon"],
      open: [["她在正午成婚。草原上的花開得正好，每個人都在跳舞。", "She was married at noon. The meadow was in full flower, and everyone was dancing."]],
      cells: [
        { f: [P, L], q: ["她記得那天的什麼？", "What does she remember of that day?"], lines: [ln(L, "我們在＿＿許下誓言。", "We made our vows at __."), ln(P, "我在人群裡笑個不停，心裡想著＿＿。", "I laughed and laughed in the crowd, thinking of __.")] },
        { f: [D, F], scene: ["草叢裡有東西在動。", "Something moves in the grass."], lines: [ln(F, "倒下的時候，我心裡只有＿＿。", "As I fell, my heart held only __.", { th: 0 }), ln(D, "閉上眼睛前，我想起自己曾經＿＿。", "Before I closed my eyes, I remembered the time I __.", { th: 1 }), ln(D, "我好像曾經＿＿，卻想不起那是哪一天。", "I think I once __, but I cannot remember which day it was.", { th: 2 })] }],
      end: [["她不肯閉上眼睛。她要再看他一眼。", "She will not close her eyes. She wants to see him one more time."], ["他跑過草原，跑得太慢了。她看見他跑過來，對他笑了一下，然後閉上了眼睛。", "He ran across the meadow, too slowly. She sees him running toward her, smiles at him, and closes her eyes."], ["她醒來時，已經在黑暗裡。她只記得那天是正午。", "When she wakes, she is already in the dark. She remembers only that it was noon."]] },
    { t: ["向上的窄梯", "The Narrow Stair"],
      open: [["她在冥府的門口等著，不肯往裡走。然後，她聽見了他的歌聲。", "She waits at the gate of the underworld and will not go in. Then she hears his song."], ["她安靜地走進冥府。然後，她聽見了他的歌聲。", "She walks quietly into the underworld. Then she hears his song."], ["她在黑暗裡走了很久。然後，有人用歌聲叫她的名字。", "She walks in the dark for a long time. Then someone calls her name in song."]],
      cells: [
        { f: [F, P], q: ["黑暗裡傳來什麼？", "What comes out of the dark?"], lines: [ln(P, "歌聲裡，我想起了＿＿。", "In the song, I remembered __."), ln(F, "聽見歌聲的時候，我心裡是＿＿。", "When I heard the song, my heart was __.")] },
        { f: [D, F], scene: ["冥王開口了：「在抵達光明之前，你絕不能回頭。」", "The lord of the dead speaks: “Until you reach the light, you must never look back.”"], lines: [ln(D, "我一句話也不能說，只能想著自己曾經＿＿。", "I could not say a single word; I could only think of the time I __.", { th: 0 }), ln(F, "我跟在後面，心裡是＿＿。", "I followed behind, and my heart was __.", { th: 1 }), ln(D, "我只是＿＿，不知道為什麼。", "I was only __, and I do not know why.", { th: 2 })] }],
      end: [["他的腳步慢了下來。光就在前面。只差一步。", "His footsteps slow. The light is just ahead. Only one step more."], ["光就在前面。她幾乎聞得到草原的味道。", "The light is just ahead. She can almost smell the meadow."], ["光就在前面。她不記得自己為什麼要往上走，只是跟著。", "The light is just ahead. She does not remember why she is climbing; she only follows."]] },
    { t: ["回頭的那一瞬間", "The Instant He Looked Back"],
      open: [["只差一步。她緊緊盯著他的背影。他轉過了頭。", "Only one step more. She stares hard at his back. He turns his head."], ["只差一步。她看著他的背影，心裡很平靜。他轉過了頭。", "Only one step more. She watches his back, and her heart is calm. He turns his head."], ["只差一步。前面的人停了下來，轉過了頭。", "Only one step more. The one ahead stops and turns his head."]],
      cells: [
        { f: [D, F, L], lines: [ln(F, "墜落的時候，我心裡只有＿＿。", "As I fell, my heart held only __.", { th: 0 }), ln(D, "我原諒了他，也原諒了曾經＿＿的自己。", "I forgave him, and forgave the self who once __.", { th: 1 }), ln(L, "我想起＿＿，卻想不起那裡有誰。", "I remember __, but not who was there.", { th: 2 })] },
        { f: [P, L], scene: ["光就在前面，卻越來越遠。", "The light is just ahead, yet farther and farther away."], q: ["她最後記住了什麼？", "What does she remember in the end?"], lines: [ln(P, "我記住了＿＿。", "I remembered __."), ln(L, "我記住了＿＿，和那天正午的陽光。", "I remembered __, and the sunlight of that noon.")] }],
      end: { Person: ["她墜回黑暗裡，手裡只剩那一瞬間。", "She falls back into the dark, with nothing left in her hands but that instant."], Place: ["她墜回黑暗裡，手裡只剩一片草原。", "She falls back into the dark, with nothing left in her hands but a meadow."] } },
  ],
  open: [
    { t: ["我曾是誰", "Who I Was"],
      open: [["一個沒有名字的亡魂在此岸醒來，口袋裡沒有銅錢。", "A nameless soul wakes on the near shore, with no coin in its pocket."]],
      cells: [
        { f: [P, L], q: ["它先想起了什麼？", "What does it remember first?"], lines: [ln(L, "我生於＿＿附近。", "I was born near __."), ln(P, "我愛過＿＿。", "I loved __.")] },
        { f: [D, F], scene: ["霧裡有人在叫一個名字，不是它的。", "Someone in the fog is calling a name, not its own."], lines: [ln(D, "我曾經＿＿，一直不肯忘。", "I once __, and never would forget it.", { th: 0 }), ln(D, "我曾經＿＿，這樣就好。", "I once __, and that is enough.", { th: 1 }), ln(F, "只剩下＿＿。", "All that is left is __.", { th: 2 })] }],
      end: [["它抓住了這幾段記憶，不肯讓它們沉下去。", "It holds on to these few memories and will not let them sink."], ["它不急著想起來。想起多少，就是多少。", "It is in no hurry to remember. However much comes back is how much there is."], ["又有一段記憶被河水帶走。它甚至不知道自己忘了什麼。", "Another memory is carried off by the river. It does not even know what it has forgotten."]] },
    { t: ["我做過什麼", "What I Did"],
      open: [["它抓住的記憶越來越重，但它不肯放手。", "The memories it holds grow heavier, but it will not let go."], ["它不急，一步一步往前走。", "It is in no hurry, and walks on step by step."], ["又有一段記憶被河水帶走，它甚至不知道那是什麼。", "Another memory is carried off by the river; it does not even know what it was."]],
      cells: [
        { f: [L], lines: [ln(L, "在＿＿，", "At __,")] },
        { f: [D, F], scene: ["河上有一座橋的影子。", "There is the shadow of a bridge on the river."], lines: [ln(D, "我＿＿，從不後悔。", "I __, and never regretted it.", { th: 0 }), ln(D, "我＿＿，然後放下了。", "I __, and then let it go.", { th: 1 }), ln(F, "我只記得＿＿。", "All I remember is __.", { th: 2 })] }],
      end: [["它想起了那個人，卻想不起那個人有沒有原諒它。", "It remembers that person, but not whether that person forgave it."], ["它把那件事放在橋的這一頭，繼續往前走。", "It leaves that deed on this side of the bridge and walks on."], ["它記得一座橋，卻不記得橋的那一頭是什麼。它做過什麼？它已經說不清了，只記得很重。", "It remembers a bridge, but not what was at its far end. What did it do? It can no longer say; it only remembers that it was heavy."]] },
    { t: ["我所懷抱的", "What I Hold"],
      open: [["它把找回來的一切都緊緊抱著。彼岸就在前面。", "It holds tight to everything it has found again. The far shore is just ahead."], ["它想起的不多，但已經夠了。彼岸就在前面。", "It has not remembered much, but it is enough. The far shore is just ahead."], ["它已經分不清哪些是自己的，哪些是別人的。彼岸就在前面。", "It can no longer tell which memories are its own and which are someone else’s. The far shore is just ahead."]],
      cells: [
        { f: [F], lines: [ln(F, "我只懷抱著＿＿。", "All I hold is __.")] },
        { f: [D, L], scene: ["霧的另一邊很亮。", "The other side of the fog is bright."], lines: [ln(D, "但我永遠不會忘記，我＿＿的那一天。", "But I will never forget the day I __.", { th: 0 }), ln(D, "我曾經＿＿，這樣就夠了。", "I once __, and that is enough.", { th: 1 }), ln(L, "連＿＿也漸漸淡了。", "Even __ is slowly fading.", { th: 2 })] }],
      end: [["它回頭看了一眼，然後往光裡走去。", "It looks back once, then walks into the light."], ["它把書闔上，往光裡走去。", "It closes the Book and walks into the light."], ["它讀著書上的字，像在讀別人的故事。它把書闔上，往光裡走去。", "It reads the words in the Book as if reading someone else’s story. It closes the Book and walks into the light."]] },
  ],
};

export const GATES = [
  { zh: "第一章 阿刻戎之門", en: "I · Gate of Acheron" },
  { zh: "第二章 三頭犬之門", en: "II · Gate of Cerberus" },
  { zh: "第三章 極樂之門", en: "III · Gate of Elysium" },
];

// A chapter's thread from its ordinary memories' threads: more Obsession or more Acceptance; a tie is Oblivion.
export function threadOf(threads) {
  const ob = threads.filter(t => t === 0).length, ac = threads.filter(t => t === 1).length;
  return ob > ac ? 0 : ac > ob ? 1 : 2;
}
// The sentence a cell's memory is read in: the line of its field that fits this chapter's (and the last chapter's) thread.
export function lineFor(cell, field, th, last) {
  const fits = cell.lines.filter(l => (l.th === undefined || th === null || l.th === th) && (l.last === undefined || last === null || l.last.includes(last)));
  return fits.find(l => l.f === field) || cell.lines.find(l => l.f === field) || fits[0] || cell.lines[0];
}
