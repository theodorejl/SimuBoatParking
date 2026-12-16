// Carré noir du mode manœuvre : avec le MSAA, une valeur interpolée (varying) sort de [0, 1] sur les pixels de bord.
// pow() d'une base négative donne alors NaN, et le halo étale ce pixel NaN sur presque tout l'écran.
import { readFileSync, readdirSync } from 'node:fs';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'OK  ' : 'FAIL'} ${name} ${detail}`); if (!ok) fails++; };

const root = new URL('../src/', import.meta.url);
const bad = [];
let n = 0;
for (const f of readdirSync(root, { recursive: true }).filter(f => f.endsWith('.js'))) {
  const src = readFileSync(new URL(f, root), 'utf8');
  for (const m of src.matchAll(/(?<![.\w])pow\(/g)) {
    let i = m.index + 4, depth = 0;
    const a = i;
    for (; i < src.length; i++) { const c = src[i]; if (c === '(') depth++; else if (c === ')') depth--; else if (c === ',' && depth === 0) break; }
    const base = src.slice(a, i).trim();
    if (!/(?<![.\w])v[A-Z]\w*/.test(base)) continue;   // la base ne lit aucun varying
    n++;
    if (!/^(max|abs|clamp)\(/.test(base)) bad.push(`${f} : pow(${base}, …)`);
  }
}
check('shaders : les puissances de varyings sont repérées', n > 0, `${n}`);
check('shaders : aucune puissance d’un varying non borné (NaN → carré noir)', bad.length === 0, bad.join(' | '));

console.log(fails ? `\n${fails} échec(s)` : '\nTout est OK');
process.exit(fails ? 1 : 0);
