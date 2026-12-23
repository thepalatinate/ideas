# Catur Perang

A small 3D battle game for two armies of old Nusantara, on new land every time. A spin-off of [War of the Golden Chersonese](../golden-chersonese/).

**Play:** https://thepalatinate.github.io/ideas/catur-perang/

- Random land (hills, forest, marsh, river, bridges, a village), the same for both sides
- Build an army with 40 points, within your faction's limits
- Six factions, three computer opponents, or two players on one screen
- The full rules are in the game under **Rules**

`js/engine.js` holds the rules, `js/bot.js` the computer player, `js/view.js` the 3D board, `js/ui.js` the interface. There is no build step. Run the tests with `npm test`.

© 2026 Sidi Muhammad Yusoff Azli Shah (The Palatine). All rights reserved. See [LICENSE](LICENSE). The bundled three.js library keeps its own MIT licence in `vendor/three.LICENSE`.
