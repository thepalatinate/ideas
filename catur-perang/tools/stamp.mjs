// Run before publishing: gives every script and the stylesheet a new address when it changes, so nobody keeps an old copy.
import fs from 'node:fs'; import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url), at = f => new URL(f, root), js = fs.readdirSync(at('js')).filter(f => f.endsWith('.js')).sort();
const v = f => createHash('sha256').update(fs.readFileSync(at(f))).digest('hex').slice(0, 8), map = { imports: Object.fromEntries(js.filter(f => f !== 'ui.js').map(f => [`./js/${f}`, `./js/${f}?v=${v('js/' + f)}`])) };
let h = fs.readFileSync(at('index.html'), 'utf8').replace(/<script type="importmap">.*?<\/script>\n/s, '').replace(/css\/style\.css(\?v=\w+)?/, `css/style.css?v=${v('css/style.css')}`).replace(/<script type="module" src="js\/ui\.js(\?v=\w+)?">/, `<script type="module" src="js/ui.js?v=${v('js/ui.js')}">`);
h = h.replace('<script type="module"', `<script type="importmap">${JSON.stringify(map)}</script>\n<script type="module"`); fs.writeFileSync(at('index.html'), h);
