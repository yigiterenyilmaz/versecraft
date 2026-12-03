import React from 'react';
import { useCurrentFrame } from 'remotion';
import { type FontKey, useFonts } from '../engine/fonts';
import { type Phrase, currentPhrase, phrases, prog, rnd, upper, useTime } from '../engine/lyrics';
import { Stage, useRegion, useUnit } from '../engine/Stage';
import type { EditProps, WordRef } from '../engine/types';
import type { Template } from './types';

type Variant = 'serif' | 'sans';

/** the word that gets the red finale: the strong last word of a line */
const finaleWord = (p: Phrase): WordRef | null => {
  const w = p.words[p.words.length - 1];
  return w.last && (w.emph === 2 || (w.emph === 1 && p.loud > 0.2)) ? w : null;
};

const SERIF_FLICKER: FontKey[] = ['shrikhand', 'bungeeShade', 'rubikMonoOne', 'monoton', 'bungee'];

/** 02 / 04 — words pile up in a loose cloud; a strong line ending explodes into big red type */
const Cloud: React.FC<EditProps & { variant: Variant }> = ({ variant, ...props }) => {
  const base: FontKey = variant === 'serif' ? 'instrumentSerif' : 'arimo';
  const { ready, f } = useFonts([base, ...(variant === 'serif' ? SERIF_FLICKER : [])]);
  const t = useTime();
  const u = useUnit();
  const r = useRegion();
  const frame = useCurrentFrame();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 10, maxChars: 56, gap: 1.4 }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  const luma = props.options?.luma ?? 0.5;
  const ink = variant === 'sans' ? '#FFFFFF' : luma > 0.58 ? '#151515' : '#FFFFFF';
  const fin = p ? finaleWord(p) : null;
  const finOn = !!fin && t >= fin.start - 0.02;

  let content: React.ReactNode = null;
  if (p && !finOn) {
    content = p.words
      .filter((w) => t >= w.start - 0.02)
      .map((w, k) => {
        const s = `${p.i}-${k}`;
        const col = k % 2;
        const row = Math.floor(k / 2);
        const x = col === 0 ? 0.06 + rnd('x' + s, 0, 0.12) : 0.46 + rnd('x' + s, 0, 0.16);
        const y = (variant === 'serif' ? 0.12 : 0.1) + row * (variant === 'serif' ? 0.075 : 0.065) + rnd('y' + s, 0, 0.02);
        const big = w.emph >= 1;
        const size = (variant === 'serif' ? 64 : 54) * u * (big ? 1.55 : 0.9 + rnd('s' + s, 0, 0.35));
        const italic = variant === 'serif' ? col === 1 || big : col === 1 && rnd('i' + s) < 0.7;
        return (
          <div
            key={w.global}
            style={{
              position: 'absolute',
              left: r.x + r.w * x,
              top: r.y + r.h * y,
              fontFamily: f[base],
              fontStyle: italic ? 'italic' : 'normal',
              fontWeight: variant === 'sans' && big ? 700 : 400,
              fontSize: size,
              lineHeight: 1,
              color: ink,
              transform: `rotate(${rnd('r' + s, -3, 3)}deg)`,
              whiteSpace: 'nowrap',
              textShadow: ink === '#FFFFFF' ? '0 2px 10px rgba(0,0,0,.35)' : undefined,
            }}
          >
            {w.text}
          </div>
        );
      });
  }
  if (p && fin && finOn) {
    const age = t - fin.start;
    const dur = Math.max(0.6, fin.end - fin.start + 0.4);
    const text = upper(fin.text.replace(/[.,!?]+$/, ''), ly.lang);
    if (variant === 'serif') {
      // big groovy red word that shrinks while flickering through display faces
      const k = prog(age, 0, dur);
      const fk = SERIF_FLICKER[Math.floor(frame / 3) % SERIF_FLICKER.length];
      const size = (r.w / Math.max(3, text.length)) * (1.5 - 1.05 * k);
      content = (
        <div style={{ position: 'absolute', left: r.x + r.w / 2, top: r.y + r.h * (0.42 - 0.12 * (1 - k)), transform: 'translate(-50%,-50%)', fontFamily: f[k < 0.12 ? 'shrikhand' : fk], fontSize: size, color: '#D7191F', whiteSpace: 'nowrap', lineHeight: 1 }}>
          {text}
        </div>
      );
    } else {
      // huge red arched word growing past the frame edges
      const k = prog(age, 0, dur + 0.6);
      const size = (r.w / Math.max(3, text.length)) * 1.45 * (1 + 0.28 * k);
      const letters = Array.from(text);
      content = (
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
    }
  }
  return (
    <Stage props={props} frame="full">
      {content}
    </Stage>
  );
};

export const cloudTemplates: Template[] = [
  {
    id: '02-serif-cloud',
    name: 'Serif cloud',
    description: 'Serif words (some italic) pile up loosely across the top half; a strong line ending turns into a big red word that shrinks while flickering through display fonts.',
    timing: 'word by word; the finale fires on a strong word that ends a loud line',
    frame: 'full',
    component: (p) => <Cloud {...p} variant="serif" />,
  },
  {
    id: '04-sans-cloud',
    name: 'Sans cloud',
    description: 'White Helvetica-style words cascade with italic accents; a strong line ending becomes a huge red arched word growing past the frame.',
    timing: 'word by word; the finale fires on a strong word that ends a loud line',
    frame: 'full',
    component: (p) => <Cloud {...p} variant="sans" />,
  },
];
