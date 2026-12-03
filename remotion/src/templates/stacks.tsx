import React from 'react';
import { measureText } from '@remotion/layout-utils';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { type FontKey, useFonts } from '../engine/fonts';
import { currentPhrase, phrases, prog, upper, useTime, type Phrase } from '../engine/lyrics';
import { InRegion, Stage, useRegion, useUnit, type Region } from '../engine/Stage';
import type { EditProps, WordRef } from '../engine/types';
import type { Template } from './types';

const shownWords = <T extends { start: number }>(ws: T[], t: number) => ws.filter((w) => t >= w.start - 0.02);

/** 05 — cream serif stack; every stressed word gets its own display face and flickers into it */
const CYCLE: { font: FontKey; color: string; upper?: boolean; weight?: number }[] = [
  { font: 'oswald', color: '#FFFFFF', weight: 700 },
  { font: 'silkscreen', color: '#F5D90A', upper: true, weight: 700 },
  { font: 'spaceMono', color: '#FFFFFF', upper: true, weight: 700 },
  { font: 'bodoni', color: '#F6EBC8', upper: true, weight: 700 },
];
const FontCycle: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['dmSerif', ...CYCLE.map((c) => c.font)]);
  const t = useTime();
  const u = useUnit();
  const frame = useCurrentFrame();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 5, maxChars: 24 }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  const emphOrder = React.useMemo(() => {
    const m = new Map<number, number>();
    let n = 0;
    ps.forEach((ph) => ph.words.forEach((w) => w.emph >= 1 && m.set(w.global, n++)));
    return m;
  }, [ly, ps]);
  return (
    <Stage props={props} frame="full">
      {p ? (
        <InRegion x={p.i % 2 ? 0.6 : 0.42} y={0.3} w={0.5}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 0.92 }}>
            {shownWords(p.words, t).map((w, k) => {
              const ci = emphOrder.get(w.global);
              if (ci === undefined || w.emph < 1) {
                return (
                  <span key={w.global} style={{ fontFamily: f.dmSerif, fontSize: (k === 0 ? 84 : 58) * u, color: '#F6EBC8', textShadow: '0 2px 10px rgba(0,0,0,.3)', marginLeft: `${(k % 3) * 0.35}em` }}>
                    {w.text}
                  </span>
                );
              }
              // flicker between this word's face and the next one while it starts
              const flick = t < w.start + Math.max(0.25, (w.end - w.start) * 0.4) && Math.floor(frame / 3) % 2 === 1;
              const c = CYCLE[(ci + (flick ? 1 : 0)) % CYCLE.length];
              return (
                <span key={w.global} style={{ fontFamily: f[c.font], fontWeight: c.weight, fontSize: 76 * u, color: c.color, marginLeft: '0.3em', textShadow: '0 2px 12px rgba(0,0,0,.3)' }}>
                  {c.upper ? upper(w.text, ly.lang) : w.text}
                </span>
              );
            })}
          </div>
        </InRegion>
      ) : null}
    </Stage>
  );
};

/** 06 — bubbly pink lines bent into waves; the stressed word strobes in */
const PinkArc: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['fredoka']);
  const t = useTime();
  const u = useUnit();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 8, maxChars: 40 }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  if (!p) return <Stage props={props} frame="full" />;
  const vis = shownWords(p.words, t);
  const rows: (typeof vis)[] = [];
  vis.forEach((w) => {
    const cur = rows[rows.length - 1];
    if (!cur || cur.length >= 2 || cur.reduce((s, x) => s + x.text.length, 0) + w.text.length > 12) rows.push([w]);
    else cur.push(w);
  });
  return (
    <Stage props={props} frame="full">
      <InRegion x={0.5} y={p.i % 2 ? 0.24 : 0.16} w={0.9}>
        {rows.map((row, ri) => {
          const text = row
            .filter((w) => !(w.emph >= 1 && t < w.start + 0.7 && Math.floor(t * 8) % 2 === 1))
            .map((w, j) => (j === 0 && ri === 0 ? w.text.toUpperCase() : w.text))
            .join(' ');
          const letters = Array.from(text);
          const dir = ri % 2 ? -1 : 1;
          return (
            <div key={ri} style={{ display: 'flex', justifyContent: 'center', fontFamily: f.fredoka, fontWeight: 600, fontSize: (ri === 0 && row.length === 1 ? 72 : 82) * u, color: '#F7A1D8', lineHeight: 0.95, minHeight: '0.95em' }}>
              {letters.map((ch, j) => {
                const a = letters.length > 1 ? j / (letters.length - 1) - 0.5 : 0;
                return (
                  <span key={j} style={{ display: 'inline-block', whiteSpace: 'pre', transform: `translateY(${dir * (a * a * 4 - 0.25) * 0.22}em) rotate(${dir * a * 18}deg)` }}>
                    {ch}
                  </span>
                );
              })}
            </div>
          );
        })}
      </InRegion>
    </Stage>
  );
};

/** 08 — speech-style kinetic type: short groups replace each other, strong words blow up with a glassy fill */
const Speech: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['interTight']);
  const t = useTime();
  const u = useUnit();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 2, maxChars: 16, gap: 0.25, hold: 0.5 }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  if (!p) return <Stage props={props} frame="full" />;
  const top = Math.max(...p.words.map((w) => w.emph));
  const big = top === 2;
  const text = p.words.map((w) => w.text).join(' ');
  const size = (big ? 150 : top === 1 ? 104 : 70) * u * Math.min(1, 11 / Math.max(6, text.length));
  const italic = top === 0 && p.words.some((w) => w.held);
  const shift = prog(t, p.start, p.hide) * 40;
  return (
    <Stage props={props} frame="full">
      <InRegion y={0.5} w={0.96}>
        <div
          style={{
            fontFamily: f.interTight,
            fontWeight: 800,
            fontStyle: italic ? 'italic' : 'normal',
            fontSize: size,
            letterSpacing: '-0.045em',
            lineHeight: 1,
            whiteSpace: 'nowrap',
            ...(top >= 1
              ? {
                  backgroundImage: `linear-gradient(100deg, #ffffff ${20 + shift}%, #d6e8ff ${45 + shift}%, #f6d3ff ${62 + shift}%, #ffffff ${85 + shift}%)`,
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  color: 'transparent',
                  filter: big ? 'drop-shadow(-3px 0 rgba(255,0,70,.45)) drop-shadow(3px 0 rgba(0,220,255,.45))' : 'drop-shadow(0 2px 10px rgba(0,0,0,.35))',
                }
              : { color: '#FFFFFF', textShadow: '0 2px 10px rgba(0,0,0,.35)' }),
          }}
        >
          {big ? upper(text, ly.lang) : text}
        </div>
      </InRegion>
    </Stage>
  );
};

/** 10 — growing ladder, measured frame by frame from the reference.
 *  Rows of a heavy flared serif get bigger as the phrase goes on, the last word lands huge at the bottom of the picture.
 *  Short words ride on the row before ("If I", "Tell My", "Mother I'm"). Phrases alternate between two placements:
 *   A: rows centred on an axis that drifts left (41% → 35% of the width), giant word centred at 35.5%
 *   B: rows left-aligned at 53% of the width, giant word right-aligned to the edge
 *  Sizes are cap heights as a share of the picture height: early rows 8%, the row before the giant 13%,
 *  the giant as wide as 60% of the picture (at most 40% of its height). */
const CAP = 0.68; // Rakkas cap height / font size
const titleCase = (s: string, lang?: string) => (s ? upper(s.slice(0, 1), lang) + s.slice(1) : s);
type Placed = { w: WordRef; text: string; x: number; base: number; size: number };

const ladderLayout = (p: Phrase, family: string, r: Region, lang?: string): Placed[] => {
  const width = (text: string, size: number) => measureText({ text, fontFamily: family, fontSize: size, fontWeight: '400' }).width;
  const n = p.words.length;
  const texts = p.words.map((w) => titleCase(w.text, lang));
  // rows: a short word (I, my, I'm) joins the row before; the last word always gets its own
  const rows: number[][] = [];
  texts.forEach((t, i) => {
    const cur = rows[rows.length - 1];
    if (cur && i < n - 1 && t.length <= 3 && cur.reduce((a, j) => a + texts[j].length, 0) + t.length <= 10) cur.push(i);
    else rows.push([i]);
  });
  const k = rows.length - 1; // index of the giant row
  // cap height per word
  const cap: number[] = [];
  rows.forEach((row, ri) => {
    let c: number;
    if (ri === k) {
      const fs = (r.w * 0.6) / Math.max(1, width(texts[row[0]], 100) / 100);
      c = Math.min(fs * CAP, r.h * 0.4, ((r.w * 0.94) / Math.max(1, width(texts[row[0]], 100) / 100)) * CAP);
    } else {
      c = ri === k - 1 ? r.h * 0.13 : r.h * 0.08;
    }
    // early rows keep one size ("If I", "Tell My"); the row before the giant grows inside ("Mother I'm")
    row.forEach((j, q) => (cap[j] = row.length > 1 && ri === k - 1 ? c * (0.86 + 0.14 * (q / (row.length - 1))) : c));
  });
  // vertical: the giant's baseline sits near the bottom, the rows above stack up tight
  const gap = r.h * 0.016;
  const rowCap = rows.map((row) => Math.max(...row.map((j) => cap[j])));
  const base: number[] = [];
  base[k] = r.h * 0.94;
  // the giant tucks up into the row above it (its ascenders sit beside that row's words)
  for (let ri = k - 1; ri >= 0; ri--) base[ri] = base[ri + 1] - rowCap[ri + 1] - (ri === k - 1 ? -r.h * 0.04 : gap);
  // too tall for the picture: shrink everything around the bottom line
  const top = base[0] - rowCap[0];
  const fit = top < r.h * 0.04 ? (base[k] - r.h * 0.04) / (base[k] - top) : 1;
  if (fit < 1) {
    for (let j = 0; j < n; j++) cap[j] *= fit;
    for (let ri = 0; ri < k; ri++) base[ri] = base[k] - (base[k] - base[ri]) * fit;
  }
  // horizontal
  const modeB = p.i % 2 === 1;
  const minX = r.w * 0.03;
  const maxX = r.w * 0.97;
  const out: Placed[] = [];
  rows.forEach((row, ri) => {
    const sizes = row.map((j) => cap[j] / CAP);
    const ws = row.map((j, q) => width(texts[j], sizes[q]));
    const space = Math.min(...sizes) * 0.22;
    const total = ws.reduce((a, b) => a + b, 0) + space * (row.length - 1);
    let x: number;
    if (ri === k) x = modeB ? maxX - total : r.w * 0.355 - total / 2;
    else x = modeB ? r.w * 0.53 : r.w * (0.41 - 0.03 * ri) - total / 2;
    x = Math.max(minX, Math.min(x, maxX - total));
    row.forEach((j, q) => {
      out.push({ w: p.words[j], text: texts[j], x, base: base[ri], size: sizes[q] });
      x += ws[q] + space;
    });
  });
  return out;
};

const Ladder: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['rakkas']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 5, maxChars: 26, gap: 0.45 }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="letterbox">{p ? <LadderBody p={p} family={f.rakkas} lang={ly.lang} t={t} /> : null}</Stage>;
};

// rendered inside the Stage, so the region is the picture (letterbox, or whatever frame the user picked)
const LadderBody: React.FC<{ p: Phrase; family: string; lang?: string; t: number }> = ({ p, family, lang, t }) => {
  const r = useRegion();
  // laid out for the whole phrase, so every word appears in its final place (hard cuts, like the reference)
  const placed = React.useMemo(() => ladderLayout(p, family, r, lang), [p, family, r, lang]);
  return (
    <svg
      width={r.w}
      height={r.h}
      style={{ position: 'absolute', left: r.x, top: r.y, overflow: 'visible', filter: `drop-shadow(0 ${r.h * 0.004}px ${r.h * 0.012}px rgba(0,0,0,.28))` }}
    >
      {placed.map((q) =>
        t >= q.w.start - 0.02 ? (
          <text key={q.w.global} x={q.x} y={q.base} fontFamily={family} fontSize={q.size} fill="#FFFFFF">
            {q.text}
          </text>
        ) : null,
      )}
    </svg>
  );
};

export const stackTemplates: Template[] = [
  {
    id: '05-font-cycle',
    name: 'Font cycle',
    description: 'A cream serif stack where every stressed word switches to its own display face (condensed, pixel, mono, Didone) and flickers into it.',
    timing: 'word by word; the strongest word of each line changes font',
    frame: 'full',
    component: FontCycle,
  },
  {
    id: '06-pink-arc',
    name: 'Pink arcs',
    description: 'Bubbly pink rounded type bent into waving arcs; the stressed word strobes on and off as it lands.',
    timing: 'word by word, two words per curved row',
    frame: 'full',
    component: PinkArc,
  },
  {
    id: '08-speech-kinetic',
    name: 'Speech kinetic',
    description: 'Tight bold grotesk in short groups that replace each other; strong words blow up with a glassy gradient and colour fringes.',
    timing: 'groups of one or two words; size follows how stressed they are',
    frame: 'full',
    component: Speech,
  },
  {
    id: '10-growing-ladder',
    name: 'Growing ladder',
    description: 'Heavy flared serif rows grow through the phrase and land on one giant word at the bottom of the picture; short words share a row.',
    timing: 'word by word; size climbs through the phrase',
    frame: 'letterbox',
    component: Ladder,
  },
];
