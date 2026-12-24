// Six battles from history, on hand-drawn ground. The events are real; the armies, numbers and land are the game's own version.
// Map: . open  ^ hill  T forest  ~ marsh  = river  # bridge  K village. Armies: capitals are the far side (1), small letters the near side (0).
import { W, H, setBoard, SMALL } from './engine.js';
const G = { '.': 'padang', '^': 'bukit', T: 'hutan', '~': 'paya', '=': 'sungai', '#': 'jambatan', K: 'kampung' };
const U = { r: 'raja', h: 'hulubalang', p: 'perajurit', a: 'pemanah', b: 'berkuda', g: 'gajah', m: 'meriam', k: 'kerahan' };
export const SCENARIOS = [
  { id: 'melaka', year: 1511, title: 'Jambatan Melaka', sub: 'The bridge at Melaka', f: ['Feringgi', 'Johore'], names: ['Feringgi', 'Melaka'], first: 0,
    intro: 'One bridge joins the two halves of Melaka. On 25 July 1511 Afonso de Albuquerque’s men stormed it, but fell back by night. On 10 August they came again. Sultan Mahmud has war elephants waiting.',
    goal: ['Destroy the Sultan before round 14 ends. The river can be waded, but it’s deadly.', 'Hold out until round 14 ends, or destroy the Kapitan. Your elephants arrive in round 3.'],
    after: 'Melaka fell that August, and the Sultan left the city. Its royal line went on in Johore.',
    map: ['............', '..K......K..', '.....^^.....', '............', '.K........K.', '=====##=====', '............', '.T........T.', '............', '............', '............'],
    men: ['............', '.....R......', '...A.HH.A...', '..PPPPPPPP..', '............', '............', '............', '............', '...phhhhp...', '..ampmrmpa..', '....k..k....'],
    rules: { limit: 14, timeWin: 1, relief: [{ side: 1, round: 3, units: ['gajah', 'gajah'], row: 0 }] } },
  { id: 'johorlama', year: 1587, title: 'Kota Johor Lama', sub: 'The fort on the Johor River', f: ['Feringgi', 'Johore'], names: ['Feringgi', 'Johore'], first: 0,
    intro: 'Johore has struck at Melaka and turned trade away from it. In July 1587 Dom Paulo de Lima sails up the river to break the fort at Johor Lama. Sultan Ali Jalla’s men and guns are on its walls.',
    goal: ['Storm the fort and destroy the Sultan before round 14 ends. Cannon ignore cover.', 'Keep the Sultan alive until round 14 ends, or destroy the Kapitan. The ramparts count as hills.'],
    after: 'The fort was taken and burned in August. Johore moved its capital upriver to Batu Sawar and carried on.',
    map: ['............', '..^......^..', '..^..K...^==', '..^......^=.', '..^^^..^^^=.', '..........=.', '.T........=.', 'TT....K...#.', '.T........=.', '..........=.', '..........=.'],
    men: ['............', '....RA......', '...H..H.....', '...PP..PP...', '..M.PPP..M..', '............', '............', '............', '..k.phhp.k..', '..amphpma...', '.....rm.....'],
    rules: { limit: 14, timeWin: 1 } },
  { id: 'duyong', year: 1629, title: 'Sungai Duyong', sub: 'The trap on the Duyong River', f: ['Acheh', 'Feringgi'], names: ['Acheh', 'Feringgi and Johore'], first: 0,
    intro: 'Sultan Iskandar Muda has sent some 19,000 men to take Melaka. Now Nuno Álvares Botelho’s relief fleet has closed the mouth of the Duyong River, and Johore’s men have joined the defenders. Break out before the net shuts.',
    goal: ['Destroy the enemy commander before round 12 ends. Enemy troops land behind you in round 5.', 'Hold Acheh until round 12 ends, or destroy their commander. Your landing party arrives in round 5.'],
    after: 'The breakout failed and Acheh lost its fleet. Much of the real fighting was on the water. Acheh never came so close to taking Melaka again.',
    map: ['............', '....K.......', '..^^....^^..', '............', 'T....~~....T', '====.~~.====', '...=....=...', '...=.K..=...', '...#....#...', '...=....=...', '...=....=...'],
    men: ['....HR......', '...PH.PA....', '....PPPP....', '....H.......', '............', '............', '............', '............', '.b.ph.hp.b..', '....pppp....', '....argm....'],
    rules: { limit: 12, timeWin: 1, relief: [{ side: 1, round: 5, units: ['perajurit', 'perajurit', 'kerahan'], row: 10, wide: 1 }] } },
  { id: 'riau', year: 1718, title: 'Raja Kecil', sub: 'The claimant from Siak', f: ['Siak', 'Johore'], names: ['Siak', 'Johore'], first: 0,
    intro: 'Raja Kecil says he is the son of Johore’s murdered Sultan Mahmud. With Minangkabau fighters behind him, he sails for the capital at Riau. Many of Johore’s own people are ready to follow him.',
    goal: ['Destroy the Sultan before round 15 ends. Villagers join you: each village you stand in at the start of your turn sends a Kerahan, up to 5.', 'Hold out until round 15 ends, or destroy Raja Kecil. Keep him out of the villages.'],
    after: 'Raja Kecil took the capital in March 1718 and ruled Johore until 1722. Driven out, he became the first Sultan of Siak.',
    map: ['............', '.....K......', '..T.......T.', '............', '==#=====#===', '..K......K..', '.T..~~..T...', '======#=====', '...........T', '............', '............'],
    men: ['............', '.....RM.....', '...HAP.AH...', '...PPPPPP...', '............', '............', '............', '............', '..kpppppk...', '.kbhahahrb..', '............'],
    rules: { limit: 15, timeWin: 1, rise: { side: 0, most: 5 } } },
  { id: 'kualakedah', year: 1821, title: 'Musuh Bisik', sub: 'The whispered enemy at Kuala Kedah', f: ['Kedah', 'Ligor'], names: ['Kedah', 'Ligor'], first: 1,
    intro: 'On 12 November 1821 a great fleet from Ligor comes up the Kedah River. Its men say they only need rice. Then they attack. The fort is lost before most people know there is a war. The Sultan must get away.',
    goal: ['Get your Raja to the bottom edge of the board, where the road leads to Penang. Your army is surprised and misses round 1.', 'Destroy the Sultan before he reaches the far edge or round 12 ends. Kedah is surprised and misses round 1.'],
    after: 'Sultan Ahmad Tajuddin escaped to Penang. Kedah was held for about twenty years, and its people remembered those days as Musuh Bisik, the whispered enemy.',
    map: ['.....=......', '.....=......', '..^^.=.^^...', '..^K...K^...', '..^......^..', '....==......', '..T..=..~~..', '.....#......', '.K...=....T.', '.....=......', '.....=......'],
    men: ['..PGPR.PGP..', '...A....PA..', '............', '...ph.......', '...ppp......', '....rh......', '...pk..k....', '............', '............', '..P......P..', '............'],
    rules: { limit: 12, timeWin: 0, asleep: { side: 0, rounds: 1 }, exit: { side: 0, row: 10 } } },
  { id: 'kedah', year: 1838, title: 'Kebangkitan Kedah', sub: 'Kedah rises', f: ['Kedah', 'Ligor'], names: ['Kedah', 'Ligor'], first: 0,
    intro: 'Seventeen years on, Tunku Muhammad Saad gathers boats at Pulau Songsong. Men come from Rembau, Acheh, Patani and Perak. In August 1838 they land to take Kedah back.',
    goal: ['Destroy the enemy commander before round 16 ends. More men join you in rounds 3 and 5.', 'Hold Kedah until round 16 ends, or destroy Tunku Muhammad Saad. Strike before his allies arrive.'],
    after: 'They won back Kuala Kedah and marched as far as Songkhla, but were driven out early in 1839. The Sultan returned to his throne in 1842.',
    map: ['............', '......K.....', '...^^...^^..', '............', '.~~......~~.', '.~~..K...~~.', '............', '.T..===#==..', 'TT.........T', '............', '............'],
    men: ['............', '....GRM.....', '...PHA.HP...', '..KPPPPPPB..', '............', '............', '............', '............', '...pppppkk..', '...hprph....', '............'],
    rules: { limit: 16, timeWin: 1, relief: [{ side: 0, round: 3, units: ['pemanah', 'perajurit', 'hulubalang', 'berkuda'], row: 10 }, { side: 0, round: 5, units: ['pemanah', 'perajurit', 'hulubalang', 'berkuda'], row: 10 }] } },
];
// turn a drawing into what Game needs
export function stage(sc) {
  setBoard(SMALL); const g = [...sc.map.join('')].map(c => G[c]), units = [], camp = [[], []];
  [...sc.men.join('')].forEach((c, i) => { if (c === '.') return; const s = c === c.toUpperCase() ? 1 : 0; units.push([s, U[c.toLowerCase()], i]); camp[s].push(i); });
  const mid = [5, 6, 4, 7, 3, 8, 2, 9, 1, 10, 0, 11], relief = (sc.rules.relief || []).map(r => ({ side: r.side, round: r.round, units: r.units, at: (r.wide ? [...mid].reverse() : mid).map(x => r.row * W + x) }));
  return { map: { land: sc.id, seed: sc.year, g, vs: g.flatMap((t, i) => t === 'kampung' ? [i] : []), w: SMALL }, factions: sc.f, sc: { units, rules: { ...sc.rules, relief, camp, id: sc.id } } };
}
