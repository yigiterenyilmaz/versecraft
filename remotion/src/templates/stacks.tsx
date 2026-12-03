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

/** 10 — growing ladder: every word is bigger than the one before and the phrase lands on one giant word.
 *  Small neighbours share a row ("If I", "Tell My"), rows sit tight, the last word fills the picture's width. */
type Rung = { words: { w: WordRef; text: string; size: number }[]; height: number };
const LADDER_FONT = { fontWeight: '900' as const };
const titleCase = (s: string, lang?: string) => (s ? upper(s.slice(0, 1), lang) + s.slice(1) : s);

const ladderLayout = (p: Phrase, family: string, r: Region, lang?: string) => {
  const n = p.words.length;
  const meas = (text: string, size: number) => measureText({ text, fontFamily: family, fontSize: size, ...LADDER_FONT }).width;
  const base = r.h * 0.13;
  const maxW = r.w * 0.9;
  // sizes climb through the phrase; a stressed word on the way up takes an extra step
  const sizes: number[] = [];
  p.words.forEach((w, i) => {
    if (i === n - 1) return;
    const k = n > 1 ? i / (n - 1) : 0;
    const s = base * (1 + 1.3 * Math.pow(k, 1.4)) * (w.emph >= 1 ? 1.15 : 1);
    sizes.push(Math.max(s, sizes[i - 1] ?? 0));
  });
  const last = p.words[n - 1];
  const lastText = titleCase(last.text, lang);
  // the giant: as wide as the picture allows, never shorter than half the picture
  const giant = Math.max((sizes[n - 2] ?? base) * 1.6, Math.min((100 * r.w * 0.8) / Math.max(1, meas(lastText, 100)), r.h * 0.5));
  sizes.push(giant);
  // rows: a small word shares the row before it when they are about the same size and short together
  const rungs: Rung[] = [];
  p.words.forEach((w, i) => {
    const text = titleCase(w.text, lang);
    const cur = rungs[rungs.length - 1];
    const chars = cur ? cur.words.reduce((a, x) => a + x.text.length, 0) : 0;
    const prev = cur?.words[cur.words.length - 1];
    // short words (I, my, I'm) ride on the row before, like "If I", "Tell My", "Mother I'm"
    if (cur && i < n - 1 && prev && text.length <= 3 && sizes[i] / prev.size < 1.45 && chars + text.length <= 10) cur.words.push({ w, text, size: sizes[i] });
    else rungs.push({ words: [{ w, text, size: sizes[i] }], height: 0 });
  });
  // keep every row inside the picture
  rungs.forEach((g) => {
    const width = g.words.reduce((a, x) => a + meas(x.text, x.size), 0) + (g.words.length - 1) * g.words[0].size * 0.22;
    const fit = width > maxW ? maxW / width : 1;
    g.words.forEach((x) => (x.size *= fit));
    g.height = Math.max(...g.words.map((x) => x.size)) * 0.84;
  });
  // and the whole ladder inside its height
  const total = rungs.reduce((a, g) => a + g.height, 0);
  const fitH = Math.min(1, (r.h * 0.94) / total);
  if (fitH < 1) rungs.forEach((g) => ((g.height *= fitH), g.words.forEach((x) => (x.size *= fitH))));
  return { rungs, height: total * fitH };
};

const Ladder: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['fraunces']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 5, maxChars: 26, gap: 0.45 }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="letterbox">{p ? <LadderBody p={p} family={f.fraunces} lang={ly.lang} t={t} /> : null}</Stage>;
};

// rendered inside the Stage, so the region is the picture (letterbox, or whatever frame the user picked)
const LadderBody: React.FC<{ p: Phrase; family: string; lang?: string; t: number }> = ({ p, family, lang, t }) => {
  const r = useRegion();
  const fps = useVideoConfig().fps;
  // the layout is worked out for the whole phrase, so words appear in place and nothing jumps
  const lay = React.useMemo(() => ladderLayout(p, family, r, lang), [p, family, r, lang]);
  const f = { fraunces: family };
  const align = p.i % 2 === 0 ? 'center' : 'flex-end';
  const top = r.y + Math.max(r.h * 0.03, (r.h - lay.height) * 0.72);
  let y = top;
  return (
    <>
      {lay.rungs.map((g, gi) => {
        const row = (
          <div
            key={gi}
            style={{ position: 'absolute', left: r.x + r.w * 0.05, width: r.w * 0.9, top: y, height: g.height, display: 'flex', justifyContent: align, alignItems: 'flex-end', gap: g.words[0].size * 0.22 }}
          >
            {g.words.map(({ w, text, size }) => {
              const on = t >= w.start - 0.02;
              // lands with a tiny settle, like a cut with weight
              const k = Math.min(1, Math.max(0, (t - w.start) * fps) / 3);
              return (
                <span
                  key={w.global}
                  style={{
                    fontFamily: f.fraunces, fontWeight: 900, fontSize: size, lineHeight: 0.84, color: '#FFFFFF', whiteSpace: 'nowrap', letterSpacing: '-0.01em',
                    textShadow: '0 3px 18px rgba(0,0,0,.35)', visibility: on ? 'visible' : 'hidden', transform: `scale(${1.04 - 0.04 * k})`, transformOrigin: 'bottom center',
                  }}
                >
                  {text}
                </span>
              );
            })}
          </div>
        );
        y += g.height;
        return row;
      })}
    </>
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
    description: 'Heavy soft serif stacked tight; every word is bigger than the one before and the phrase lands on one giant word that fills the picture.',
    timing: 'word by word; size climbs through the phrase',
    frame: 'letterbox',
    component: Ladder,
  },
];
