# Catur Perang

A small 3D battle game for two armies of old Nusantara, on new land every time. A spin-off of [War of the Golden Chersonese](../golden-chersonese/).

**Play:** https://thepalatinate.github.io/ideas/catur-perang/

- Random land (hills, forest, marsh, river, bridges, villages). Every map was tested by computer armies, and kept only if both ends win about equally often
- Build an army with 45 points, within your faction's limits
- Six factions, three computer opponents, two players on one screen, or a friend online
- The full rules are in the game under **Rules**

`js/engine.js` holds the rules, `js/bot.js` the computer player, `js/view.js` the 3D board, `js/ui.js` the interface, `js/net.js` online play, `js/music.js` the score, and `js/maps.js` the tested maps, found by `tools/find-maps.mjs`. There is no build step. Run the tests with `npm test`.

© 2026 Sidi Muhammad Yusoff Azli Shah (The Palatine). All rights reserved. See [LICENSE](LICENSE). The bundled three.js and PeerJS libraries keep their own MIT licences in `vendor/`. Online play uses PeerJS's free public service to introduce the two players; after that they talk directly.
