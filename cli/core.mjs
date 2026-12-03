// Versecraft core: probe media, run the aligner, render a template. Used by the CLI and the web UI.
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CACHE = process.env.VERSECRAFT_CACHE || path.join(os.homedir(), '.cache', 'versecraft');
fs.mkdirSync(CACHE, { recursive: true });

const config = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'versecraft.config.json'), 'utf8'));
  } catch {
    return {};
  }
})();

const which = (name) => {
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [name], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.split(/\r?\n/)[0].trim() : null;
};

export const tools = () => {
  const ffmpeg = process.env.VERSECRAFT_FFMPEG || config.ffmpeg || which('ffmpeg');
  const localPy = [path.join(ROOT, '.venv', 'Scripts', 'python.exe'), path.join(ROOT, '.venv', 'bin', 'python')].find((p) => fs.existsSync(p));
  const python = process.env.VERSECRAFT_PYTHON || config.python || localPy || which('python3') || which('python');
  if (!ffmpeg) throw new Error('ffmpeg was not found. Install it (https://ffmpeg.org) or set VERSECRAFT_FFMPEG.');
  if (!python) throw new Error('Python was not found. Run the setup in the README or set VERSECRAFT_PYTHON.');
  return { ffmpeg, python };
};

const run = (cmd, args, { onLine, input } = {}) =>
  new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { windowsHide: true });
    let out = Buffer.alloc(0);
    let err = '';
    p.stdout.on('data', (d) => (out = Buffer.concat([out, d])));
    p.stderr.on('data', (d) => {
      err += d.toString();
      if (onLine) d.toString().split(/\r?\n/).filter(Boolean).forEach(onLine);
    });
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve({ out, err }) : reject(new Error(`${path.basename(cmd)} exited with ${code}\n${err.slice(-2000)}`))));
    if (input) p.stdin.end(input);
  });

/** duration, size and frame rate of a video (or the duration of a song) */
export const probe = async (file) => {
  const { ffmpeg } = tools();
  const r = spawnSync(ffmpeg, ['-hide_banner', '-nostdin', '-i', file], { encoding: 'utf8' });
  const s = r.stderr || '';
  const d = s.match(/Duration: (\d+):(\d+):(\d+\.\d+)/);
  const v = s.match(/Stream #.*Video:.*?(\d{2,5})x(\d{2,5})/);
  const fps = s.match(/(\d+(?:\.\d+)?) fps/);
  const rot = s.match(/rotation of (-?\d+(?:\.\d+)?)/) || s.match(/displaymatrix: rotation of (-?\d+)/);
  let w = v ? +v[1] : 0;
  let h = v ? +v[2] : 0;
  if (rot && Math.abs(Math.round(+rot[1])) % 180 === 90) [w, h] = [h, w];
  return {
    duration: d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : 0,
    width: w,
    height: h,
    fps: fps ? +fps[1] : 30,
    hasVideo: !!v,
    hasAudio: /Stream #.*Audio:/.test(s),
  };
};

/** mean brightness 0..1 of a few frames, so templates can choose dark or light ink */
export const luma = async (video, duration) => {
  const { ffmpeg } = tools();
  const vals = [];
  for (const k of [0.15, 0.45, 0.75]) {
    try {
      const { out } = await run(ffmpeg, ['-v', 'error', '-nostdin', '-ss', String(Math.max(0, duration * k)), '-i', video, '-frames:v', '1', '-vf', 'scale=32:18,format=gray', '-f', 'rawvideo', '-']);
      if (out.length) vals.push(out.reduce((a, b) => a + b, 0) / out.length / 255);
    } catch {
      /* ignore unreadable frame */
    }
  }
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0.5;
};

const hashFile = (file) => {
  const st = fs.statSync(file);
  return crypto.createHash('sha1').update(`${path.resolve(file)}|${st.size}|${st.mtimeMs}`).digest('hex').slice(0, 16);
};

/** word timings for [start, end] of a song; cached, so trying other templates is instant */
/** a file name the aligner can read "Artist - Title" from; keeps accents, drops only what file systems refuse */
const songFileName = (artist, track, title) => {
  const ok = (v) => v && v !== 'NA';
  const base = ok(artist) && ok(track) ? `${artist.split(/,\s*/)[0]} - ${track}` : ok(title) ? title : 'song';
  return base.replace(/[\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'song';
};

/**
 * download the audio of a link (YouTube, YouTube Music, SoundCloud and whatever else yt-dlp knows) into dir.
 * The same link is downloaded once and reused. Resolves to the file path.
 */
export const fetchAudio = async ({ url, dir, onLog, onProgress }) => {
  const { python, ffmpeg } = tools();
  if (!/^https?:\/\/\S+$/i.test(String(url || '').trim())) throw new Error('paste a link that starts with http(s)://');
  const have = fs.existsSync(dir) && fs.readdirSync(dir).filter((f) => !f.startsWith('.'));
  if (have && have.length) return path.join(dir, have[0]);
  const tmp = dir + '.part';
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  // signed in with "Sign in with YouTube" (cli/youtube.mjs): the person's own session, for songs YouTube keeps behind a sign-in
  const cookies = path.join(CACHE, 'youtube-cookies.txt');
  const signedIn = fs.existsSync(cookies);
  const args = ['-m', 'yt_dlp', '--encoding', 'utf-8', '--no-playlist', '--no-warnings', '--newline', '--progress', '--js-runtimes', 'node:' + process.execPath,
    ...(signedIn ? ['--cookies', cookies] : []), '-f', 'bestaudio[ext=m4a]/bestaudio/best',
    // the video's thumbnail becomes the song's cover (templates that show a now-playing card use it)
    '--write-thumbnail', '--convert-thumbnails', 'jpg', '-o', 'thumbnail:' + path.join(tmp, '.cover.%(ext)s'),
    '--ffmpeg-location', ffmpeg, '-o', path.join(tmp, 'audio.%(ext)s'),
    '--print', 'after_move:%(filepath)s\t%(artist)s\t%(track)s\t%(title)s', String(url).trim()];
  onLog?.('downloading the song');
  const lines = await new Promise((resolve, reject) => {
    const p = spawn(python, args, { windowsHide: true });
    let out = '';
    let err = '';
    const read = (d) => {
      d.toString().split(/\r?\n/).forEach((l) => {
        const m = l.match(/\[download\]\s+([\d.]+)%/);
        if (m) onProgress?.(+m[1] / 100);
      });
    };
    p.stdout.on('data', (d) => { out += d; read(d); });
    p.stderr.on('data', (d) => { err += d; read(d); });
    p.on('error', reject);
    p.on('close', (code) => {
      if (code === 0) return resolve(out.split(/\r?\n/).filter((l) => l.includes('\t')));
      const why = (err.match(/ERROR: (.*)/) || [])[1];
      if (/No module named yt_dlp/.test(err)) return reject(new Error('yt-dlp is not installed: run "npm run setup" again'));
      // the web UI shows its "Sign in with YouTube" button on SIGNIN
      if (/confirm you.?re not a bot|Sign in to confirm|sign in to confirm your age|members-only|cookies/i.test(err))
        return reject(new Error(signedIn ? 'SIGNIN: YouTube still asks for a sign-in. Sign in again, or drop the song file instead.' : 'SIGNIN: YouTube wants a signed-in account for this song. Sign in with YouTube, then try the link again.'));
      reject(new Error(why ? 'download failed: ' + why : 'download failed\n' + err.slice(-800)));
    });
  });
  const [file, artist, track, title] = (lines.pop() || '').split('\t');
  if (!file || !fs.existsSync(file)) throw new Error('download failed: no audio came back');
  const name = songFileName(artist, track, title) + path.extname(file);
  fs.renameSync(file, path.join(tmp, name));
  fs.rmSync(dir, { recursive: true, force: true });
  fs.renameSync(tmp, dir);
  onLog?.('downloaded: ' + name);
  return path.join(dir, name);
};

/** title, artist and cover of the song, for templates that show what is playing */
const songMeta = async (song, lyricsSource, o, job) => {
  let artist = o.artist || '';
  let title = o.title || '';
  const hit = /^lrclib:(.+?) - (.+)$/.exec(lyricsSource || '');
  if (hit) {
    artist = artist || hit[1];
    title = title || hit[2];
  }
  if (!title) {
    const stem = path.parse(song).name.replace(/[([].*?[)\]]/g, '').replace(/\b(official|lyrics?|audio|video|hd|4k|remaster(ed)?|sped up|slowed)\b/gi, '').trim();
    const parts = stem.split(/\s+[-–—]\s+/);
    if (parts.length >= 2) {
      artist = artist || parts[0].trim();
      title = parts.slice(1).join(' - ').trim();
    } else title = stem.replace(/^[\s_-]+|[\s_-]+$/g, '');
  }
  // a cover: the thumbnail kept with a song from a link, or the picture inside the file (mp3/m4a art, or a frame of a music video)
  const cover = path.join(job, 'cover.jpg');
  const kept = path.join(path.dirname(song), '.cover.jpg');
  if (fs.existsSync(kept)) fs.copyFileSync(kept, cover);
  else {
    const { ffmpeg } = tools();
    spawnSync(ffmpeg, ['-v', 'error', '-y', '-i', song, '-map', '0:v:0?', '-frames:v', '1', '-vf', 'scale=600:600:force_original_aspect_ratio=increase,crop=600:600', cover], { windowsHide: true });
  }
  return { title, artist, hasCover: fs.existsSync(cover) && fs.statSync(cover).size > 0 };
};

export const align = async ({ song, start, end, lyrics, artist, title, lang, force, onLog }) => {
  const { ffmpeg, python } = tools();
  const key = crypto
    .createHash('sha1')
    .update(JSON.stringify([hashFile(song), +start.toFixed(2), +end.toFixed(2), lyrics || '', artist || '', title || '', lang || '']))
    .digest('hex')
    .slice(0, 20);
  const out = path.join(CACHE, 'align', `${key}.json`);
  if (!force && fs.existsSync(out)) return { file: out, data: JSON.parse(fs.readFileSync(out, 'utf8')), cached: true };
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const args = [path.join(ROOT, 'python', 'align.py'), '--song', song, '--start', String(start), '--end', String(end), '--out', out, '--ffmpeg', ffmpeg];
  if (lyrics) {
    const lf = path.join(CACHE, 'align', `${key}.lyrics.txt`);
    fs.writeFileSync(lf, lyrics, 'utf8');
    args.push('--lyrics', lf);
  }
  if (artist) args.push('--artist', artist);
  if (title) args.push('--title', title);
  if (lang) args.push('--lang', lang);
  await run(python, args, { onLine: (l) => /^\[align\]/.test(l) && onLog?.(l.replace(/^\[align\]\s*/, '')) });
  return { file: out, data: JSON.parse(fs.readFileSync(out, 'utf8')), cached: false };
};

/** cut the song range to a wav the renderer plays */
export const cutAudio = async (song, start, end, dest) => {
  const { ffmpeg } = tools();
  await run(ffmpeg, ['-v', 'error', '-nostdin', '-y', '-ss', String(start), '-i', song, '-t', String(end - start), '-vn', '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s16le', dest]);
};

/** make a video the renderer can read quickly: h264 mp4 at the output frame rate */
export const prepVideo = async (video, dest, fps, from = 0, len = null) => {
  const { ffmpeg } = tools();
  const cut = [...(from > 0 ? ['-ss', String(from)] : []), '-i', video, ...(len ? ['-t', String(len)] : [])];
  await run(ffmpeg, ['-v', 'error', '-nostdin', '-y', ...cut, '-an', '-r', String(fps), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', dest]);
};

/** serve one folder over http so the renderer can stream big media files without copying them */
export const serveDir = (dir) =>
  new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const name = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');
      const file = path.join(dir, name);
      if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404).end();
        return;
      }
      const size = fs.statSync(file).size;
      const type = file.endsWith('.mp4') ? 'video/mp4' : file.endsWith('.wav') ? 'audio/wav' : 'application/octet-stream';
      const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Accept-Ranges', 'bytes');
      if (range) {
        const a = range[1] ? +range[1] : 0;
        const b = range[2] ? +range[2] : size - 1;
        res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${a}-${b}/${size}`, 'Content-Length': b - a + 1 });
        fs.createReadStream(file, { start: a, end: b }).pipe(res);
      } else {
        res.writeHead(200, { 'Content-Type': type, 'Content-Length': size });
        fs.createReadStream(file).pipe(res);
      }
    });
    srv.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() }));
  });

let bundlePromise = null;
/** bundle the Remotion project once per source version */
export const getBundle = async (onLog) => {
  if (bundlePromise) return bundlePromise;
  bundlePromise = (async () => {
    const { bundle } = await import('@remotion/bundler');
    const src = path.join(ROOT, 'remotion', 'src');
    const h = crypto.createHash('sha1');
    const walk = (d) =>
      fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else h.update(p).update(fs.readFileSync(p));
      });
    walk(src);
    h.update(fs.readFileSync(path.join(ROOT, 'package.json')));
    const outDir = path.join(CACHE, 'bundle', h.digest('hex').slice(0, 16));
    if (fs.existsSync(path.join(outDir, 'index.html'))) return outDir;
    onLog?.('bundling templates (first run only)…');
    return bundle({ entryPoint: path.join(src, 'index.ts'), outDir, onProgress: () => undefined });
  })();
  return bundlePromise;
};

export const listTemplates = async () => {
  const { getCompositions } = await import('@remotion/renderer');
  const serveUrl = await getBundle();
  const comps = await getCompositions(serveUrl);
  return comps.map((c) => c.id.replace(/^t/, ''));
};

export const parseSize = (s, fallback = [1080, 1920]) => {
  if (!s) return fallback;
  const presets = { '9:16': [1080, 1920], '4:5': [1080, 1350], '1:1': [1080, 1080], '16:9': [1920, 1080] };
  if (presets[s]) return presets[s];
  const m = String(s).match(/^(\d+)x(\d+)$/);
  if (!m) throw new Error(`bad size "${s}" (use 1080x1920, 9:16, 4:5, 1:1 or 16:9)`);
  return [+m[1] - (+m[1] % 2), +m[2] - (+m[2] % 2)];
};

/** the whole job: video + song + range + template -> finished mp4 */
export const makeEdit = async (o) => {
  const log = o.onLog || (() => undefined);
  const progress = o.onProgress || (() => undefined);
  const fps = o.fps || 30;
  const [width, height] = parseSize(o.size);
  if (!fs.existsSync(o.video)) throw new Error(`video not found: ${o.video}`);
  // the song can be a link (YouTube and others): fetched once into the cache
  if (/^https?:\/\//i.test(String(o.song))) {
    const dir = path.join(CACHE, 'links', crypto.createHash('sha1').update('link:' + String(o.song).trim()).digest('hex').slice(0, 16));
    o = { ...o, song: await fetchAudio({ url: o.song, dir, onLog: log }) };
  }
  if (!fs.existsSync(o.song)) throw new Error(`song not found: ${o.song}`);
  const songInfo = await probe(o.song);
  const start = Math.max(0, +o.start || 0);
  const end = Math.min(o.end != null ? +o.end : songInfo.duration, songInfo.duration || Infinity);
  if (!(end - start >= 1)) throw new Error(`the range ${start}-${end}s is too short (song is ${songInfo.duration.toFixed(1)}s)`);

  const job = fs.mkdtempSync(path.join(CACHE, 'job-'));
  try {
    log(`1/4 lyrics and word timing for ${start.toFixed(1)}–${end.toFixed(1)}s`);
    progress(0.02);
    // timings given (edited words.json, or the ones the web UI already found): no need to align again
    const al = o.words
      ? { data: typeof o.words === 'string' ? JSON.parse(fs.readFileSync(o.words, 'utf8')) : o.words, file: typeof o.words === 'string' ? o.words : null, cached: true }
      : await align({ song: o.song, start, end, lyrics: o.lyrics, artist: o.artist, title: o.title, lang: o.lang, force: o.realign, onLog: log });
    (al.data.warnings || []).forEach((w) => log('warning: ' + w));
    log(`   ${al.data.lines.reduce((s, l) => s + l.words.length, 0)} words, source: ${al.data.lyricsSource}${al.cached ? ' (cached)' : ''}`);
    progress(0.35);

    log('2/4 preparing video and audio');
    const src = await probe(o.video);
    const vFrom = Math.min(Math.max(0, +o.videoStart || 0), Math.max(0, src.duration - 0.5));
    await prepVideo(o.video, path.join(job, 'video.mp4'), fps, vFrom, end - start + 0.5);
    const vInfo = await probe(path.join(job, 'video.mp4'));
    await cutAudio(o.song, start, end, path.join(job, 'song.wav'));
    const brightness = await luma(path.join(job, 'video.mp4'), vInfo.duration);
    progress(0.45);

    log('3/4 loading templates');
    const serveUrl = await getBundle(log);
    const { renderMedia, selectComposition } = await import('@remotion/renderer');
    const meta = await songMeta(o.song, al.data.lyricsSource, o, job);
    const srv = await serveDir(job);
    try {
      const inputProps = {
        lyrics: al.data,
        video: { src: `${srv.url}/video.mp4`, durationInFrames: Math.max(1, Math.floor(vInfo.duration * fps)), startFrom: 0 },
        audio: { src: `${srv.url}/song.wav` },
        options: {
          hook: o.hook || undefined, frame: o.frame || undefined, luma: brightness, sideways: !!o.sideways,
          song: { title: meta.title, artist: meta.artist, cover: meta.hasCover ? `${srv.url}/cover.jpg` : undefined, at: start, length: songInfo.duration },
        },
        width,
        height,
        fps,
      };
      const id = 't' + o.template;
      const composition = await selectComposition({ serveUrl, id, inputProps }).catch(() => {
        throw new Error(`unknown template "${o.template}". Run "versecraft templates" to list them.`);
      });
      log(`4/4 rendering ${o.template} (${width}x${height}, ${(end - start).toFixed(1)}s)`);
      const out = path.resolve(o.out);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      await renderMedia({
        composition,
        serveUrl,
        codec: 'h264',
        crf: 17,
        pixelFormat: 'yuv420p',
        colorSpace: 'bt709',
        audioCodec: 'aac',
        audioBitrate: '256k',
        outputLocation: out,
        inputProps,
        concurrency: o.concurrency || Math.max(2, Math.min(8, os.cpus().length - 2)),
        timeoutInMilliseconds: 120000,
        onProgress: ({ progress: p }) => progress(0.45 + 0.55 * p),
      });
      progress(1);
      return { out, words: al.data, wordsFile: al.file };
    } finally {
      srv.close();
    }
  } finally {
    if (!o.keepJob) fs.rmSync(job, { recursive: true, force: true });
  }
};
