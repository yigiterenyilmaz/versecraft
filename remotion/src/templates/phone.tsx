/* 47 — Control Center: a phone's control panel sits on the left of a landscape shot and shows the song that is
 * playing (the person's own song: title, artist and cover); it opens into the now-playing card, the picture whips
 * away and the words carry on alone. Measured on the 1916x1078 reference frame (shares of the frame):
 *  - the panel is a 4-column grid of frosted tiles, a cell 0.111 of the short side (120 px), starting at
 *    x 0.031 / y 0.075: connectivity 2x2, media 2x2, rotation lock and sound circles, brightness and volume
 *    capsules (1x2), focus pill (2x1), then rows of round buttons (mirroring, record, timer, torch / remote,
 *    battery, calculator, camera / accessibility), the whole panel turned slightly in depth
 *  - ~1.2 s before the switch the media tile opens into the now-playing card (x 0.047-0.266, y 0.055-0.93):
 *    big cover, title, artist, progress bar with times, controls, volume, AirPlay
 *  - the switch (0.45 of the clip, between 3.5 and 7 s) is a 0.4 s whip blur, then the panel is gone
 *  - words: Anton capitals, white. With the panel: one word at a time centred at x 0.805, cap height 0.31 of the
 *    height, centre at y 0.37, allowed to run off the edge (PRETTY). After it: centred, cap 0.25 of the height
 *    for one word; quick words ride together (GETS IN THE), up to 0.55 of the width, centre at y 0.55 */
import React from 'react';
import { measureText } from '@remotion/layout-utils';
import { Img } from 'remotion';
import { useFonts } from '../engine/fonts';
import { allWords, prog, upper, useTime } from '../engine/lyrics';
import { Stage, useRegion } from '../engine/Stage';
import type { EditProps, WordRef } from '../engine/types';
import type { Template } from './types';

const glass: React.CSSProperties = {
  position: 'absolute',
  background: 'rgba(38,38,44,.38)',
  backdropFilter: 'blur(18px) saturate(1.5)',
  WebkitBackdropFilter: 'blur(18px) saturate(1.5)',
  border: '1px solid rgba(255,255,255,.16)',
  boxShadow: '0 8px 30px rgba(0,0,0,.25), inset 0 1px 0 rgba(255,255,255,.12)',
  overflow: 'hidden',
};

/* small line icons, drawn on a 24-unit grid */
const P: Record<string, string> = {
  plane: 'M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z',
  wifi: 'M12 20.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM7.8 15.3a6 6 0 0 1 8.4 0l1.4-1.4a8 8 0 0 0-11.2 0zM4.9 12.4a10 10 0 0 1 14.2 0l1.4-1.4a12 12 0 0 0-17 0z',
  bt: 'M7 7l10 10-5 4V3l5 4L7 17',
  cell: 'M4 18h2v-3H4zm5 0h2v-6H9zm5 0h2V9h-2zm5 0h2V5h-2z',
  lock: 'M12 5a7 7 0 1 0 7 7h-2a5 5 0 1 1-5-5V5zm-2 8h4v-3a2 2 0 0 0-4 0z',
  wave: 'M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z',
  mirror: 'M4 5h16v10h-4M8 15H4V5M9 19h6l-3-4z',
  timer: 'M12 7v5l3 2M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM10 2h4',
  torch: 'M8 3h8v4l-2 3v11h-4V10L8 7z',
  remote: 'M8 3h8v18H8zM12 7a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
  battery: 'M3 8h15v8H3zM20 11v2',
  calc: 'M6 3h12v18H6zM8 6h8v3H8zM8 12h2v2H8zm3 0h2v2h-2zm3 0h2v2h-2zM8 16h2v2H8zm3 0h2v2h-2zm3 0h2v2h-2z',
  camera: 'M4 7h4l2-2h4l2 2h4v12H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  access: 'M12 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM5 9l7 1 7-1M12 10v5l-3 6M12 15l3 6',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  speaker: 'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6',
  prev: 'M11 6v12L3 12zM20 6v12l-8-6z',
  next: 'M4 6v12l8-6zM13 6v12l8-6z',
  play: 'M7 4v16l13-8z',
  pause: 'M6 4h4v16H6zm8 0h4v16h-4z',
  star: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
  airplay: 'M5 17H3V5h18v12h-2M8 21h8l-4-5z',
};
const Ico: React.FC<{ d: string; size: number; color?: string; fill?: boolean }> = ({ d, size, color = '#fff', fill }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: 'block' }}>
    <path d={P[d]} fill={fill ? color : 'none'} stroke={fill ? 'none' : color} strokeWidth={fill ? 0 : 1.8} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

type Song = NonNullable<NonNullable<EditProps['options']>['song']>;
const Cover: React.FC<{ song: Song; size: number; radius: number }> = ({ song, size, radius }) =>
  song.cover ? (
    <Img src={song.cover} style={{ width: size, height: size, borderRadius: radius, objectFit: 'cover', display: 'block' }} />
  ) : (
    // no picture with the song: a colour square with its first letter
    <div style={{ width: size, height: size, borderRadius: radius, background: 'linear-gradient(135deg,#ff3b5c,#7a2cff)', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700, fontSize: size * 0.45, fontFamily: 'system-ui' }}>
      {(song.title || '♪').slice(0, 1).toUpperCase()}
    </div>
  );
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const ControlCenter: React.FC<{ c: number; x0: number; y0: number; song: Song; t: number; open: number; ui: string }> = ({ c, x0, y0, song, t, open, ui }) => {
  const g = c * 0.12; // gap between tiles
  const cell = (col: number, row: number, w = 1, h = 1, round = false): React.CSSProperties => ({
    ...glass,
    left: x0 + col * c,
    top: y0 + row * c,
    width: w * c - g,
    height: h * c - g,
    borderRadius: round && w === h ? '50%' : Math.min(w, h) * c * 0.32,
  });
  const circle = (d: string, bg?: string, color?: string, fill = false) => (
    <div style={{ width: c * 0.5, height: c * 0.5, borderRadius: '50%', background: bg ?? 'rgba(255,255,255,.14)', display: 'grid', placeItems: 'center' }}>
      <Ico d={d} size={c * 0.3} color={color} fill={fill} />
    </div>
  );
  const center: React.CSSProperties = { display: 'grid', placeItems: 'center' };
  const fs = c * 0.11;
  const slider = (d: string, level: number): React.ReactNode => (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${level * 100}%`, background: 'rgba(255,255,255,.92)' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: c * 0.14, display: 'grid', placeItems: 'center' }}>
        <Ico d={d} size={c * 0.26} color="#6b6b70" />
      </div>
    </>
  );
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: 1 - open, fontFamily: ui }}>
      {/* connectivity */}
      <div style={{ ...cell(0, 0, 2, 2), display: 'grid', gridTemplateColumns: '1fr 1fr', placeItems: 'center', padding: c * 0.16 }}>
        {circle('plane', 'rgba(255,255,255,.16)')}
        {circle('cell', 'rgba(255,255,255,.16)')}
        {circle('wifi', '#0A84FF', '#fff', true)}
        {circle('bt', '#0A84FF')}
      </div>
      {/* media */}
      <div style={{ ...cell(2, 0, 2, 2), padding: c * 0.16, color: '#fff' }}>
        <div style={{ display: 'flex', gap: c * 0.1, alignItems: 'center' }}>
          <Cover song={song} size={c * 0.42} radius={c * 0.08} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: fs, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: c * 0.95 }}>{song.title}</div>
            <div style={{ fontSize: fs, opacity: 0.6, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: c * 0.95 }}>{song.artist}</div>
          </div>
        </div>
        <div style={{ position: 'absolute', left: c * 0.16, right: c * 0.16, bottom: c * 0.3, display: 'flex', justifyContent: 'space-around', alignItems: 'center' }}>
          <Ico d="prev" size={c * 0.22} fill />
          <Ico d={Math.floor(t * 0) === 0 ? 'pause' : 'play'} size={c * 0.26} fill />
          <Ico d="next" size={c * 0.22} fill />
        </div>
      </div>
      <div style={{ ...cell(0, 2, 1, 1, true), ...center }}><Ico d="lock" size={c * 0.42} /></div>
      <div style={{ ...cell(1, 2, 1, 1, true), ...center }}><Ico d="wave" size={c * 0.42} /></div>
      <div style={{ ...cell(2, 2, 1, 2), borderRadius: c * 0.3 }}>{slider('sun', 0.62)}</div>
      <div style={{ ...cell(3, 2, 1, 2), borderRadius: c * 0.3 }}>{slider('speaker', 0.48)}</div>
      <div style={{ ...cell(0, 3, 2, 1), display: 'flex', alignItems: 'center', gap: c * 0.1, paddingLeft: c * 0.16, color: '#fff', fontSize: fs * 1.05 }}>
        <div style={{ width: c * 0.5, height: c * 0.5, borderRadius: '50%', background: 'rgba(255,255,255,.16)', display: 'grid', placeItems: 'center' }}><Ico d="moon" size={c * 0.3} fill /></div>
        <span>Focus</span>
      </div>
      <div style={{ ...cell(0, 4, 1, 1, true), ...center }}><Ico d="mirror" size={c * 0.42} /></div>
      <div style={{ ...cell(1, 4, 1, 1, true), ...center }}>
        <div style={{ width: c * 0.46, height: c * 0.46, borderRadius: '50%', border: `${c * 0.05}px solid #fff`, display: 'grid', placeItems: 'center' }}>
          <div style={{ width: c * 0.24, height: c * 0.24, borderRadius: '50%', background: '#FF3B30' }} />
        </div>
      </div>
      <div style={{ ...cell(2, 4, 1, 1, true), ...center }}><Ico d="timer" size={c * 0.42} /></div>
      <div style={{ ...cell(3, 4, 1, 1, true), ...center }}><Ico d="torch" size={c * 0.42} /></div>
      <div style={{ ...cell(0, 5, 1, 1, true), ...center }}><Ico d="remote" size={c * 0.42} /></div>
      <div style={{ ...cell(1, 5, 1, 1, true), ...center }}><Ico d="battery" size={c * 0.42} /></div>
      <div style={{ ...cell(2, 5, 1, 1, true), ...center }}><Ico d="calc" size={c * 0.42} /></div>
      <div style={{ ...cell(3, 5, 1, 1, true), ...center }}><Ico d="camera" size={c * 0.42} /></div>
      <div style={{ ...cell(0, 6, 1, 1, true), ...center }}><Ico d="access" size={c * 0.42} /></div>
    </div>
  );
};

const NowPlaying: React.FC<{ c: number; x0: number; y0: number; song: Song; t: number; open: number; ui: string }> = ({ c, x0, y0, song, t, open, ui }) => {
  const w = c * 4 - c * 0.12;
  const h = c * 7.6;
  const pad = c * 0.3;
  const at = (song.at ?? 0) + t;
  const len = Math.max(at + 1, song.length ?? at + 60);
  const fs = c * 0.15;
  return (
    <div
      style={{
        ...glass, left: x0, top: y0, width: w, height: h, borderRadius: c * 0.5, background: 'rgba(120,120,130,.42)', padding: pad, color: '#fff', fontFamily: ui,
        opacity: open, transform: `scale(${0.9 + 0.1 * open})`, transformOrigin: '75% 15%',
      }}
    >
      <Cover song={song} size={w - pad * 2} radius={c * 0.14} />
      <div style={{ marginTop: c * 0.3, fontSize: fs * 1.15, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{song.title}</div>
      <div style={{ fontSize: fs, opacity: 0.65, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{song.artist}</div>
      <div style={{ marginTop: c * 0.22, height: c * 0.05, borderRadius: c, background: 'rgba(255,255,255,.3)', overflow: 'hidden' }}>
        <div style={{ width: `${(at / len) * 100}%`, height: '100%', background: 'rgba(255,255,255,.9)' }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: fs * 0.7, opacity: 0.6, marginTop: c * 0.06 }}>
        <span>{mmss(at)}</span>
        <span>-{mmss(len - at)}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: c * 0.25, padding: `0 ${c * 0.05}px` }}>
        <Ico d="star" size={c * 0.26} />
        <Ico d="prev" size={c * 0.36} fill />
        <Ico d="pause" size={c * 0.42} fill />
        <Ico d="next" size={c * 0.36} fill />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: c * 0.12, marginTop: c * 0.3 }}>
        <Ico d="speaker" size={c * 0.2} color="rgba(255,255,255,.6)" />
        <div style={{ flex: 1, height: c * 0.05, borderRadius: c, background: 'rgba(255,255,255,.3)' }}>
          <div style={{ width: '55%', height: '100%', borderRadius: c, background: 'rgba(255,255,255,.9)' }} />
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: c * 0.06, marginTop: c * 0.22, fontSize: fs * 0.7, opacity: 0.7 }}>
        <Ico d="airplay" size={c * 0.18} />
        <span>AirPlay</span>
      </div>
    </div>
  );
};

/** words: one at a time, but quick words ride together (up to three) */
const groupsOf = (ws: WordRef[]) => {
  const gs: WordRef[][] = [];
  ws.forEach((w) => {
    const g = gs[gs.length - 1];
    const prev = g?.[g.length - 1];
    const quick = (x: WordRef) => x.end - x.start < 0.28;
    if (g && g.length < 3 && prev && w.line === prev.line && w.start - prev.end < 0.15 && quick(w) && quick(prev)) g.push(w);
    else gs.push([w]);
  });
  return gs;
};

const PhoneDeck: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['anton', 'inter']);
  const t = useTime();
  const ly = props.lyrics;
  const groups = React.useMemo(() => groupsOf(allWords(ly)), [ly]);
  const dur = ly.duration;
  const switchAt = Math.max(3.5, Math.min(7, dur * 0.45));
  const openAt = switchAt - 1.2;
  const whip = prog(t, switchAt - 0.15, switchAt + 0.25);
  const blur = Math.sin(Math.PI * whip) * 26;
  const song: Song = { title: props.options?.song?.title || 'Untitled', artist: props.options?.song?.artist || '', cover: props.options?.song?.cover, at: props.options?.song?.at, length: props.options?.song?.length };
  // the group being sung (kept until the next one, or half a second after its last word)
  let cur: WordRef[] | null = null;
  for (let k = groups.length - 1; k >= 0; k--) {
    if (t >= groups[k][0].start - 0.02) {
      const g = groups[k];
      const until = groups[k + 1] ? groups[k + 1][0].start : g[g.length - 1].end + 0.6;
      cur = t < until ? g : null;
      break;
    }
  }
  return (
    <Stage props={props} frame="full" grade={blur > 0.2 ? `blur(${blur}px)` : undefined}>
      {ready ? <DeckBody t={t} cur={cur} song={song} f={f} lang={ly.lang} switchAt={switchAt} openAt={openAt} blur={blur} /> : null}
    </Stage>
  );
};
const DeckBody: React.FC<{ t: number; cur: WordRef[] | null; song: Song; f: Record<string, string>; lang?: string; switchAt: number; openAt: number; blur: number }> = ({ t, cur, song, f, lang, switchAt, openAt, blur }) => {
  const r = useRegion();
  const c = Math.min(r.w, r.h) * 0.111;
  const x0 = r.x + r.w * 0.031;
  const y0 = r.y + r.h * 0.075;
  const panel = t < switchAt;
  const open = prog(t, openAt, openAt + 0.3);
  let words: React.ReactNode = null;
  if (cur) {
    const vis = cur.filter((w) => t >= w.start - 0.02);
    const text = upper(vis.map((w) => w.text.replace(/[.,!?;:…"]+/g, '')).join(' '), lang);
    const capK = 0.86; // Anton cap height / font size (measured on the render)
    let fs: number;
    let cx: number;
    let cy: number;
    if (panel) {
      fs = (r.h * 0.31) / capK;
      cx = r.x + r.w * 0.805;
      cy = r.y + r.h * 0.37;
    } else {
      fs = (r.h * 0.25) / capK;
      const wd = measureText({ text, fontFamily: f.anton, fontSize: fs, fontWeight: '400' }).width;
      if (cur.length > 1 && wd > r.w * 0.55) fs *= (r.w * 0.55) / wd;
      if (wd > r.w * 0.92) fs *= (r.w * 0.92) / wd;
      cx = r.x + r.w * 0.5;
      cy = r.y + r.h * 0.55;
    }
    words = (
      <div style={{ position: 'absolute', left: cx, top: cy, transform: 'translate(-50%,-50%)', fontFamily: f.anton, fontSize: fs, lineHeight: 1, color: '#FFFFFF', whiteSpace: 'nowrap', textShadow: '0 4px 24px rgba(0,0,0,.25)', filter: blur > 0.2 ? `blur(${blur * 0.6}px)` : undefined }}>
        {text}
      </div>
    );
  }
  return (
    <>
      {panel ? (
        <div style={{ position: 'absolute', inset: 0, transform: 'perspective(1400px) rotateY(16deg) scaleY(1.12)', transformOrigin: `${x0}px ${y0}px`, filter: blur > 0.2 ? `blur(${blur}px)` : undefined }}>
          {open < 1 ? <ControlCenter c={c} x0={x0} y0={y0} song={song} t={t} open={open} ui={f.inter} /> : null}
          {open > 0 ? <NowPlaying c={c} x0={r.x + r.w * 0.047 - (x0 - (r.x + r.w * 0.047)) * 0} y0={r.y + r.h * 0.055} song={song} t={t} open={open} ui={f.inter} /> : null}
        </div>
      ) : null}
      {words}
    </>
  );
};

export const phoneTemplates: Template[] = [
  {
    id: '47-control-center',
    name: 'Control Center',
    description: "A phone's control panel on the left shows your song (cover, title, artist), opens into the now-playing card, then whips away; big white condensed words land one at a time beside it and in the middle after.",
    timing: 'one word at a time (quick words ride together); the panel leaves a little before the middle of the clip',
    frame: 'full',
    component: PhoneDeck,
  },
];
