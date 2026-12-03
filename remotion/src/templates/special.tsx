import React from 'react';
import { AbsoluteFill, useVideoConfig } from 'remotion';
import { measureText } from '@remotion/layout-utils';
import { Grain, WornDefs } from '../engine/fx';
import { useFonts } from '../engine/fonts';
import { allWords, currentPhrase, currentWord, lower, phrases, prog, rnd, upper, useTime } from '../engine/lyrics';
import { InRegion, Stage, useRegion, useUnit } from '../engine/Stage';
import type { EditProps, WordRef } from '../engine/types';
import type { Template } from './types';

/* ------------------------------------------------------------------ 30 book page */

type Placed = WordRef & { x: number; y: number; w: number; script: boolean };

const BookPage: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['ebGaramond', 'caveat']);
  const t = useTime();
  const u = useUnit();
  // the whole frame (this runs outside the Stage, where there is no picture region yet)
  const { width: VW, height: VH } = useVideoConfig();
  const r = { x: 0, y: 0, w: VW, h: VH };
  const ly = props.lyrics;
  const words = React.useMemo(() => allWords(ly), [ly]);
  // as in the reference the camera is right on the paper: one word fills most of the width
  const FS = Math.min(r.w * 0.36, r.h * 0.5);
  const lineH = FS * 1.32;
  const pageW = FS * 14;

  // typeset every word of the clip on one big page, so the camera can travel to it
  const placed = React.useMemo<Placed[]>(() => {
    if (!ready) return [];
    const out: Placed[] = [];
    const space = measureText({ text: ' ', fontFamily: f.ebGaramond, fontSize: FS, fontWeight: '400' }).width;
    let x = 0;
    let y = 0;
    words.forEach((w, i) => {
      const script = w.emph === 2 && rnd('s' + i) < 0.5;
      const ww = measureText({ text: w.text, fontFamily: script ? f.caveat : f.ebGaramond, fontSize: script ? FS * 1.15 : FS, fontWeight: script ? '500' : '400' }).width;
      if (x > 0 && (x + ww > pageW || (w.first && x > pageW * 0.55))) {
        x = 0;
        y += lineH;
      }
      out.push({ ...w, x, y, w: ww, script });
      x += ww + space * 1.1;
    });
    return out;
  }, [ready, words, f, FS, lineH, pageW]);

  const sung = ready ? currentWord(placed, t, 0.35) : null;
  const cur = ready ? sung ?? placed.filter((w) => w.start <= t).pop() ?? placed[0] : null;
  // between sung words the picture cuts in (the reference intercuts close-ups of the singer)
  const onPage = !!sung || !props.video?.src;
  const camX = cur ? cur.x + cur.w / 2 : 0;
  const camY = cur ? cur.y + FS * 0.55 : 0;
  const zoom = cur ? 1 + 0.05 * prog(t, cur.start, cur.start + 2.5) : 1;
  const drawn = cur ? prog(t, cur.start, cur.start + 0.28) : 0;

  return (
    <Stage props={props} frame="full" bg="#F3F0E8" grade="grayscale(1) contrast(1.15)">
      {onPage ? <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, #F7F4EC 0%, #EDE8DC 70%, #DCD5C6 100%)' }} /> : null}
      {cur && onPage ? (
        <div
          style={{
            position: 'absolute',
            left: r.x + r.w / 2,
            top: r.y + r.h * 0.45,
            transform: `scale(${zoom}) translate(${-camX}px, ${-camY}px)`,
            transformOrigin: '0 0',
          }}
        >
          {placed.map((w) => (
            <div
              key={w.global}
              style={{
                position: 'absolute',
                left: w.x,
                top: w.y + (w.script ? -FS * 0.05 : 0),
                fontFamily: w.script ? f.caveat : f.ebGaramond,
                fontWeight: w.script ? 500 : 400,
                fontSize: w.script ? FS * 1.15 : FS,
                lineHeight: 1.1,
                color: '#151515',
                whiteSpace: 'nowrap',
                filter: 'blur(0.35px)',
              }}
            >
              {w.text}
            </div>
          ))}
          <PenMark w={cur} fs={FS} k={drawn} ellipse={cur.emph >= 1 || cur.text.length <= 3} />
        </div>
      ) : null}
      {onPage ? <Grain opacity={0.22} scale={1.1} blend="multiply" /> : null}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 60%, rgba(60,50,30,.18) 100%)' }} />
    </Stage>
  );
};

/** a hand-drawn ballpoint ellipse or underline around the current word, drawn in over k = 0..1 */
const PenMark: React.FC<{ w: Placed; fs: number; k: number; ellipse: boolean }> = ({ w, fs, k, ellipse }) => {
  const pad = fs * 0.35;
  const cx = w.x + w.w / 2;
  const cy = w.y + fs * 0.62;
  const rx = w.w / 2 + pad;
  const ry = fs * 0.62;
  const j = (n: string, a: number) => rnd(w.global + n, -a, a);
  let d: string;
  if (ellipse) {
    const pts: string[] = [];
    const turns = 1.12;
    const N = 60;
    for (let i = 0; i <= N; i++) {
      const a = -Math.PI * 0.85 + (i / N) * Math.PI * 2 * turns;
      const grow = 1 + (i / N) * 0.06;
      pts.push(`${(cx + Math.cos(a) * rx * grow + j('x' + i, 1.5)).toFixed(1)},${(cy + Math.sin(a) * ry * grow + j('y' + i, 1.5)).toFixed(1)}`);
    }
    d = 'M' + pts.join(' L');
  } else {
    const y = w.y + fs * 1.18;
    d = `M${w.x - pad * 0.3},${y + j('a', 4)} Q${cx},${y + fs * 0.09 + j('b', 4)} ${w.x + w.w + pad * 0.3},${y - fs * 0.04 + j('c', 4)}`;
  }
  const len = ellipse ? Math.PI * 2 * Math.max(rx, ry) * 1.2 : w.w * 1.3;
  return (
    <svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} width={1} height={1}>
      <path d={d} fill="none" stroke="#1E1E22" strokeWidth={fs * 0.035} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - k)} opacity={0.9} />
    </svg>
  );
};

/* ------------------------------------------------------------------ 36 fit-width */

const FitWidth: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['openSans', 'barlowCondensed']);
  const t = useTime();
  const u = useUnit();
  const r = useRegion();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 12, maxChars: 60 }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  const glow = '0 0 2px #0b0b55, 0 0 6px #1d2bff, 0 0 14px rgba(40,40,200,.85)';
  if (!p) return <Stage props={props} frame="full" />;
  const vis = p.words.filter((w) => t >= w.start - 0.02);
  if (p.loud < -0.4) {
    // quiet lines become a plain two-row subtitle near the bottom
    return (
      <Stage props={props} frame="full">
        <InRegion y={0.78} w={0.8}>
          <div style={{ fontFamily: f.barlowCondensed, fontWeight: 500, fontSize: 44 * u, color: '#fff', textAlign: 'center', textShadow: glow, lineHeight: 1.05 }}>
            {vis.map((w) => w.text).join(' ')}
          </div>
        </InRegion>
      </Stage>
    );
  }
  // pair words into rows; every row is scaled to the same width, so strong words come out big, small words small
  const rows: WordRef[][] = [];
  p.words.forEach((w) => {
    const cur = rows[rows.length - 1];
    if (!cur || cur.length >= 2 || w.text.length > 7 || cur[0].text.length > 7) rows.push([w]);
    else cur.push(w);
  });
  const W = r.w * 0.6;
  const weightOf = (w: WordRef) => (w.emph >= 1 || w.score > 0.3 ? 1 : 0.42);
  return (
    <Stage props={props} frame="full">
      <div style={{ position: 'absolute', left: r.x + (r.w - W) / 2, top: r.y + r.h * 0.12, width: W, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {rows.map((row, ri) => {
          if (!row.some((w) => t >= w.start - 0.02)) return null;
          const m = row.map((w) => measureText({ text: w.text, fontFamily: f.openSans, fontSize: 100, fontWeight: w.emph >= 1 ? '600' : '400' }).width * weightOf(w));
          const k = W / Math.max(1, m.reduce((a, b) => a + b, 0) + 12 * (row.length - 1));
          return (
            <div key={ri} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 10, lineHeight: 0.92 }}>
              {row.map((w) => (
                <span
                  key={w.global}
                  style={{
                    fontFamily: f.openSans,
                    fontWeight: w.emph >= 1 ? 600 : 400,
                    fontSize: Math.min(260 * u, 100 * k * weightOf(w)),
                    color: '#fff',
                    textShadow: glow,
                    visibility: t >= w.start - 0.02 ? 'visible' : 'hidden',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {w.text}
                </span>
              ))}
            </div>
          );
        })}
      </div>
    </Stage>
  );
};

/* ------------------------------------------------------------------ 37 red giant */

const RedGiant: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['archivoBlack', 'caveatBrush']);
  const t = useTime();
  const u = useUnit();
  const r = useRegion();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 3, maxChars: 18, gap: 0.4 }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  if (!p) return <Stage props={props} frame="full" />;
  const giant = p.words.filter((w) => w.emph >= 1 && t >= w.start - 0.02).pop();
  let body: React.ReactNode;
  if (giant) {
    const text = upper(giant.text.replace(/[.,!?]+$/, ''), ly.lang);
    const w100 = measureText({ text, fontFamily: f.archivoBlack, fontSize: 100, fontWeight: '400' }).width;
    const size = Math.min(r.h * 0.2, (100 * r.w * 1.02) / Math.max(1, w100));
    const k = prog(t, giant.start, giant.start + 1.6);
    const rest = p.words.filter((w) => w.global > giant.global && t >= w.start - 0.02).map((w) => w.text).join(' ');
    body = (
      <>
        <InRegion y={0.5} w={1.3}>
          <div style={{ fontFamily: f.archivoBlack, fontSize: size, color: '#B3121F', opacity: 0.92, lineHeight: 1, whiteSpace: 'nowrap', transform: `scale(${1 + 0.12 * k})`, filter: 'url(#worn)' }}>{text}</div>
        </InRegion>
        <InRegion y={0.49} w={0.9}>
          <div style={{ fontFamily: f.caveatBrush, fontSize: 72 * u, color: '#FFFFFF', lineHeight: 1, textShadow: '0 2px 8px rgba(0,0,0,.4)' }}>{lower(rest || giant.text, ly.lang)}</div>
        </InRegion>
      </>
    );
  } else {
    const vis = p.words.filter((w) => t >= w.start - 0.02);
    body = (
      <InRegion y={0.5} w={0.9}>
        <div style={{ fontFamily: f.archivoBlack, fontSize: 74 * u, color: 'rgba(235,235,235,.62)', lineHeight: 1, textAlign: 'center', letterSpacing: '-0.01em' }}>
          {upper(vis.map((w) => w.text).join(' '), ly.lang)}
        </div>
      </InRegion>
    );
  }
  return (
    <Stage props={props} frame="full">
      <WornDefs amount={3} />
      {body}
    </Stage>
  );
};

export const specialTemplates: Template[] = [
  {
    id: '30-book-page',
    name: 'Book page',
    description: 'The lyrics are printed on a paper page; the camera sits right on the word being sung while a ballpoint circles or underlines it, and the black-and-white picture cuts in between words.',
    timing: 'the camera follows the word being sung; strong words get a circle, others an underline; some of the strongest are handwritten',
    frame: 'full', restyles: true,
    component: BookPage,
  },
  {
    id: '36-fit-width-glow',
    name: 'Fit-width glow',
    description: 'White words with a deep-blue glow stack in rows that all share one width, so strong words come out huge and small words tiny.',
    timing: 'word by word; size comes from how stressed each word is; quiet lines drop to a subtitle',
    frame: 'full',
    component: FitWidth,
  },
  {
    id: '37-red-giant',
    name: 'Red giant',
    description: 'Grey heavy capitals in short groups; the stressed word fills the screen in worn red with a small handwritten word on top.',
    timing: 'short groups; the strongest word of each line becomes the giant red word',
    frame: 'full',
    component: RedGiant,
  },
];
