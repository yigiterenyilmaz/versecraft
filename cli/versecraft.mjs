#!/usr/bin/env node
// versecraft — turn a video + a song into a lyric edit.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, makeEdit } from './core.mjs';

const HELP = `versecraft — aesthetic lyric edits from any video + song

usage:
  versecraft render --video clip.mp4 --song song.mp3 --start 45 --end 72 --template 07-typewriter-serif [options]
                  (--song can also be a YouTube link: --song "https://youtu.be/…")
  versecraft templates            list the templates
  versecraft ui                   open the web interface

render options:
  --out FILE           output mp4 (default: <video name>-<template>.mp4)
  --lyrics FILE|TEXT   the lyrics, if they are not on LRCLIB or you want your own text
  --artist NAME        help the lyrics search (else read from tags / file name)
  --title NAME
  --lang CODE          language of the vocals (en, tr, ...); detected when left out
  --hook TEXT          caption for templates that have one ("when the lyrics tell your story:")
  --size WxH|9:16|4:5|1:1|16:9   output size (default 1080x1920)
  --fps N              frame rate (default 30)
  --frame KIND         override framing: full, letterbox, square, four3, solid
  --video-start SEC    where to start in the video (default 0; the video loops if it is short)
  --words FILE         use an edited words.json instead of aligning again
  --save-words FILE    also save the word timings, to edit them by hand
  --realign            ignore the cached timings
  --sideways           turn the edit 90° (for videos meant to be watched sideways)
`;

const args = process.argv.slice(2);
const cmd = args[0] && !args[0].startsWith('-') ? args.shift() : 'help';
const opt = {};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (!a.startsWith('--')) continue;
  const key = a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  const next = args[i + 1];
  if (next === undefined || next.startsWith('--')) opt[key] = true;
  else {
    opt[key] = next;
    i++;
  }
}

const catalog = () => {
  const f = path.join(ROOT, 'templates.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : [];
};

const bar = (p) => {
  const n = Math.round(p * 30);
  process.stderr.write(`\r[${'#'.repeat(n)}${'.'.repeat(30 - n)}] ${(p * 100).toFixed(0).padStart(3)}%`);
};

if (cmd === 'templates') {
  for (const t of catalog()) console.log(`${t.id.padEnd(24)} ${t.description}`);
} else if (cmd === 'ui') {
  await import('./server.mjs');
} else if (cmd === 'render') {
  for (const k of ['video', 'song', 'template']) {
    if (!opt[k]) {
      console.error(`missing --${k}\n\n${HELP}`);
      process.exit(2);
    }
  }
  const known = catalog().map((t) => t.id);
  if (known.length && !known.includes(opt.template)) {
    const m = known.find((id) => id.startsWith(String(opt.template).padStart(2, '0')));
    if (m) opt.template = m;
    else {
      console.error(`unknown template "${opt.template}". Try: ${known.join(', ')}`);
      process.exit(2);
    }
  }
  let lyrics = opt.lyrics;
  if (typeof lyrics === 'string' && fs.existsSync(lyrics)) lyrics = fs.readFileSync(lyrics, 'utf8');
  const out = opt.out || `${path.parse(opt.video).name}-${opt.template}.mp4`;
  const t0 = Date.now();
  try {
    const res = await makeEdit({
      video: opt.video,
      song: opt.song,
      start: opt.start,
      end: opt.end,
      template: opt.template,
      out,
      lyrics,
      artist: opt.artist,
      title: opt.title,
      lang: opt.lang,
      hook: opt.hook,
      size: opt.size,
      fps: opt.fps ? +opt.fps : undefined,
      frame: opt.frame,
      videoStart: opt.videoStart,
      words: opt.words,
      realign: !!opt.realign,
      sideways: !!opt.sideways,
      onLog: (l) => process.stderr.write(`\r${' '.repeat(42)}\r${l}\n`),
      onProgress: bar,
    });
    if (opt.saveWords) fs.writeFileSync(opt.saveWords, JSON.stringify(res.words, null, 1));
    process.stderr.write(`\ndone in ${((Date.now() - t0) / 1000).toFixed(0)}s -> ${res.out}\n`);
  } catch (e) {
    process.stderr.write(`\nerror: ${e.message}\n`);
    process.exit(1);
  }
} else {
  console.log(HELP);
}
