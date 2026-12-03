// writes templates.json (id, name, description, timing...) from the template registry
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './core.mjs';

const entry = path.join(ROOT, 'remotion', 'src', 'templates', 'index.ts');
const out = path.join(ROOT, 'node_modules', '.cache', 'versecraft-catalog.mjs');
await build({
  stdin: { contents: `import { templates } from ${JSON.stringify(entry.replace(/\\/g, '/'))}; export default templates.map(({ component, ...t }) => t);`, resolveDir: ROOT, loader: 'ts' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: out,
  jsx: 'automatic',
  logLevel: 'error',
  // fonts and remotion are not needed for the metadata
  plugins: [{ name: 'stub', setup: (b) => { b.onResolve({ filter: /^(@remotion\/|remotion$)/ }, (a) => ({ path: a.path, namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'const x = new Proxy(function(){ return x; }, { get: () => x }); export default x; export const loadFont = x, random = x, useCurrentFrame = x, useVideoConfig = x, AbsoluteFill = x, Audio = x, Loop = x, OffthreadVideo = x, interpolate = x, staticFile = x, continueRender = x, delayRender = x, measureText = x, Composition = x, Img = x, Sequence = x, spring = x;', loader: 'js' })); } }],
});
const list = (await import('file://' + out.replace(/\\/g, '/'))).default;
fs.writeFileSync(path.join(ROOT, 'templates.json'), JSON.stringify(list, null, 2));
console.log(`templates.json: ${list.length} templates`);

// refresh the template gallery in the README (between the gallery markers)
const readme = path.join(ROOT, 'README.md');
if (fs.existsSync(readme)) {
  const cols = 5;
  const cells = list.map((t) => {
    const img = fs.existsSync(path.join(ROOT, 'docs', 'previews', `${t.id}.jpg`)) ? `<img src="docs/previews/${t.id}.jpg" width="150"><br>` : '';
    return `<td align="center" valign="top" width="20%">${img}<b>${t.id.slice(0, 2)}</b> · ${t.name}<br><sub>${t.description}</sub></td>`;
  });
  let html = '<table>\n';
  for (let i = 0; i < cells.length; i += cols) html += `<tr>\n${cells.slice(i, i + cols).join('\n')}\n</tr>\n`;
  html += '</table>';
  const s = fs.readFileSync(readme, 'utf8');
  const out = s.replace(/<!-- gallery:start -->[\s\S]*<!-- gallery:end -->/, `<!-- gallery:start -->\n${html}\n<!-- gallery:end -->`);
  if (out !== s) {
    fs.writeFileSync(readme, out);
    console.log('README gallery updated');
  }
}
