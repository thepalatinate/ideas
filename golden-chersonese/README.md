# War of the Golden Chersonese — digital edition

A playable browser version of **War of the Golden Chersonese**, a strategy board game of power, trade and conquest in Nusantara (1511–1874), designed by Sidi Muhammad Yusoff Azli Shah. It follows **rules v2.4**.

- 2–4 players
- Pass-and-play on one device, computer opponents in any seat, or a mix
- A guided tutorial game, an always-visible turn-sequence tracker, a "Bonuses & reminders" panel, and a breakdown of every cost
- Plain HTML and JavaScript: no install, no build step

## Play

**Online:** once GitHub Pages is on (see below), open https://thepalatinate.github.io/ideas/golden-chersonese/.

**Locally:** the game uses JavaScript modules, so serve the folder instead of double-clicking `index.html`:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## How the interface helps you

| Feature | What it does |
|---|---|
| **Learn to play** | A 2-player game as Kedah against a computer Feringgi player, with step-by-step tips |
| **Turn tracker** (top bar) | Round, Zaman, and where you are: Event → Tadbir → Pass 1/2/3 → End of round |
| **Bonuses & reminders** | Active and lasting events; your faction powers, marked ready or used this round; unused discounts; Emporium bonuses; Entrepot status; market demand; storage and upkeep warnings |
| **Cost breakdowns** | Every option shows its base cost and each discount or surcharge, with the reason |
| **Tips box** | Each turn, suggests what you can afford: Naung targets (also outlined in green on the map), trade moves and cards |
| **Income breakdown** | Shows exactly what your next Tadbir will pay and cost |
| **Battle planner** | Choose your party, see both sides' dice and walls, and an estimated chance to win before you attack |
| **Round summaries** | The event, your Tadbir income and upkeep at the start; standings at the end; a Daulat breakdown by source when the game ends |

## Rules summary

Twelve rounds in three Zaman. Each round: **Event**, then **Tadbir** (automatic income, refresh, upkeep), then **three Mandat passes**. In each pass every player picks one of the 8 Mandats (Naung, Kerah, Taraf, Dagang, Gempur, Jelajah, Rencana, Barter), each once per round, and the start player shifts left every pass. Most **Daulat** after Round 12 wins. The in-game **Rules** button has the full summary.

## Simplifications in this edition

- Unique Laskar and Equipment abilities are mostly turned into stat bonuses (Attack, Defence, Morale). Unique Buildings give their Daulat, and a few give income or discounts.
- Upkeep is paid automatically. If you can't pay army upkeep, your cheapest Laskar are disbanded.
- Battles follow the hit-counting rules, including paid extension to Rounds 5 and 6, breaches and wall repair. The attacker can’t retreat in the middle of a battle.
- Barter swaps 2 goods for 1 of any kind.
- There is no save. Reloading the page ends the game.

## Project layout

```
index.html          page shell
css/style.css       styles
js/data.js          factions, Jajahan, adjacency, cards, nodes, events (v2.4)
js/engine.js        rules engine (no DOM)
js/bot.js           computer opponent
js/ui.js            interface, tutorial, reminders
tests/engine.test.mjs  plays 120 complete all-bot games and checks invariants
```

Run the tests with `node tests/engine.test.mjs` (Node 18+).

## Copyright

© 2026 Sidi Muhammad Yusoff Azli Shah (The Palatine). All rights reserved.

The rules, text, artwork, emblems and code in this folder may not be copied, modified, published or sold, in whole or in part, without the written permission of the author. See [LICENSE](LICENSE).
