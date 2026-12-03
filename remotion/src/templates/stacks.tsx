import React from 'react';
import { measureText } from '@remotion/layout-utils';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { type FontKey, useFonts } from '../engine/fonts';
import { currentPhrase, phrases, prog, upper, useTime, type Phrase } from '../engine/lyrics';
import { InRegion, Stage, useRegion, useUnit, type Region } from '../engine/Stage';
import type { EditProps, WordRef } from '../engine/types';
import type { Template } from './types';

const shownWords = <T extends { start: number }>(ws: T[], t: number) => ws.filter((w) => t >= w.start - 0.02);

/** 05 — measured from the reference (a sideways edit): a tall cream serif in short rows that step to the right,
 *  "I hope / you find", "some / peace / of mind", "in / this / lifetime". A one-letter first word is a drop cap two rows tall,
 *  a short word rides on the row of the last word, and the word that ends the phrase flickers into its own display face
 *  (bold condensed sans, then pixel caps, then black italic, then a Didone). Sizes are shares of the picture height. */
const CYCLE: { font: FontKey; color: string; upper?: boolean; weight?: number; italic?: boolean }[] = [
  { font: 'oswald', color: '#FFFFFF', weight: 700 },
  { font: 'silkscreen', color: '#F5D90A', upper: true, weight: 700 },
  { font: 'playfairBlackItalic', color: '#FFFFFF', weight: 900, italic: true },
  { font: 'bodoni', color: '#F6EBC8', upper: true, weight: 700 },
];
const CREAM05 = '#F6EBC8';
const SPOTS05 = [
  { x: 0.1, y: 0.3 },
  { x: 0.11, y: 0.32 },
  { x: 0.43, y: 0.55 },
];
type Cell = { w: WordRef; text: string; x: number; base: number; size: number; family: string; weight: number; italic: boolean; color: string };
const isShort = (s: string) => s.replace(/[^\p{L}\p{N}']/gu, '').length <= 3;

const FontCycle: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['instrumentSerif', ...CYCLE.map((c) => c.font)]);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 4, maxChars: 22, gap: 0.6, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  // the phrase-ending words take the display faces in turn
  const order = React.useMemo(() => {
    const m = new Map<number, number>();
    let n = 0;
    ps.forEach((ph) => {
      const w = ph.words[ph.words.length - 1];
      if (ph.words.length > 1 || w.emph >= 1) m.set(w.global, n++);
    });
    return m;
  }, [ps]);
  return <Stage props={props} frame="full">{p ? <CycleBody p={p} t={t} f={f} order={order} lang={ly.lang} /> : null}</Stage>;
};

const CycleBody: React.FC<{ p: Phrase; t: number; f: Record<string, string>; order: Map<number, number>; lang?: string }> = ({ p, t, f, order, lang }) => {
  const r = useRegion();
  const frame = useCurrentFrame();
  const cells = React.useMemo(() => {
    const n = p.words.length;
    const dropCap = n > 1 && p.words[0].text.replace(/[^\p{L}]/gu, '').length === 1;
    // rows
    const rows: WordRef[][] = [];
    p.words.forEach((w, i) => {
      const prev = rows[rows.length - 1];
      if (prev && prev.length === 1 && ((i === 1 && dropCap) || (i === n - 1 && isShort(prev[0].text) && !(dropCap && rows.length === 1)))) prev.push(w);
      else rows.push([w]);
    });
    const H = r.h;
    const cap = dropCap ? H * 0.22 : 0;
    const sizeOf = (w: WordRef, ri: number) => {
      if (order.has(w.global)) return H * 0.15;
      if (isShort(w.text)) return H * (ri === 0 && !dropCap ? 0.11 : 0.085);
      return H * (ri === 0 ? 0.11 : 0.14);
    };
    const width = (text: string, family: string, size: number, weight: number, italic: boolean) =>
      measureText({ text, fontFamily: family, fontSize: size, fontWeight: String(weight), fontStyle: italic ? 'italic' : 'normal' } as never).width;
    const spot = SPOTS05[p.i % SPOTS05.length];
    const out: Cell[] = [];
    let base = 0;
    let capW = 0;
    rows.forEach((row, ri) => {
      const sizes = row.map((w) => (dropCap && w === p.words[0] ? cap : sizeOf(w, ri)));
      const rowSize = Math.max(...row.map((w, q) => (dropCap && w === p.words[0] ? sizeOf(p.words[1], 0) : sizes[q])));
      base += ri === 0 ? rowSize * 0.72 : rowSize * 0.8;
      let x = r.w * spot.x + r.w * 0.05 * ri + (dropCap && ri === 1 ? capW : 0);
      row.forEach((w, q) => {
        const ci = order.get(w.global);
        const c = ci === undefined ? null : CYCLE[ci % CYCLE.length];
        // the display word drops its trailing punctuation ("lifetime", not "lifetime.")
        const word = c ? w.text.replace(/[.,!?;:…]+$/, '') : w.text;
        const text = c?.upper ? upper(word, lang) : word;
        const family = c ? f[c.font] : f.instrumentSerif;
        const weight = c?.weight ?? 400;
        const italic = !!c?.italic;
        const isCap = dropCap && w === p.words[0];
        const b = isCap ? base + (rows[1] ? sizeOf(rows[1][0], 1) * 0.8 : 0) : base;
        out.push({ w, text, x, base: b, size: sizes[q], family, weight, italic, color: c?.color ?? CREAM05 });
        const ww = width(text, family, sizes[q], weight, italic);
        if (isCap) capW = ww + sizes[q] * 0.06;
        x += ww + sizes[q] * (isCap ? 0.06 : 0.22);
      });
    });
    // centre the block on the spot's height
    const top = out.reduce((a, c) => Math.min(a, c.base - c.size * 0.75), Infinity);
    const bottom = out.reduce((a, c) => Math.max(a, c.base + c.size * 0.1), -Infinity);
    const dy = r.h * spot.y - (top + bottom) / 2;
    // keep it inside the picture
    const right = out.reduce((a, c) => Math.max(a, c.x + width(c.text, c.family, c.size, c.weight, c.italic)), 0);
    const dx = Math.min(0, r.w * 0.96 - right);
    return out.map((c) => ({ ...c, base: c.base + dy, x: c.x + dx }));
  }, [p, r, f, order, lang]);
  return (
    <svg width={r.w} height={r.h} style={{ position: 'absolute', left: r.x, top: r.y, overflow: 'visible', filter: `drop-shadow(0 ${r.h * 0.004}px ${r.h * 0.012}px rgba(0,0,0,.3))` }}>
      {cells.map((c) => {
        if (t < c.w.start - 0.02) return null;
        // the phrase-ending word first shows in the serif, then flickers into its face and settles there
        const flicking = c.family !== f.instrumentSerif && t < c.w.start + Math.max(0.3, (c.w.end - c.w.start) * 0.5);
        const plain = flicking && Math.floor(frame / 3) % 2 === 0;
        return (
          <text
            key={c.w.global}
            x={c.x}
            y={c.base}
            fontFamily={plain ? f.instrumentSerif : c.family}
            fontWeight={plain ? 400 : c.weight}
            fontStyle={!plain && c.italic ? 'italic' : 'normal'}
            fontSize={c.size}
            fill={plain ? CREAM05 : c.color}
          >
            {plain ? c.w.text : c.text}
          </text>
        );
      })}
    </svg>
  );
};

/** 06 — measured from the reference: heavy rounded pink type, about 12% of the width tall, one or two words per row,
 *  each row bent into an arc that alternates up and down. Every word starts with a capital, the stressed word is in
 *  capitals and strobes as it lands. The block hangs from the upper part of the frame and grows downwards. */
const PINK = '#F7A1D8';
const PinkArc: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['fredoka']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 7, maxChars: 38, gap: 0.8, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="full">{p ? <PinkBody p={p} t={t} family={f.fredoka} lang={ly.lang} /> : null}</Stage>;
};

const PinkBody: React.FC<{ p: Phrase; t: number; family: string; lang?: string }> = ({ p, t, family, lang }) => {
  const r = useRegion();
  const rows = React.useMemo(() => {
    const out: WordRef[][] = [];
    p.words.forEach((w) => {
      const cur = out[out.length - 1];
      if (cur && cur.length < 2 && w.emph < 2 && cur[0].emph < 2 && cur[0].text.length + w.text.length <= 8) cur.push(w);
      else out.push([w]);
    });
    return out;
  }, [p]);
  const label = (w: WordRef) => (w.emph >= 2 ? upper(w.text, lang) : upper(w.text.slice(0, 1), lang) + w.text.slice(1));
  const base = r.w * 0.135;
  const top = r.h * (p.i % 2 ? 0.14 : 0.1);
  let y = top;
  return (
    <>
      {rows.map((row, ri) => {
        const full = row.map(label).join(' ');
        // a row never runs past the frame: long words shrink
        const wid = measureText({ text: full, fontFamily: family, fontSize: base, fontWeight: '700' }).width;
        const size = base * Math.min(1, (r.w * 0.86) / wid);
        const rowTop = y;
        y += size * 0.98;
        const vis = row.filter((w) => t >= w.start - 0.02);
        if (!vis.length) return null;
        const text = row
          .map((w) => (t >= w.start - 0.02 && !(w.emph >= 1 && t < w.start + 0.6 && Math.floor(t * 9) % 2 === 1) ? label(w) : null))
          .map((s, j) => s ?? (t >= row[j].start - 0.02 ? ' '.repeat(label(row[j]).length) : ''))
          .join(' ')
          .trimEnd();
        const letters = Array.from(text);
        const dir = ri % 2 ? -1 : 1;
        return (
          <div
            key={ri}
            style={{
              position: 'absolute', left: r.x, width: r.w, top: r.y + rowTop, display: 'flex', justifyContent: 'center', fontFamily: family, fontWeight: 700,
              fontSize: size, color: PINK, lineHeight: 1, textShadow: '0 2px 10px rgba(0,0,0,.18)',
            }}
          >
            {letters.map((ch, j) => {
              const a = letters.length > 1 ? j / (letters.length - 1) - 0.5 : 0;
              return (
                <span key={j} style={{ display: 'inline-block', whiteSpace: 'pre', transform: `translateY(${dir * (a * a * 4 - 0.25) * 0.2}em) rotate(${dir * a * 16}deg)` }}>
                  {ch}
                </span>
              );
            })}
          </div>
        );
      })}
    </>
  );
};

/** 08 — speech-style kinetic type: short groups replace each other, strong words blow up with a glassy fill */
const Speech: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['interTight']);
  const t = useTime();
  const u = useUnit();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 3, maxChars: 16, gap: 0.25, hold: 0.5 }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  if (!p) return <Stage props={props} frame="full" />;
  const top = Math.max(...p.words.map((w) => w.emph));
  const big = top === 2;
  const text = p.words.map((w) => w.text).join(' ');
  // as in the reference every group is big (cap about 9% of the height); stress adds a little, long groups shrink to fit
  const size = (big ? 150 : top === 1 ? 130 : 116) * u * Math.min(1, 13 / Math.max(6, text.length));
  const italic = top === 0 && (p.words.some((w) => w.held) || p.i % 3 === 0);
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
  for (let ri = k - 1; ri >= 0; ri--) base[ri] = base[ri + 1] - rowCap[ri + 1] - gap;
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
  const ps = React.useMemo(() => phrases(ly, { maxWords: 5, maxChars: 26, gap: 0.45, endOnStrong: true }), [ly]);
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
    description: 'A tall cream serif in short rows stepping to the right (with a drop cap for "I"); the word that ends each phrase flickers into its own display face: bold condensed, pixel caps, black italic, Didone.',
    timing: 'word by word; phrases are cut to end on a strong word, which changes font',
    frame: 'full',
    component: FontCycle,
  },
  {
    id: '06-pink-arc',
    name: 'Pink arcs',
    description: 'Big heavy pink rounded type, one or two Title Case words per row, each row bent into an arc; the stressed word is in capitals and strobes as it lands.',
    timing: 'word by word; the block grows down the frame and ends on a strong word',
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
