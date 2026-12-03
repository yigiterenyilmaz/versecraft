// "Sign in with YouTube": YouTube sometimes asks for a signed-in account before it gives a song out.
// A separate Chrome / Edge window with a profile of its own (never the person's everyday profile) opens Google's
// sign-in leading to YouTube. Once the person is signed in there, the YouTube and Google cookies are read from that
// window through its DevTools port and written as a cookies.txt that yt-dlp uses; the window then closes.
// Everything stays on this computer, in the Versecraft cache. The profile keeps the sign-in, so taking fresh
// cookies later is the same click and a few seconds.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { CACHE } from './core.mjs';

export const COOKIES = path.join(CACHE, 'youtube-cookies.txt');
const PROFILE = path.join(CACHE, 'youtube-profile');

const which = (cmd) => {
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.split(/\r?\n/)[0].trim() : null;
};
const browser = () => {
  const local = process.env.LOCALAPPDATA || '';
  const list = {
    win32: [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    ],
    darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Chromium.app/Contents/MacOS/Chromium'],
  }[process.platform];
  return (list || []).find((f) => fs.existsSync(f)) || ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'].map(which).find(Boolean) || null;
};

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const cdp = (wsUrl, method, params = {}) =>
  new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const t = setTimeout(() => {
      try { ws.close(); } catch {}
      reject(new Error('the sign-in window did not answer'));
    }, 10000);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params }));
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id !== 1) return;
      clearTimeout(t);
      try { ws.close(); } catch {}
      m.error ? reject(new Error(m.error.message)) : resolve(m.result);
    };
    ws.onerror = () => {
      clearTimeout(t);
      reject(new Error('could not reach the sign-in window'));
    };
  });
const netscape = (list) =>
  '# Netscape HTTP Cookie File\n' +
  list.map((c) => [c.domain, c.domain.startsWith('.') ? 'TRUE' : 'FALSE', c.path || '/', c.secure ? 'TRUE' : 'FALSE', c.expires > 0 ? Math.round(c.expires) : 0, c.name, c.value].join('\t')).join('\n') +
  '\n';

/** state of the sign-in, for the web UI */
export const login = { state: fs.existsSync(COOKIES) ? 'signed-in' : 'signed-out', error: '' };

export const signOut = () => {
  fs.rmSync(COOKIES, { force: true });
  fs.rmSync(PROFILE, { recursive: true, force: true });
  Object.assign(login, { state: 'signed-out', error: '' });
};

/** open the sign-in window and wait (up to 15 minutes) until the person has signed in on YouTube */
export const signIn = async () => {
  if (login.state === 'waiting') return;
  const exe = browser();
  if (!exe) return Object.assign(login, { state: 'error', error: 'Chrome or Edge was not found on this computer.' });
  if (typeof WebSocket === 'undefined') return Object.assign(login, { state: 'error', error: 'This needs Node 22 or newer.' });
  const port = 9400 + Math.floor(Math.random() * 400);
  Object.assign(login, { state: 'waiting', error: '' });
  spawn(
    exe,
    [`--remote-debugging-port=${port}`, `--user-data-dir=${PROFILE}`, '--no-first-run', '--no-default-browser-check', '--new-window',
      'https://accounts.google.com/ServiceLogin?service=youtube&continue=' + encodeURIComponent('https://www.youtube.com/')],
    { detached: true, stdio: 'ignore' },
  ).unref();
  let seen = false;
  let misses = 0;
  try {
    for (const end = Date.now() + 15 * 60000; Date.now() < end; ) {
      await pause(2500);
      let ver = null;
      try {
        ver = await (await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(3000) })).json();
      } catch {}
      if (!ver) {
        if (seen && ++misses >= 3) throw new Error('The sign-in window was closed before the sign-in was finished.');
        continue;
      }
      seen = true;
      misses = 0;
      const all = (await cdp(ver.webSocketDebuggerUrl, 'Storage.getCookies')).cookies || [];
      const mine = all.filter((c) => /(^|\.)(youtube|google)\.com$/.test(String(c.domain).replace(/^\./, '')));
      // signed in on YouTube: its own login cookie and Google's session ones are there
      if (mine.some((c) => c.name === 'LOGIN_INFO') && mine.some((c) => /SAPISID$/.test(c.name))) {
        fs.mkdirSync(path.dirname(COOKIES), { recursive: true });
        fs.writeFileSync(COOKIES, netscape(mine), { mode: 0o600 });
        try { await cdp(ver.webSocketDebuggerUrl, 'Browser.close'); } catch {}
        return Object.assign(login, { state: 'signed-in', error: '' });
      }
    }
    throw new Error('No sign-in within 15 minutes.');
  } catch (e) {
    Object.assign(login, { state: fs.existsSync(COOKIES) ? 'signed-in' : 'error', error: String(e.message || e).slice(0, 200) });
  }
};
