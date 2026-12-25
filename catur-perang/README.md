# Catur Perang

A small 3D battle game for two armies of old Nusantara, on new land every time. A spin-off of [War of the Golden Chersonese](../golden-chersonese/).

**Play:** https://thepalatinate.github.io/ideas/catur-perang/

- Random land (hills, forest, marsh, river, bridges, villages). Every map was tested by computer armies, and kept only if both ends win about equally often
- Build an army with 45 points, within your faction's limits
- Grand battle: a board 30 squares wide, with 90 points each
- Six battles from history, 1511 to 1838, each with its own land, armies and goal. The armies and rules are simplified for the game
- Six factions, three computer opponents, two players on one screen, or a game room online
- Game rooms: up to 8 devices take sides, share an army, or watch. The host's device runs the battle, so its page must stay open
- The full rules are in the game under **Rules**

`js/engine.js` holds the rules, `js/bot.js` the computer player, `js/view.js` the 3D board, `js/ui.js` the interface, `js/room.js` the game room, `js/net.js` its connections, `js/music.js` the score, `js/scenarios.js` the battles from history, and `js/maps.js` the tested maps, found by `tools/find-maps.mjs` (add `grand` for the wide ones). There is no build step. Run the tests with `npm test`, and `node tools/stamp.mjs` before publishing so browsers fetch the new files.

© 2026 Sidi Muhammad Yusoff Azli Shah (The Palatine). All rights reserved. See [LICENSE](LICENSE). The bundled three.js and PeerJS libraries keep their own MIT licences in `vendor/`. Online play uses PeerJS's free public service to introduce the players; after that each guest talks directly to the host's device.
