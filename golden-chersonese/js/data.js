// War of the Golden Chersonese — game data (rules v2.4)

export const GOODS = ['Lada', 'Hutan', 'Timah', 'Emas', 'Kain'];
export const GOOD_NAME = { Lada: 'Lada', Hutan: 'Hasil Hutan', Timah: 'Timah', Emas: 'Emas', Kain: 'Kain' };
export const GOOD_COLOR = { Lada: '#3A2A1E', Hutan: '#3F6B35', Timah: '#8A8F96', Emas: '#C9A227', Kain: '#2D4A6B' };
export const GOOD_EN = { Lada: 'pepper', Hutan: 'forest produce', Timah: 'tin', Emas: 'gold', Kain: 'cloth' };

export const FACTIONS = {
  Acheh: {
    name: 'Acheh', home: 'ACHEH', homeName: 'Acheh', region: 'S', color: '#1F1F1F', fg: '#F4ECDB',
    goods: ['Lada', 'Emas'], income: 4, entry: 'Pasai',
    passive: 'Jaringan Pedagang: a Dagang paid partly with Kain or Emas costs 1 fewer good.',
    once1: 'Serangan Sultan: +1 Attack Die in a Territorial War (once per round).',
    once2: 'Pengaruh Barat: Naung costs 1 fewer Ringgit (once per round).',
  },
  Siak: {
    name: 'Siak', home: 'SIAK', homeName: 'Siak', region: 'S', color: '#6B1E4A', fg: '#F4ECDB',
    goods: ['Hutan', 'Timah'], income: 4, entry: 'Palembang',
    passive: 'Jaringan Hulu-Hilir: +1 Ringgit each Tadbir if you control 3+ Sumatra Jajahan.',
    once1: 'Hasil Sumatra: each Tadbir, one Sumatra Jajahan you control produces 1 extra of its good (automatic).',
    once2: 'Pertahanan Bersekutu: +1 Defence Die defending a Jajahan adjacent to another of yours.',
  },
  Kedah: {
    name: 'Kedah', home: 'KEDAH', homeName: 'Kedah', region: 'P', color: '#C9A227', fg: '#2B1D12',
    goods: ['Timah', 'Hutan'], income: 4, entry: 'Pulau Pinang',
    passive: 'Jelapang Padi: rice sold to the ports. (New perk to come; no extra Ringgit.)',
    once1: 'Pedagang Utara: your first Dagang each round costs 1 fewer good.',
    once2: 'Benteng Utara: +1 Defence Die defending a Jajahan adjacent to Kedah.',
  },
  Feringgi: {
    name: 'Feringgi', home: 'MELAKA', homeName: 'Melaka', region: 'P', color: '#B4520F', fg: '#FFF8EA',
    goods: ['Kain', 'Lada'], income: 4, entry: 'MELAKA',
    passive: 'Pelabuhan Melaka: Melaka becomes your active Entrepot once you control 1 Jajahan.',
    once1: 'Kuasa Meriam: in a battle you attack, reroll your lowest Attack Die once (once per round).',
    once2: 'Kontrak Dagang: after winning a Commercial War, gain 1 Ringgit.',
  },
  Johore: {
    name: 'Johore', home: 'KOTA TINGGI', homeName: 'Kota Tinggi', region: 'P', color: '#1F3A6B', fg: '#F4ECDB',
    goods: ['Lada', 'Hutan'], income: 4, entry: 'Temasek',
    passive: 'Bandar Persinggahan: if you control Temasek, your first Dagang each round costs 1 fewer good.',
    once1: 'Orang Laut: once per round, pay 1 good to move one of your Tier I Trade Presence to a free Tier I space in another node.',
    once2: 'Serangan Laut: +1 Attack Die attacking a Jajahan reached through Orang Laut (non-adjacent).',
  },
  Ligor: {
    name: 'Ligor', home: 'LIGOR', homeName: 'Ligor', region: 'P', color: '#6E520C', fg: '#F4ECDB',
    goods: ['Timah', 'Emas'], income: 4, entry: 'Pattani',
    passive: 'Ufti Utara: tribute from the north. (New perk to come; no extra Ringgit.)',
    once1: 'Bunga Mas: pay 1 good instead of 1 Ringgit of a Naung cost (once per round).',
    once2: 'Kempen Selatan: +1 Attack Die in a Territorial War (once per round).',
  },
};
export const FACTION_ORDER = ['Acheh', 'Siak', 'Kedah', 'Feringgi', 'Johore', 'Ligor'];
export const PENINSULA_FACTIONS = ['Kedah', 'Feringgi', 'Johore', 'Ligor'];

// Home space positions on the map (px on a 1450 x 1515 map)
export const HOMES = {
  LIGOR: { x: 618, y: 118, faction: 'Ligor' },
  KEDAH: { x: 690, y: 335, faction: 'Kedah' },
  MELAKA: { x: 900, y: 725, faction: 'Feringgi' },
  'KOTA TINGGI': { x: 1112, y: 772, faction: 'Johore' },
  SIAK: { x: 800, y: 880, faction: 'Siak' },
  ACHEH: { x: 95, y: 430, faction: 'Acheh' },
};

// Jajahan: region, good, tadbir (v2.4), naung, def, mor, max, x, y, ability text, endgame
export const JAJAHAN = {
  'Pasai':          { r: 'S', g: 'Lada',  t: 1, n: 2, d: 1, m: 3, max: 3, x: 330, y: 410, entry: true, ab: '+1 Ringgit at Tadbir if you control Pidie, Gayo or Aru.' },
  'Pidie':          { r: 'S', g: 'Lada',  t: 0, n: 2, d: 1, m: 2, max: 3, x: 205, y: 355, ab: '+1 walls when defended by Infantry.' },
  'Gayo':           { r: 'S', g: 'Hutan', t: 0, n: 3, d: 1, m: 2, max: 2, x: 255, y: 505, ab: 'The attacking party suffers −1 Morale.' },
  'Aru':            { r: 'S', g: 'Hutan', t: 1, n: 3, d: 2, m: 3, max: 2, x: 452, y: 578, ab: '+1 Defence Die against a non-adjacent attack.' },
  'Rokan':          { r: 'S', g: 'Hutan', t: 0, n: 3, d: 1, m: 2, max: 2, x: 700, y: 760, ab: 'Your first Equipment each round costs 1 fewer Ringgit.' },
  'Pasaman':        { r: 'S', g: 'Emas',  t: 0, n: 2, d: 1, m: 2, max: 2, x: 540, y: 765, ab: 'Your first Laskar each round costs 1 fewer Ringgit.' },
  'Pariaman':       { r: 'S', g: 'Emas',  t: 1, n: 7, d: 1, m: 3, max: 2, x: 575, y: 1015, ab: 'When a Lombong is built here, gain 2 Ringgit.' },
  'Dharmasraya':    { r: 'S', g: 'Emas',  t: 0, n: 4, d: 1, m: 3, max: 3, x: 790, y: 1055, ab: '+2 Daulat at game end.', end: 2 },
  'Kampar':         { r: 'S', g: 'Hutan', t: 0, n: 2, d: 1, m: 2, max: 2, x: 660, y: 905, ab: '+1 Ringgit at Tadbir if you control an adjacent Jajahan.' },
  'Indragiri':      { r: 'S', g: 'Lada',  t: 0, n: 2, d: 1, m: 2, max: 2, x: 955, y: 980, ab: '+1 Daulat at game end.', end: 1 },
  'Jambi':          { r: 'S', g: 'Lada',  t: 1, n: 4, d: 2, m: 4, max: 3, x: 1046, y: 1080, ab: 'The attacking party suffers −1 Morale.' },
  'Palembang':      { r: 'S', g: 'Kain',  t: 2, n: 7, d: 2, m: 4, max: 4, x: 1182, y: 1214, entry: true, ab: '+1 Ringgit at Tadbir; +2 Daulat at game end.', end: 2 },
  'Bengkulu':       { r: 'S', g: 'Lada',  t: 0, n: 2, d: 1, m: 3, max: 2, x: 906, y: 1290, ab: 'The attacking party suffers −1 Morale.' },
  'Lampung':        { r: 'S', g: 'Lada',  t: 0, n: 2, d: 2, m: 2, max: 2, x: 1258, y: 1405, ab: '+1 Ringgit at Tadbir.' },
  'Bangka-Belitung':{ r: 'S', g: 'Timah', t: 0, n: 4, d: 2, m: 3, max: 2, x: 1362, y: 1140, ab: '+2 Ringgit at Tadbir with a Lombong.' },
  'Thrang-Setul':   { r: 'P', g: 'Timah', t: 0, n: 3, d: 1, m: 4, max: 3, x: 582, y: 251, ab: 'The attacking party suffers −1 Morale.' },
  'Singgora':       { r: 'P', g: 'Kain',  t: 0, n: 2, d: 1, m: 3, max: 2, x: 702, y: 232, ab: '+1 Ringgit at Tadbir if you control Pattani or Thrang-Setul.' },
  'Pattani':        { r: 'P', g: 'Lada',  t: 0, n: 2, d: 1, m: 3, max: 2, x: 800, y: 292, entry: true, ab: '+1 walls when defending.' },
  'Pulau Pinang':   { r: 'P', g: 'Lada',  t: 0, n: 2, d: 1, m: 3, max: 3, x: 606, y: 432, entry: true, ab: '+1 Ringgit at Tadbir if you control Temasek.' },
  'Perak':          { r: 'P', g: 'Timah', t: 1, n: 4, d: 1, m: 3, max: 3, x: 762, y: 482, ab: '+2 Ringgit at Tadbir with a Lombong.' },
  'Dinding':        { r: 'P', g: 'Hutan', t: 0, n: 2, d: 1, m: 2, max: 2, x: 706, y: 548, ab: 'Pangkor (event 30): its controller gains 1 Daulat.' },
  'Pantai Timur':   { r: 'P', g: 'Kain',  t: 0, n: 2, d: 1, m: 3, max: 2, x: 948, y: 414, ab: '+1 Ringgit at Tadbir if you control Pattani or Singgora.' },
  'Ulu Pahang':     { r: 'P', g: 'Emas',  t: 0, n: 2, d: 1, m: 2, max: 2, x: 884, y: 520, ab: '+1 Ringgit at Tadbir with a Lombong.' },
  'Selangor':       { r: 'P', g: 'Timah', t: 1, n: 3, d: 1, m: 3, max: 3, x: 800, y: 612, ab: 'Your first Laskar each round costs 1 fewer Ringgit.' },
  'Pahang':         { r: 'P', g: 'Timah', t: 0, n: 2, d: 1, m: 3, max: 3, x: 990, y: 590, ab: 'Your first Laskar each round costs 1 fewer Ringgit.' },
  'Sungai Ujong':   { r: 'P', g: 'Timah', t: 1, n: 4, d: 1, m: 3, max: 3, x: 850, y: 665, ab: '+2 Ringgit at Tadbir with a Lombong.' },
  'Muar':           { r: 'P', g: 'Hutan', t: 1, n: 4, d: 2, m: 4, max: 3, x: 1010, y: 700, ab: '+1 Ringgit at Tadbir if you control an adjacent Jajahan.' },
  'Temasek':        { r: 'P', g: 'Kain',  t: 1, n: 6, d: 2, m: 4, max: 4, x: 1110, y: 848, entry: true, ab: '+2 Ringgit at Tadbir if you control Pulau Pinang or Riau Islands.' },
  'Riau Islands':   { r: 'P', g: 'Hutan', t: 0, n: 3, d: 1, m: 3, max: 3, x: 1250, y: 890, ab: 'Can only be attacked with Orang Laut or Kapal Perang.' },
};

export const LAND = [
  ['ACHEH','Pidie'],['ACHEH','Gayo'],['ACHEH','Pasai'],['Pidie','Pasai'],['Pidie','Gayo'],['Pasai','Gayo'],['Pasai','Aru'],
  ['Gayo','Aru'],['Gayo','Pasaman'],['Aru','Pasaman'],['Aru','Rokan'],['Rokan','Pasaman'],['Rokan','SIAK'],['SIAK','Kampar'],
  ['SIAK','Indragiri'],['Pasaman','Kampar'],['Pasaman','Pariaman'],['Kampar','Pariaman'],['Kampar','Dharmasraya'],['Kampar','Indragiri'],
  ['Pariaman','Dharmasraya'],['Pariaman','Jambi'],['Pariaman','Bengkulu'],['Dharmasraya','Jambi'],['Indragiri','Jambi'],['Jambi','Bengkulu'],
  ['Jambi','Palembang'],['Bengkulu','Palembang'],['Bengkulu','Lampung'],['Palembang','Lampung'],
  ['LIGOR','Thrang-Setul'],['LIGOR','Singgora'],['LIGOR','Pattani'],['Thrang-Setul','Singgora'],['Thrang-Setul','KEDAH'],
  ['Singgora','KEDAH'],['Singgora','Pattani'],['KEDAH','Pattani'],['KEDAH','Perak'],['Pattani','Perak'],['Pattani','Pantai Timur'],
  ['Perak','Pantai Timur'],['Perak','Ulu Pahang'],['Perak','Selangor'],['Perak','Dinding'],['Dinding','Selangor'],
  ['Pantai Timur','Ulu Pahang'],['Pantai Timur','Pahang'],['Ulu Pahang','Pahang'],['Ulu Pahang','Selangor'],['Selangor','Pahang'],
  ['Selangor','Sungai Ujong'],['Sungai Ujong','Pahang'],['Sungai Ujong','MELAKA'],['MELAKA','Muar'],['MELAKA','Pahang'],
  ['Muar','Pahang'],['Muar','KOTA TINGGI'],['Pahang','KOTA TINGGI'],['KOTA TINGGI','Temasek'],
];
export const SEA = [
  ['KEDAH','Pulau Pinang'],['Perak','Pulau Pinang'],['Thrang-Setul','Pulau Pinang'],['Pidie','Pulau Pinang'],
  ['Sungai Ujong','Rokan'],['Indragiri','Riau Islands'],['Indragiri','Temasek'],['Palembang','Bangka-Belitung'],
  ['Bangka-Belitung','Temasek'],['Bangka-Belitung','Riau Islands'],['Riau Islands','Temasek'],['Riau Islands','Muar'],
  ['Riau Islands','KOTA TINGGI'],
];
export const SEA_CURVE = { 'Thrang-Setul|Pulau Pinang': -30, 'Pidie|Pulau Pinang': -90, 'Bangka-Belitung|Temasek': 30, 'Riau Islands|Muar': -40 };

export const ADJ = (() => {
  const a = {};
  const add = (x, y, sea) => { (a[x] = a[x] || {})[y] = sea ? 'sea' : 'land'; };
  for (const [x, y] of LAND) { add(x, y, false); add(y, x, false); }
  for (const [x, y] of SEA) { add(x, y, true); add(y, x, true); }
  return a;
})();

// Basic Laskar: type, cost, morale, A, D, qty, naval
export const BASIC_LASKAR = {
  'Kerahan':      { type: 'Infantry', cost: 1, mor: 3, A: 1, D: 1, qty: 6, text: 'Basic levy.' },
  'Perajurit':    { type: 'Infantry', cost: 2, mor: 4, A: 2, D: 1, qty: 5, text: 'Core infantry.' },
  'Hulubalang':   { type: 'Infantry', cost: 3, mor: 4, A: 2, D: 2, qty: 2, text: 'Seasoned champion.' },
  'Orang Laut':   { type: 'Infantry', cost: 3, mor: 3, A: 2, D: 1, qty: 5, naval: true, text: 'Lets you reach non-adjacent Jajahan.' },
  'Kuda Perang':  { type: 'Cavalry',  cost: 2, mor: 3, A: 2, D: 1, qty: 3, text: 'Light horse.' },
  'Gajah Perang': { type: 'Cavalry',  cost: 3, mor: 4, A: 2, D: 1, qty: 3, text: 'War elephant.' },
  'Kapal Perang': { type: 'Artillery',cost: 4, mor: 4, A: 2, D: 2, qty: 2, naval: true, text: 'Warship. Lets you reach non-adjacent Jajahan.' },
  'Lela':         { type: 'Artillery',cost: 3, mor: 3, A: 1, D: 2, qty: 3, text: 'Swivel gun, strong in defence.' },
  'Rentaka':      { type: 'Artillery',cost: 3, mor: 3, A: 2, D: 1, qty: 3, text: 'Offensive light cannon.' },
};
export const UNIQUE_LASKAR = {
  Acheh:  [['Laskar Rencong','Infantry',4,4,2,1,false,'+1 Attack Die against a Jajahan adjacent to one you control.'],['Lancang','Artillery',4,4,2,1,true,'+1 Defence Die against a non-adjacent attack. Reaches non-adjacent Jajahan.'],['Bedil Tombak','Artillery',4,4,1,1,false,'Once per battle, roll 1 die: on 5+, −1 Morale to an enemy Infantry.']],
  Siak:   [['Minangkabau Musketeers','Infantry',4,4,2,1,false,'Once per battle, ignore 1 Morale loss.'],['Bedil Panjang','Artillery',4,4,1,1,false,'Once per battle, roll 1 die: on 5+, −1 Morale to an enemy Cavalry.'],['Kuda Tombak','Cavalry',4,4,2,1,false,'+1 Attack Die against a Jajahan adjacent to one you control.']],
  Kedah:  [['Penembak Bedil','Infantry',4,4,1,2,false,'Once per battle, roll 1 die: on 5+, −1 Morale to an attacking Laskar.'],['Langkasuka Cavalry','Cavalry',4,4,2,1,false,'Retreats at no cost.'],['Laskar Istana Diraja','Infantry',4,4,1,2,false,'When defeated, +1 walls.']],
  Feringgi:    [['Company Musketeers','Infantry',4,4,2,1,false,'Once per battle, reroll 1 Attack or Defence Die.'],['Oost-Indievaarder','Artillery',5,4,2,1,true,'+1 Attack Die in Round 1 attacking a non-adjacent Jajahan. Reaches non-adjacent Jajahan.'],['Demi-Kolverijn','Artillery',4,4,1,1,false,'Once per battle, roll 1 die: on 5+, −1 Morale to an enemy Infantry.']],
  Johore: [['Pawiro Bugis','Infantry',4,4,2,1,false,'+1 Attack Die against a Jajahan reached through Orang Laut or Kapal Perang.'],['Armada Orang Laut','Infantry',4,4,2,1,true,'Retreats at no cost; reaches non-adjacent Jajahan.'],['Serampang','Artillery',4,4,2,1,false,'Once per battle, roll 1 die: on 5+, −1 Morale to an enemy Infantry.']],
  Ligor:  [['Gajah Perang Ligor','Cavalry',4,4,2,1,false,'The opponent rolls 1 fewer Attack Die in Round 1 (minimum 1).'],['Phrai','Infantry',4,4,2,1,false,'Once per battle, reroll 1 Attack or Defence Die.'],['Thon Ligor','Infantry',4,4,2,1,false,'Attacking a non-adjacent Jajahan: once per battle, roll 1 die; on 5+, −1 enemy Morale.']],
};
// Equipment: cost, dA, dD, dM, qty
export const BASIC_EQUIP = {
  'Zirah Besi':       { cost: 2, dA: 0, dD: 0, dM: 1, qty: 3, text: '+1 Morale.' },
  'Zirah Wafak':      { cost: 3, dA: 0, dD: 1, dM: 0, qty: 3, text: '+1 Defence Die.' },
  'Keris Logam':      { cost: 3, dA: 1, dD: 0, dM: 0, qty: 3, text: '+1 Attack Die.' },
  'Panah':            { cost: 3, dA: 1, dD: 0, dM: 0, qty: 3, text: '+1 Attack Die.' },
  'Panji Negeri':     { cost: 3, dA: 1, dD: 0, dM: 0, qty: 3, text: '+1 Attack Die.' },
  'Nobat Perang':     { cost: 4, dA: 0, dD: 0, dM: 1, qty: 2, text: '+1 Morale.' },
  'Amuk':             { cost: 4, dA: 2, dD: 0, dM: 0, qty: 1, text: '+2 Attack Dice.' },
  'Orang Laksamana':  { cost: 3, dA: 1, dD: 0, dM: 0, qty: 1, text: '+1 Attack Die.' },
  'Orang Temenggung': { cost: 3, dA: 0, dD: 1, dM: 0, qty: 1, text: '+1 Defence Die.' },
};
export const UNIQUE_EQUIP = {
  Acheh:  [['Rencong Raja',1,0,0],['Hikayat Iskandar Zulkarnain',0,0,1],['Ottoman-Gujerat Metallurgy',0,0,1]],
  Siak:   [['Sumpah Orang Laut',1,0,0],['Minangkabau Muskets',1,0,0],['The Lost Crown',0,1,0]],
  Kedah:  [['Nobat Diraja',0,0,1],['Merong Mahawangsa',1,0,0],['Keluli Kedah',1,0,0]],
  Feringgi:    [['Line Discipline',0,1,0],['Company Muskets',1,0,0],['Naval Bombardment',1,0,0]],
  Johore: [['Badik',1,0,0],['Malaccan Regalia',0,0,1],['The Vikings of Nusantara',1,0,0]],
  Ligor:  [['Si Phra Rai Armor',0,1,0],['Burapha River Charts',0,0,1],['Mandala War Drums',0,0,1]],
};
export const BASIC_BUILD = {
  'Kota':           { cost: 3, qty: 3, text: '+1 Ringgit at Tadbir from this Jajahan.' },
  'Kubu':           { cost: 3, qty: 3, text: '+1 walls for this Jajahan.' },
  'Parit':          { cost: 3, qty: 3, text: '+1 walls for this Jajahan.' },
  'Pelabohan':      { cost: 3, qty: 3, text: '+1 Ringgit at Tadbir if you have a Trade Presence.' },
  'Jelapang':       { cost: 3, qty: 3, text: 'Each Tadbir, converts 1 of this Jajahan\u2019s good into 2 Ringgit.' },
  'Lombong':        { cost: 3, qty: 3, text: '+2 Ringgit at Tadbir. Timah or Emas Jajahan only.' },
  'Masjid':         { cost: 3, qty: 2, text: 'Rencana draws 1 more card.' },
  'Ketumbukan':     { cost: 4, qty: 1, text: 'Your first Laskar each round costs 1 fewer Ringgit.' },
  'Gudang Senjata': { cost: 4, qty: 1, text: '+1 Daulat when built; first Equipment each round −1 Ringgit; storage +2.' },
};
export const UNIQUE_BUILD = {
  Acheh: [['Inong Balee','+1 Defence Die defending (passive).'],['Koetaradja','Rencana draws 1 more card.']],
  Siak: [['Buantan','Royal seat on the Siak River.'],['Benteng Siak','+1 Defence Die defending.']],
  Kedah: [['Kota Kuala Muda','+1 Defence Die defending.'],['Balai Nobat','Your first Naung each round costs 1 fewer Ringgit.']],
  Feringgi: [['Stadhuys','+1 Ringgit each Tadbir.'],['Middelburg','+1 Defence Die defending.']],
  Johore: [['Kota Seluyut','Your first Laskar each round costs 1 fewer Ringgit.'],['Batu Sawar','Your first Naung each round costs 1 fewer Ringgit.']],
  Ligor: [['Phra Puttha Sihing','+1 Defence Die defending.'],['Wat Phra Mahathat','+1 Ringgit each Tadbir.']],
};

export const TARAF = {
  Ladang: { ring: 2, goods: 1, text: 'This Jajahan now produces 1 of its good each Tadbir.' },
  Pagar:  { ring: 2, goods: 0, text: '+1 Defence Die when this Jajahan defends.' },
  'Istana Hinggap': { ring: 4, goods: 0, text: 'Dahagi payment −1 Ringgit; +1 Defence Die while Dahagi.' },
};

// Trade nodes: open round, buys (cycled for tier cost), gives, Tier III Daulat, Emporium ability
export const NODES = {
  'Pasai':     { open: 1, buys: ['Lada'], give: 'Kain', d3: 2, ab: 'Gain 1 Ringgit for each Lada you spend on Dagang.' },
  'Gujarat':   { open: 1, buys: ['Lada', 'Timah'], give: 'Kain', d3: 2, ab: 'When paying goods for Dagang, 1 Kain may replace any 1 good.' },
  'Bengal':    { open: 1, buys: ['Timah', 'Hutan'], give: 'Kain', d3: 2, ab: 'Your first Building each round costs 1 fewer Ringgit.' },
  'Goa':       { open: 1, buys: ['Lada', 'Emas'], give: 'Kain', d3: 2, ab: 'Your first Equipment each round is free.' },
  'Maluku':    { open: 1, buys: ['Kain', 'Hutan'], give: null, d3: 2, ab: '+1 Daulat at the end of each Zaman.' },
  'Makassar':  { open: 1, buys: ['Hutan', 'Emas'], give: 'Kain', d3: 2, ab: 'Orang Laut and Kapal Perang cost 1 fewer Ringgit.' },
  'China':     { open: 5, buys: ['Timah', 'Hutan', 'Lada'], give: 'Kain', d3: 3, ab: '+2 Ringgit each Tadbir.' },
  'Hadramaut': { open: 5, buys: ['Lada', 'Emas'], give: 'Kain', d3: 3, ab: 'Your first Naung each round costs 1 fewer Ringgit.' },
  'Europe':    { open: 9, buys: ['Timah', 'Lada'], give: 'Kain', d3: 3, ab: 'Kapal Perang and Artillery cost 1 fewer Ringgit.' },
};
export const nodeCost = (node, tier) => { const b = NODES[node].buys; const c = []; for (let i = 0; i < tier; i++) c.push(b[i % b.length]); return c; };

export const EVENTS = {
  1: { z: 1, ms: 'Kejatuhan Melaka', en: 'The Fall of Melaka', yr: '1511', lasts: 'Round', text: 'Every player gains 2 Ringgit. This round, Tier I Trade Presence cost no goods.', bg: 'The Portuguese take Melaka; its traders scatter across the straits.' },
  2: { z: 1, ms: 'Kebangkitan Johor', en: 'The Rise of Johor', yr: '1528', lasts: 'Zaman', text: 'Naung of Peninsula Jajahan costs 1 fewer Ringgit.', bg: 'Melaka\u2019s heir founds a new sultanate on the Johor River.' },
  3: { z: 1, ms: 'Serangan Aceh ke Johor', en: 'The Acehnese Assault on Johor', yr: '1564', lasts: 'Round', star: true, text: 'Acheh\u2019s wars cost nothing and gain +2 Attack Dice; Johore\u2019s Jajahan defend with +1 Defence Die. Otherwise: everyone\u2019s first Territorial War gains +1 Attack Die.', bg: 'Aceh sacks Johor Lama and carries off its sultan.' },
  4: { z: 1, ms: 'Pengepungan Melaka', en: 'The Siege of Melaka', yr: '1568', lasts: 'Round', text: 'Wars cost 2 Ringgit. Every defender gains +1 Defence Die.', bg: 'Aceh\u2019s siege of Portuguese Melaka fails.' },
  5: { z: 1, ms: 'Kejatuhan Johor Lama', en: 'The Fall of Old Johor', yr: '1587', lasts: 'Round', text: 'The player with the most Peninsula Jajahan discards 1 Laskar or loses 1 Daulat. Naung of Peninsula Jajahan costs 1 fewer Ringgit.', bg: 'The Portuguese destroy Johor\u2019s capital.' },
  6: { z: 1, ms: 'Perjanjian Johor-VOC', en: 'The Johor-VOC Accord', yr: '1606', lasts: 'Round', text: 'Each player gains 1 Ringgit for each trade node they share with another player (max 3).', bg: 'Johor and the Dutch ally against the Portuguese.' },
  7: { z: 1, ms: 'Kempen Iskandar Muda', en: 'The Campaigns of Iskandar Muda', yr: '1613\u20131620', lasts: 'Round', text: 'Everyone\u2019s first Territorial War costs nothing and gains +1 Attack Die. A Jajahan won this round doesn\u2019t become Dahagi.', bg: 'Aceh\u2019s greatest sultan conquers Johor, Pahang, Kedah and Perak.' },
  8: { z: 1, ms: 'Cartaz Portugis', en: 'The Portuguese Cartaz', yr: '16th\u201317th c.', lasts: 'Zaman', text: 'Each Dagang costs 1 extra Ringgit unless you have an active Entrepot. Your first Barter exchange each round costs no Ringgit.', bg: 'Ships must buy Portuguese passes to sail the straits.' },
  9: { z: 1, ms: 'Peralihan Jaringan Perdagangan', en: 'The Shifting Trade Network', yr: '16th\u201317th c.', lasts: 'Round', text: 'Discard the Alam and deal 5 new cards. Jelajah may take up to 3 cards.', bg: 'Trade leaves Melaka for Aceh, Johor, Banten and Makassar.' },
  10: { z: 1, ms: 'Penaklukan Melaka oleh VOC', en: 'The VOC Conquest of Melaka', yr: '1641', lasts: 'Round', star: true, text: 'The Feringgi gain 2 Daulat; their Commercial Wars cost nothing and gain +1 Attack Die. Otherwise: everyone\u2019s first Commercial War costs nothing.', bg: 'The Dutch, with Johor, take Melaka.' },
  11: { z: 2, ms: 'Krisis Takhta Johor', en: 'The Johor Succession Crisis', yr: '1699', lasts: 'Round', text: 'Naung costs 1 more Ringgit. The player with the most Jajahan places 1 Dahagi token on one of them.', bg: 'Sultan Mahmud is killed at Kota Tinggi, ending Melaka\u2019s royal line.' },
  12: { z: 2, ms: 'Kebangkitan Raja Kecil', en: 'The Rising of Raja Kecil', yr: '1718', lasts: 'Round', star: true, text: 'Siak gains 2 Daulat and may attack Johore\u2019s Jajahan as if adjacent; Johore\u2019s Jajahan defend with +1 Defence Die. Otherwise: each player gains 1 good per Sumatra Jajahan they control (max 2).', bg: 'A Minangkabau claimant seizes Johor, then founds Siak.' },
  13: { z: 2, ms: 'Kebangkitan Pengaruh Bugis', en: 'The Rise of Bugis Influence', yr: '1722', lasts: 'Zaman', text: 'Orang Laut and Kapal Perang cost 1 fewer Ringgit. The controller of Riau Islands gains 2 Daulat now.', bg: 'Bugis princes drive out Raja Kecil and rule Johor-Riau as Yang Dipertuan Muda.' },
  14: { z: 2, ms: 'Perkembangan Kuasa Siak', en: 'The Expansion of Siak\u2019s Power', yr: '18th c.', lasts: 'Round', text: 'The player with the most Sumatra Jajahan gains 2 Daulat (ties: 1 each).', bg: 'Siak grows into a river power across central Sumatra.' },
  15: { z: 2, ms: 'Pembukaan Pulau Pinang', en: 'The Opening of Penang', yr: '1786', lasts: 'Game', text: 'Pulau Pinang produces 1 extra Ringgit.', bg: 'Francis Light occupies Penang.' },
  16: { z: 2, ms: 'Perjanjian Kedah-British', en: 'The Kedah-British Agreement', yr: '1791', lasts: 'Game', star: true, text: 'Kedah gains 1 Ringgit each Tadbir but can\u2019t declare war on the controller of Pulau Pinang. Otherwise: the controller of Pulau Pinang gains 1 Ringgit each Tadbir.', bg: 'Kedah accepts an annual payment for Penang.' },
  17: { z: 2, ms: 'Pelabuhan Bebas Penang', en: 'The Free Port of Penang', yr: '18th\u201319th c.', lasts: 'Round', text: 'Every player with a Trade Presence gains 2 Ringgit. Barter exchanges cost 1 fewer Ringgit.', bg: 'Penang trades without duties.' },
  18: { z: 2, ms: 'Pembukaan Singapura', en: 'The Opening of Singapore', yr: '1819', lasts: 'Game', text: 'Temasek produces 1 extra Ringgit, and its Naung cost rises by 2. Its controller gains 1 Daulat now.', bg: 'Raffles founds a British port at Singapore.' },
  19: { z: 2, ms: 'Perjanjian British-Belanda', en: 'The British-Dutch Treaty', yr: '1824', lasts: 'Zaman', text: 'No Naung or Territorial War from one region into the other (Sumatra and the Peninsula).', bg: 'London and The Hague divide the straits.' },
  20: { z: 2, ms: 'Negeri-negeri Selat', en: 'The Straits Settlements', yr: '1826', lasts: 'Game', text: 'Pulau Pinang and Temasek each produce 1 extra Ringgit. Every player with an active Entrepot gains 2 Ringgit now.', bg: 'Penang, Melaka and Singapore are joined under one government.' },
  21: { z: 3, ms: 'Negeri-negeri Selat di bawah Benggala', en: 'The Straits under Bengal', yr: '1830', lasts: 'Round', text: 'Each player who controls Pulau Pinang or Temasek may make one Dagang upgrade without paying goods.', bg: 'To cut costs, the Straits Settlements become a residency of the Bengal Presidency, run from Calcutta.' },
  22: { z: 3, ms: 'Perpindahan Pusat Pemerintahan ke Singapura', en: 'The Move to Singapore', yr: '1832', lasts: 'Round', text: 'The controller of Temasek gains 1 Daulat. Every player with an active Entrepot gains 1 Ringgit.', bg: 'Singapore becomes the capital of the Straits.' },
  23: { z: 3, ms: 'Perang Naning', en: 'The Naning War', yr: '1831\u20131832', lasts: 'Round', text: 'Every defender gains +1 Defence Die.', bg: 'Naning\u2019s chief, Dol Said, resists British tax claims.' },
  24: { z: 3, ms: 'Ledakan Perlombongan Timah', en: 'The Tin-Mining Boom', yr: '1848\u20131850s', lasts: 'Game', text: 'A Lombong on a Timah Jajahan produces 1 extra Ringgit. This round, your first Lombong or Ladang costs 1 fewer Ringgit.', bg: 'Long Jaafar opens Larut\u2019s tin in 1848; Chinese miners soon open the Klang valley.' },
  25: { z: 3, ms: 'Perang Larut Pertama', en: 'The First Larut War', yr: '1861\u20131862', lasts: 'Round', text: 'If Perak is controlled, it gains 1 Dahagi token; if unowned, its Naung costs 2 fewer Ringgit. Attackers of Timah Jajahan gain +1 Attack Die but pay 1 Ringgit after the battle.', bg: 'Rival mining societies fight over Larut.' },
  26: { z: 3, ms: 'Campur Tangan British', en: 'British Intervention', yr: '1873', lasts: 'Game', text: 'Naung of Peninsula Jajahan costs 1 more Ringgit. The player with the most Peninsula Jajahan loses 1 Daulat now.', bg: 'London orders its governors into the Malay states.' },
  27: { z: 3, ms: 'Perang Saudara Selangor', en: 'The Selangor Civil War', yr: '1867\u20131874', lasts: 'Round', text: 'If Selangor is controlled, it gains 1 Dahagi token; if unowned, its Naung costs 1 fewer Ringgit. Attackers of Selangor gain +1 Attack Die.', bg: 'The Klang War splits Selangor\u2019s chiefs.' },
  28: { z: 3, ms: 'Perang Larut & Pasaran Senjata', en: 'The Larut War & Arms Market', yr: '1860s\u20131870s', lasts: 'Round', text: 'All Equipment costs 1 fewer Ringgit. Every attacker gains +1 Attack Die.', bg: 'Guns flood the tin states.' },
  29: { z: 3, ms: 'Krisis Pewarisan Perak', en: 'The Perak Succession Crisis', yr: '1871\u20131874', lasts: 'Round', text: 'Perak\u2019s controller pays 2 Ringgit and gains 1 Daulat if able; otherwise Perak gains 1 Dahagi token. If Perak is unowned, its Naung costs 2 fewer Ringgit.', bg: 'When Sultan Ali dies, Raja Abdullah and Raja Ismail both claim the throne.' },
  30: { z: 3, ms: 'Pangkor', en: 'The Pangkor Accord', yr: '1874', lasts: 'Round', text: 'Each player chooses: Accept a Resident (gain 1 Daulat per Peninsula Jajahan, max 3, but no wars this round) or Refuse (your Jajahan defend with +1 Defence Die). Always Round 12.', bg: 'Perak accepts a British Resident and cedes the Dindings.' },
};

export const MANDATS = {
  Rencana: 'Draw 3 cards, then put 2 cards from your hand into the Alam.',
  Jelajah: 'Take up to 2 cards from the Alam, pay and play them at once.',
  Kerah: 'Field 1 Laskar or build 1 Building from your hand.',
  Taraf: 'Attach 1 Equipment or build a Taraf Improvement (Ladang, Pagar, Istana Hinggap).',
  Barter: 'At an active Entrepot: pay 2 Ringgit for 1 good (up to 3 times).',
  Dagang: 'Establish or upgrade 1 Trade Presence.',
  Naung: 'Vassalize 1 unowned Jajahan you can reach.',
  Gempur: 'War on another player (Territorial or Commercial), or pacify a Dahagi Jajahan.',
};
export const MANDAT_ORDER = ['Naung', 'Kerah', 'Taraf', 'Dagang', 'Gempur', 'Jelajah', 'Rencana', 'Barter'];

// Goods a node can give from Tier II: Kain or any good it doesn't buy (player's choice).
export const nodeGives = node => GOODS.filter(g => !NODES[node].buys.includes(g));
