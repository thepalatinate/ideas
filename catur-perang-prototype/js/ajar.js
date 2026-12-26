// The learning game: one short battle, played by hand, that teaches the rulebook step by step. The dice are fixed so that every lesson happens.
import { at } from './engine.js';
export const LAY = [[1, 0], [2, 0]], FAC = ['Johore', 'Siak'];
export const units = () => [[0, 'raja', at(5, 9)], [0, 'perajurit', at(4, 8)], [0, 'perajurit', at(3, 8)], [0, 'perajurit', at(2, 7), 1], [0, 'hulubalang', at(7, 8)], [0, 'pemanah', at(6, 8)], [0, 'berkuda', at(9, 8)],
  [1, 'raja', at(5, 2)], [1, 'perajurit', at(4, 5)], [1, 'hulubalang', at(7, 4)], [1, 'pemanah', at(9, 4)], [1, 'perajurit', at(8, 1)]];
const near = [at(1, 9), at(9, 9), at(1, 3), at(9, 3)];
// a: 'next' waits for the button; move [from, to]; hit [from, target, my dice, their dice]; ride [from, to]; arms; end; foe: a move or an attack by the other side; card: open that card
export const STEPS = [
  { h: 'Medan perang', t: 'Dua petak tanah dicantumkan menjadi medan selebar 20 petak. Askar anda, <b>Johore</b>, berada di sebelah bawah pelajaran ini. Lawan anda ialah <b>Siak</b>.<br>Anda menang apabila <b>Raja musuh tumbang</b>, atau hanya Raja musuh yang tinggal.', view: 'all' },
  { h: 'Kad dan penanda', t: 'Setiap jenis unit ada satu kad. Kad menunjukkan berapa petak ia bergerak, berapa dadu ia lontarkan, dan Semangatnya. Nombor pada askar sama dengan nombor baris pada kad. Penanda merah menunjukkan Semangat yang tinggal.', a: 'card', card: ['Johore', 'perajurit'] },
  { h: 'Bergerak', t: 'Setiap pusingan ada 3 fasa: <b>Rehat, Gerak, Serang</b>. Semua unit bergerak dahulu, kemudian barulah menyerang. Perajurit bergerak 2 petak: ke hadapan, belakang, kiri atau kanan, tetapi tidak menyerong.<br>Ketik <b>Perajurit 1</b>, kemudian petak yang bertanda.', a: 'move', m: [at(4, 8), at(4, 6)] },
  { h: 'Barisan', t: 'Gerakkan <b>Perajurit 2</b> ke sebelahnya. Askar berjalan kaki yang bersebelahan dalam barisan yang sama mendapat <b>+1 dadu</b>, semasa menyerang dan bertahan.', a: 'move', m: [at(3, 8), at(3, 6)] },
  { h: 'Muka bumi', t: 'Padang memerlukan 1 pergerakan, tetapi <b>bukit memerlukan 2</b>. Unit di atas bukit terlindung: serangan mengenainya hanya pada 5 atau 6.<br>Naikkan <b>Hulubalang</b> ke atas bukit di hadapannya.', a: 'move', m: [at(7, 8), at(7, 7)] },
  { h: 'Selesai bergerak', t: 'Unit lain boleh menunggu. Tekan butang ini untuk mula menyerang.', a: 'arms', b: 'Selesai bergerak' },
  { h: 'Menyerang', t: 'Unit boleh menyerang musuh pada mana-mana 8 petak di sekelilingnya. Ketik <b>Perajurit 1</b>, kemudian Perajurit musuh yang bertanda merah.', a: 'hit', m: [at(4, 6), at(4, 5)], d: [[5, 3, 2, 1], [3, 2]], pre: 'Perajurit ada 2 dadu. <b>Barisan</b> menambah 1, dan <b>Serangan tepi</b> menambah 1 kerana Perajurit 2 juga bersebelahan dengan sasaran. Kedua-dua pihak melontar serentak.' },
  { h: 'Berundur', t: 'Serangan anda mengena sekali, serangan musuh tidak mengena. Musuh hilang 1 Semangat, dan kerana ia lebih banyak terkena, ia <b>berundur 1 petak</b>. Jika tiada petak kosong di belakangnya, unit itu musnah, walaupun yang menghalang ialah unit sendiri.' },
  { h: 'Tamat giliran', t: 'Tiada lagi musuh yang boleh diserang. Giliran lawan pula.', a: 'end', b: 'Tamat giliran' },
  { h: 'Giliran Siak', t: 'Hulubalang Siak turun menyerang Hulubalang anda di atas bukit.', a: 'foe', moves: [[at(7, 4), at(7, 6)]], hit: [at(7, 6), at(7, 7), [4, 3, 5], [6, 4, 2]] },
  { h: 'Perlindungan', t: 'Lawan mendapat 5, 4 dan 3, tetapi di bukit <b>hanya 5 atau 6 mengena</b>. Maka anda hilang 1 Semangat sahaja. Lawan berdiri di padang, tempat 4 ke atas mengena: ia hilang 2 Semangat dan berundur.<br>Hulubalang itu tinggal 1 Semangat. Berhati-hati: ia kini <b>mengamuk</b>, +1 dadu.' },
  { h: 'Perkampungan', t: 'Giliran anda bermula. <b>Perajurit 3</b> berada di perkampungan, maka ia mendapat semula 1 Semangat dalam fasa <b>Rehat</b>, sebelum sesiapa bergerak.', a: 'foeend', view: 'near' },
  { h: 'Pemanah', t: 'Pemanah menembak sejauh 3 petak ke semua arah, tetapi bukit, hutan dan perkampungan menghalang tembakan. Dari atas bukit, jaraknya bertambah 1 dan tiada apa yang menghalang.<br>Naikkan <b>Pemanah</b> ke bukit di hadapannya.', a: 'move', m: [at(6, 8), at(6, 7)] },
  { h: 'Bersedia menyerbu', t: '<b>Berkuda</b> bergerak 4 petak. Jika sasarannya 2 hingga 4 petak jauhnya pada awal giliran, ia menyerbu dengan <b>+2 dadu</b>. Bawa Berkuda ke hadapan Pemanah musuh.', a: 'move', m: [at(9, 8), at(9, 5)] },
  { h: 'Mula menyerang', t: 'Selesai bergerak? Teruskan ke fasa Serang.', a: 'arms', b: 'Selesai bergerak' },
  { h: 'Menembak', t: 'Ketik <b>Pemanah</b>, kemudian Hulubalang musuh.', a: 'hit', m: [at(6, 7), at(7, 5)], d: [[5], []], pre: 'Pemanah ada 2 dadu, tetapi <b>−1</b> kerana ia menembak selepas bergerak. Unit yang ditembak dari jauh tidak membalas.' },
  { h: 'Serbu', t: 'Hulubalang musuh musnah. Sekarang ketik <b>Berkuda</b>, kemudian Pemanah musuh.', a: 'hit', m: [at(9, 5), at(9, 4)], d: [[6, 5, 4, 2, 1], [2]], pre: 'Berkuda ada 3 dadu dan <b>Serbu</b> menambah 2. Ingat: Perajurit membatalkan serbuan.' },
  { h: 'Menunggang pergi', t: 'Serbuan itu mengurangkan Semangat sasaran, maka Berkuda boleh menunggang pergi sehingga 2 petak. Bawa ia ke petak yang bertanda, lebih dekat dengan Raja musuh.', a: 'ride', m: [at(9, 5), at(8, 6)] },
  { h: 'Tamat giliran', t: 'Giliran lawan sekali lagi.', a: 'end', b: 'Tamat giliran' },
  { h: 'Giliran Siak', t: 'Raja Siak maju supaya askarnya mendapat <b>Daulat</b>: +1 dadu untuk unit yang menyerang di sebelah Raja.', a: 'foe', moves: [[at(5, 2), at(5, 4)], [at(4, 4), at(4, 5)]], hit: [at(4, 5), at(4, 6), [5, 2, 1], [4, 3, 1]] },
  { h: 'Seri', t: 'Kedua-dua pihak mengena sekali. Apabila jumlahnya sama, <b>tiada yang berundur</b>. Perajurit musuh kehabisan Semangat, maka ia musnah.<br>Raja Siak kini terdedah.', a: 'foeend' },
  { h: 'Kepung', t: 'Jika sasaran dikepung pada sekurang-kurangnya <b>3 arah</b>, anda mendapat <b>+2 dadu</b>. Bawa Perajurit 1 ke sebelah kiri bawah Raja musuh.', a: 'move', m: [at(4, 6), at(5, 5)] },
  { h: 'Kepung', t: 'Sekarang <b>Perajurit 2</b>.', a: 'move', m: [at(3, 6), at(4, 5)] },
  { h: 'Kepung', t: 'Dan <b>Berkuda</b> melengkapkan kepungan.', a: 'move', m: [at(8, 6), at(6, 5)] },
  { h: 'Serangan terakhir', t: 'Semua sudah berada di tempatnya.', a: 'arms', b: 'Selesai bergerak' },
  { h: 'Tumbangkan Raja', t: 'Ketik <b>Berkuda</b>, kemudian Raja musuh. Semua bonus dikumpulkan tanpa batasan.', a: 'hit', m: [at(6, 5), at(5, 4)], d: [[6, 6, 5, 4, 3, 2, 2, 1], [4, 2]], pre: 'Berkuda 3, Serangan tepi 1, Kepung 2 dan Serbu 2: <b>8 dadu</b>!' },
];
export const VIEWS = { near };
