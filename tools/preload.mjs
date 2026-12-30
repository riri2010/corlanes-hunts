// Writes the list of files in index.html that the browser should fetch right away, all at once (while the security question is on screen),
// instead of finding out about them one import at a time. Run from the repo root:  node tools/preload.mjs
import fs from 'node:fs'; import path from 'node:path';
const html = fs.readFileSync('index.html', 'utf8'), map = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports, seen = new Set(), out = [];
const resolve = (spec, from) => spec.startsWith('.') ? path.posix.join(path.posix.dirname(from), spec) : map[spec] || Object.entries(map).filter(([k]) => k.endsWith('/') && spec.startsWith(k)).map(([k, v]) => v + spec.slice(k.length))[0];
(function walk(f) { if (!f || seen.has(f)) return; seen.add(f); out.push(f); if (/^https:/.test(f)) return; for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:^|[\s;}])(?:import|export)\s[^'"]*?from\s*'([^']+)'|(?:^|[\s;(])import\(?\s*'([^']+)'/g)) walk(resolve(m[1] || m[2], f)); })('src/gate.js');
const gl = out.find((f) => f.endsWith('GLTFLoader.js')); if (gl) out.push(gl.replace('loaders/GLTFLoader.js', 'utils/BufferGeometryUtils.js')); // it asks for this one itself
const tags = [...out.sort((a, b) => /^https:/.test(b) - /^https:/.test(a)).map((f) => `<link rel="modulepreload" href="${f}"${/^https:/.test(f) ? ' crossorigin' : ''}>`), '<link rel="preload" as="fetch" href="assets/models/animals.bin" crossorigin>', ...fs.readdirSync('assets/textures').map((f) => `<link rel="preload" as="image" href="assets/textures/${f}" crossorigin>`)];
fs.writeFileSync('index.html', html.replace(/(<!-- preload:.*?-->\n)[\s\S]*?(<!-- \/preload -->)/, (_, a, b) => a + tags.join('\n') + '\n' + b)); console.log(out.length, 'modules', tags.length, 'tags');
