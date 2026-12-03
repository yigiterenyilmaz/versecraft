// Versecraft web UI: upload a video and a song, pick the range and a template, get the edit.
// Started by `versecraft ui`. Listens on 127.0.0.1 only.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { CACHE, ROOT, align, fetchAudio, makeEdit, probe } from './core.mjs';
import { login, signIn, signOut } from './youtube.mjs';

const PORT = +(process.env.VERSECRAFT_PORT || 4747);
const UP = path.join(CACHE, 'uploads');
const OUT = path.join(CACHE, 'out');
fs.mkdirSync(UP, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac' };

const catalog = () => {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'templates.json'), 'utf8'));
  } catch {
    return [];
  }
};

/* ---------------------------------------------------------------- jobs, one at a time */
const jobs = new Map();
let queue = Promise.resolve();
const startJob = (kind, fn, { now = false } = {}) => {
  const j = { id: crypto.randomBytes(6).toString('hex'), kind, state: 'queued', progress: 0, log: [], result: null, error: null };
  jobs.set(j.id, j);
  // downloads do not wait behind a render
  const go = async () => {
    j.state = 'running';
    try {
      j.result = await fn(j);
      j.progress = 1;
      j.state = 'done';
    } catch (e) {
      j.error = e.message;
      j.state = 'error';
    }
  };
  if (now) go();
  else queue = queue.then(go);
  return j;
};

/* ---------------------------------------------------------------- helpers */
const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};

const readJson = (req) =>
  new Promise((resolve, reject) => {
    let s = '';
    req.on('data', (d) => {
      s += d;
      if (s.length > 5e6) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(s || '{}'));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });

const sendFile = (req, res, file) => {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, { error: 'not found' });
  const size = fs.statSync(file).size;
  const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const range = req.headers.range && req.headers.range.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    const a = range[1] ? +range[1] : 0;
    const b = range[2] ? Math.min(+range[2], size - 1) : size - 1;
    res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${a}-${b}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': b - a + 1 });
    fs.createReadStream(file, { start: a, end: b }).pipe(res);
  } else {
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes' });
    fs.createReadStream(file).pipe(res);
  }
};

// uploads live in uploads/<id>/<original name>, so the aligner can still read artist/title from the name
const uploadPath = (id) => {
  if (!/^[a-f0-9]{16}$/.test(id || '')) throw new Error('bad file id');
  const dir = path.join(UP, id);
  const name = fs.existsSync(dir) && fs.readdirSync(dir).find((f) => !f.startsWith('.'));
  if (!name) throw new Error('file not found, upload it again');
  return path.join(dir, name);
};

const safeName = (s) => String(s || 'file').replace(/[^\w.\- ]+/g, '_').slice(-120) || 'file';

/* ---------------------------------------------------------------- routes */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = decodeURIComponent(url.pathname);
  try {
    if (req.method === 'GET' && (p === '/' || p === '/index.html')) return sendFile(req, res, path.join(ROOT, 'ui', 'index.html'));
    if (req.method === 'GET' && p === '/api/templates') return send(res, 200, catalog());
    if (req.method === 'GET' && p.startsWith('/previews/')) return sendFile(req, res, path.join(ROOT, 'docs', 'previews', path.basename(p)));
    if (req.method === 'GET' && p.startsWith('/media/')) return sendFile(req, res, uploadPath(p.split('/')[2]));
    if (req.method === 'GET' && p.startsWith('/out/')) {
      const file = path.join(OUT, path.basename(p));
      if (url.searchParams.has('download')) res.setHeader('Content-Disposition', `attachment; filename="${path.basename(file)}"`);
      return sendFile(req, res, file);
    }

    if (req.method === 'POST' && p === '/api/upload') {
      const name = safeName(url.searchParams.get('name'));
      const tmp = path.join(UP, `.part-${crypto.randomBytes(6).toString('hex')}`);
      const hash = crypto.createHash('sha1');
      await new Promise((resolve, reject) => {
        const w = fs.createWriteStream(tmp);
        req.on('data', (d) => hash.update(d));
        req.pipe(w);
        w.on('finish', resolve);
        w.on('error', reject);
        req.on('error', reject);
      });
      const id = hash.update(name).digest('hex').slice(0, 16);
      const dir = path.join(UP, id);
      if (fs.existsSync(dir)) fs.rmSync(tmp);
      else {
        fs.mkdirSync(dir);
        fs.renameSync(tmp, path.join(dir, name));
      }
      const info = await probe(path.join(dir, name));
      return send(res, 200, { id, name, ...info });
    }

    // "Sign in with YouTube": state, start (opens a sign-in window), sign out
    if (req.method === 'GET' && p === '/api/youtube') return send(res, 200, login);
    if (req.method === 'POST' && p === '/api/youtube/login') {
      signIn();
      return send(res, 200, login);
    }
    if (req.method === 'POST' && p === '/api/youtube/logout') {
      signOut();
      return send(res, 200, login);
    }

    if (req.method === 'POST' && p === '/api/fetch') {
      // a song from a link: downloaded into uploads/<id>/ like an upload, so the rest works the same
      const b = await readJson(req);
      const link = String(b.url || '').trim();
      const id = crypto.createHash('sha1').update('link:' + link).digest('hex').slice(0, 16);
      const j = startJob(
        'fetch',
        async (job) => {
          const file = await fetchAudio({ url: link, dir: path.join(UP, id), onLog: (l) => job.log.push(l), onProgress: (k) => (job.progress = k * 0.98) });
          return { id, name: path.basename(file), ...(await probe(file)) };
        },
        { now: true },
      );
      return send(res, 200, { job: j.id });
    }

    if (req.method === 'POST' && p === '/api/align') {
      const b = await readJson(req);
      const song = uploadPath(b.song);
      const j = startJob('align', (job) =>
        align({ song, start: +b.start, end: +b.end, lyrics: b.lyrics || undefined, artist: b.artist || undefined, title: b.title || undefined, lang: b.lang || undefined, force: !!b.realign, onLog: (l) => job.log.push(l) }).then((r) => r.data),
      );
      return send(res, 200, { job: j.id });
    }

    if (req.method === 'POST' && p === '/api/render') {
      const b = await readJson(req);
      const video = uploadPath(b.video);
      const song = uploadPath(b.song);
      const tpl = catalog().find((t) => t.id === b.template);
      if (!tpl) throw new Error('pick a template');
      const base = safeName(path.parse(video).name).replace(/\s+/g, '-').slice(0, 40);
      const outName = `${base}-${tpl.id}-${Date.now().toString(36)}.mp4`;
      const j = startJob('render', async (job) => {
        await makeEdit({
          video,
          song,
          start: +b.start,
          end: +b.end,
          template: tpl.id,
          out: path.join(OUT, outName),
          words: b.words || undefined,
          lyrics: b.lyrics || undefined,
          artist: b.artist || undefined,
          title: b.title || undefined,
          lang: b.lang || undefined,
          hook: b.hook || undefined,
          size: b.size || undefined,
          frame: b.frame || undefined,
          videoStart: b.videoStart || 0,
          sideways: !!b.sideways,
          onLog: (l) => job.log.push(l),
          onProgress: (x) => (job.progress = x),
        });
        return { url: `/out/${outName}`, name: outName };
      });
      return send(res, 200, { job: j.id });
    }

    if (req.method === 'GET' && p.startsWith('/api/job/')) {
      const j = jobs.get(p.split('/')[3]);
      if (!j) return send(res, 404, { error: 'no such job' });
      return send(res, 200, j);
    }

    send(res, 404, { error: 'not found' });
  } catch (e) {
    send(res, 400, { error: e.message });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${PORT}`;
  console.log(`Versecraft is running at ${url}  (Ctrl+C to stop)`);
  if (!process.env.VERSECRAFT_NO_OPEN) {
    const cmd = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
    try {
      spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true }).on('error', () => undefined).unref();
    } catch {
      /* no browser to open; the url is printed */
    }
  }
});
