// renders previews of every template into docs/previews:
//   <id>.jpg  a still (README gallery, UI poster)
//   <id>.mp4  a short silent clip played when you hover a template in the UI (--clips)
// usage: node cli/previews.mjs [--clips] [--only 07,14] [--frames 330] [--video clip.mp4] [--out dir]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, getBundle, prepVideo, probe, serveDir } from './core.mjs';

const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i > 0 ? process.argv[i + 1] : d;
};
const has = (k) => process.argv.includes('--' + k);
const outDir = path.resolve(arg('out', path.join(ROOT, 'docs', 'previews')));
const only = arg('only', '')
  .split(',')
  .filter(Boolean);
const frames = arg('frames', '330').split(',').map(Number);
const clips = has('clips');
const stills = !has('no-stills');
fs.mkdirSync(outDir, { recursive: true });

const serveUrl = await getBundle(console.log);
const { getCompositions, renderStill, renderMedia } = await import('@remotion/renderer');
let video = null;
let srv = null;
const vid = arg('video');
if (vid) {
  const tmp = fs.mkdtempSync(path.join(outDir, '.v-'));
  await prepVideo(vid, path.join(tmp, 'video.mp4'), 30, 0, 14);
  srv = await serveDir(tmp);
  video = { src: `${srv.url}/video.mp4`, durationInFrames: Math.floor((await probe(path.join(tmp, 'video.mp4'))).duration * 30) };
}
const comps = await getCompositions(serveUrl, { inputProps: video ? { video } : {} });
for (const c of comps) {
  const id = c.id.replace(/^t/, '');
  if (only.length && !only.some((o) => id.startsWith(o))) continue;
  const inputProps = { ...c.defaultProps, ...(video ? { video } : {}) };
  if (stills) {
    for (const fr of frames) {
      const output = path.join(outDir, frames.length > 1 ? `${id}-${fr}.jpg` : `${id}.jpg`);
      await renderStill({ composition: c, serveUrl, output, frame: Math.min(fr, c.durationInFrames - 1), imageFormat: 'jpeg', jpegQuality: 82, inputProps });
    }
  }
  if (clips) {
    // a third of the size, small enough to sit in the repo and start instantly on hover
    await renderMedia({ composition: c, serveUrl, codec: 'h264', crf: 30, scale: 1 / 3, muted: true, pixelFormat: 'yuv420p', outputLocation: path.join(outDir, `${id}.mp4`), inputProps, imageFormat: 'jpeg', jpegQuality: 80 });
  }
  console.log('ok', id);
}
srv?.close();
