import React from 'react';
import { measureText } from '@remotion/layout-utils';
import { useCurrentFrame } from 'remotion';
import { type FontKey, useFonts } from '../engine/fonts';
import { type Phrase, currentPhrase, phrases, prog, upper, useTime } from '../engine/lyrics';
import { type Region, Stage, useRegion } from '../engine/Stage';
import type { EditProps, WordRef } from '../engine/types';
import type { Template } from './types';

type Variant = 'serif' | 'sans';

/** the word that gets the red finale: the strong last word of a line */
const finaleWord = (p: Phrase): WordRef | null => {
  const w = p.words[p.words.length - 1];
  return w.last && (w.emph === 2 || (w.emph === 1 && p.loud > 0.2)) ? w : null;
};

const SERIF_FLICKER: FontKey[] = ['shrikhand', 'bungeeShade', 'rubikMonoOne', 'monoton', 'bungee'];

/* The composition of the reference ("One thing / I can · Tell you / Is · You Got To / Be"):
 * small groups of one or two words fill eight slots in two staggered columns, the third row gets
 * the big middle word. Positions are shares of the picture; rows of the sans version start in the
 * black bar above the picture, as in its reference. */
type Slot = { x: number; row: number; italic: boolean; scale: number; bold?: boolean };
const SLOTS: Slot[] = [
  { x: 0.03, row: 0, italic: false, scale: 1 },
  { x: 0.12, row: 1, italic: false, scale: 1 },
  { x: 0.52, row: 0, italic: true, scale: 0.95 },
  { x: 0.6, row: 1, italic: true, scale: 0.95 },
  { x: 0.03, row: 2, italic: false, scale: 1.15 },
  { x: 0.36, row: 2, italic: true, scale: 1.4, bold: true },
  { x: 0.7, row: 2, italic: true, scale: 0.95 },
  { x: 0.72, row: 3, italic: true, scale: 0.95 },
];
const ROWS: Record<Variant, number[]> = { serif: [0.04, 0.22, 0.43, 0.66], sans: [-0.56, -0.33, 0.5, 0.74] };

/** pair short neighbours ("One thing", "I can", "Tell you"); a stressed word stands alone */
const groupsOf = (ws: WordRef[]) => {
  const gs: WordRef[][] = [];
  ws.forEach((w) => {
    const g = gs[gs.length - 1];
    if (g && g.length === 1 && w.emph < 1 && g[0].emph < 1 && g[0].text.length + w.text.length <= 9) g.push(w);
    else gs.push([w]);
  });
  return gs;
};

const CloudBody: React.FC<{ p: Phrase; t: number; variant: Variant; f: Record<string, string>; ink: string; lang?: string }> = ({ p, t, variant, f, ink, lang }) => {
  const r = useRegion();
  const frame = useCurrentFrame();
  const base: FontKey = variant === 'serif' ? 'instrumentSerif' : 'arimo';
  const fin = finaleWord(p);
  if (fin && t >= fin.start - 0.02) return <Finale w={fin} t={t} variant={variant} f={f} frame={frame} r={r} lang={lang} />;
  const size0 = r.h * (variant === 'serif' ? 0.2 : 0.21);
  const gs = groupsOf(p.words);
  // eight slots per page; a longer phrase starts a fresh page
  const shownGroups = gs.filter((g) => t >= g[0].start - 0.02);
  const page = Math.floor((shownGroups.length - 1) / SLOTS.length);
  // place the groups of this page; a group never runs into the one before it on its row, and shrinks to fit the width
  const right: Record<number, number> = {};
  const placed = gs.map((g, gi) => {
    if (Math.floor(gi / SLOTS.length) !== page) return null;
    const s = SLOTS[gi % SLOTS.length];
    const strong = g.some((w) => w.emph >= 1);
    let size = size0 * s.scale * (strong && s.scale < 1.3 ? 1.15 : 1);
    const italic = s.italic || (variant === 'serif' && strong);
    const weight = variant === 'sans' && (s.bold || strong) ? 700 : 400;
    // every group starts with a capital, as in the reference ("Tell you", "Is", "Got")
    const texts = g.map((w, j) => (j === 0 ? upper(w.text.slice(0, 1), lang) + w.text.slice(1) : w.text));
    const measure = (sz: number) => measureText({ text: texts.join(' '), fontFamily: f[base], fontSize: sz, fontWeight: String(weight), fontStyle: italic ? 'italic' : 'normal' } as never).width;
    let width = measure(size);
    let x = Math.max(r.w * s.x, (right[s.row] ?? -Infinity) + r.w * 0.025);
    if (x + width > r.w * 0.98) {
      x = Math.max(r.w * 0.02, Math.min(x, r.w * 0.98 - width));
      if (x + width > r.w * 0.98 || (right[s.row] ?? -Infinity) > x) {
        x = Math.max(r.w * 0.02, (right[s.row] ?? -Infinity) + r.w * 0.025);
        const k = Math.max(0.55, (r.w * 0.98 - x) / width);
        size *= k;
        width *= k;
      }
    }
    right[s.row] = x + width;
    return { g, gi, s, size, italic, weight, texts, x };
  });
  return (
    <>
      {placed.map((q) => {
        if (!q) return null;
        const vis = q.g.filter((w) => t >= w.start - 0.02);
        if (!vis.length) return null;
        return (
          <div
            key={q.g[0].global}
            style={{
              position: 'absolute', left: r.x + q.x, top: r.y + r.h * ROWS[variant][q.s.row], fontFamily: f[base], fontStyle: q.italic ? 'italic' : 'normal',
              fontWeight: q.weight, fontSize: q.size, lineHeight: 0.95, color: ink, whiteSpace: 'nowrap', letterSpacing: variant === 'sans' ? '-0.02em' : '-0.01em',
              textShadow: ink === '#FFFFFF' ? '0 2px 12px rgba(0,0,0,.3)' : undefined,
            }}
          >
            {q.texts.slice(0, vis.length).join(' ')}
          </div>
        );
      })}
    </>
  );
};

const Finale: React.FC<{ w: WordRef; t: number; variant: Variant; f: Record<string, string>; frame: number; r: Region; lang?: string }> = ({ w, t, variant, f, frame, r, lang }) => {
  const age = t - w.start;
  const dur = Math.max(0.6, w.end - w.start + 0.4);
  const text = upper(w.text.replace(/[.,!?]+$/, ''), lang);
  if (variant === 'serif') {
    // a groovy red word in the middle of the picture: lands big, shrinks to about 40% of the width while
    // flickering through display faces, with a dark red 3D extrusion like the reference's "FREE"
    const k = prog(age, 0, dur);
    const fk = SERIF_FLICKER[Math.floor(frame / 3) % SERIF_FLICKER.length];
    const size = (r.w / Math.max(3, text.length)) * (1.35 - 0.7 * k);
    const depth = Math.max(2, size * 0.07);
    const ext = Array.from({ length: 6 }, (_, i) => `${((i + 1) * depth) / 6}px ${((i + 1) * depth) / 6}px 0 #6E0A0E`).join(', ');
    return (
      <div style={{ position: 'absolute', left: r.x + r.w / 2, top: r.y + r.h * 0.5, transform: 'translate(-50%,-50%)', fontFamily: f[k < 0.15 || k > 0.85 ? 'shrikhand' : fk], fontSize: size, color: '#D7191F', whiteSpace: 'nowrap', lineHeight: 1, textShadow: ext }}>
        {text}
      </div>
    );
  }
  // huge red arched word growing past the frame edges
  const k = prog(age, 0, dur + 0.6);
  const size = (r.w / Math.max(3, text.length)) * 1.45 * (1 + 0.28 * k);
  const letters = Array.from(text);
  return (
    <div style={{ position: 'absolute', left: r.x + r.w / 2, top: r.y + r.h * 0.42, transform: 'translate(-50%,-50%)', display: 'flex', alignItems: 'flex-end', fontFamily: f.arimo, fontWeight: 400, fontSize: size, color: '#B0141B', lineHeight: 1, whiteSpace: 'nowrap' }}>
      {letters.map((ch, j) => {
        const a = letters.length > 1 ? j / (letters.length - 1) - 0.5 : 0;
        return (
          <span key={j} style={{ display: 'inline-block', transform: `translateY(${a * a * size * 0.9}px) rotate(${a * 28}deg)` }}>
            {ch}
          </span>
        );
      })}
    </div>
  );
};

/** 02 / 04 — words build a loose two-column composition; a strong line ending explodes into big red type */
const Cloud: React.FC<EditProps & { variant: Variant }> = ({ variant, ...props }) => {
  const base: FontKey = variant === 'serif' ? 'instrumentSerif' : 'arimo';
  const { ready, f } = useFonts([base, ...(variant === 'serif' ? SERIF_FLICKER : [])]);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 12, maxChars: 64, gap: 1.4, acrossLines: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  const luma = props.options?.luma ?? 0.5;
  const ink = variant === 'sans' ? '#FFFFFF' : luma > 0.58 ? '#151515' : '#FFFFFF';
  return (
    <Stage props={props} frame="letterbox">
      {p ? <CloudBody p={p} t={t} variant={variant} f={f} ink={ink} lang={ly.lang} /> : null}
    </Stage>
  );
};

export const cloudTemplates: Template[] = [
  {
    id: '02-serif-cloud',
    name: 'Serif cloud',
    description: 'Big serif words (some italic) build a loose two-column composition over a letterboxed picture; a strong line ending turns into a red 3D word that shrinks while flickering through display fonts.',
    timing: 'word by word in pairs; the finale fires on a strong word that ends a loud line',
    frame: 'letterbox',
    component: (p) => <Cloud {...p} variant="serif" />,
  },
  {
    id: '04-sans-cloud',
    name: 'Sans cloud',
    description: 'White Helvetica-style words with italic accents fill the black bar and the picture; a strong line ending becomes a huge red arched word growing past the frame.',
    timing: 'word by word in pairs; the finale fires on a strong word that ends a loud line',
    frame: 'letterbox',
    component: (p) => <Cloud {...p} variant="sans" />,
  },
];
