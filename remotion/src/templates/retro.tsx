import React from 'react';
import { CrtScreen } from '../engine/fx';
import { useFonts } from '../engine/fonts';
import { Kinetic } from '../engine/Kinetic';
import { measureText } from '@remotion/layout-utils';
import { type Phrase, currentPhrase, phrases, upper, useTime } from '../engine/lyrics';
import { Stage, useRegion } from '../engine/Stage';
import type { EditProps, WordRef } from '../engine/types';
import type { Template } from './types';

/** 14 — measured from the reference: the picture plays on an old curved TV; huge cream condensed capitals,
 *  cap height about 13.5% of the screen, sit on up to three rows spread down the glass (baselines at 31%, 60%, 86%)
 *  and step in and out ("WHO WILL / DRY / YOUR"). Short words share a row, a stressed word takes its own. */
const TV_ROWS = [
  { base: 0.31, x: 0.09 },
  { base: 0.6, x: 0.33 },
  { base: 0.86, x: 0.05 },
];
const OldTv: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['bebas']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 4, maxChars: 18, hold: 1.0, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  const idle = ready && !p;
  const screenText = (
    <div style={{ position: 'absolute', inset: 0 }}>
      {p ? <TvWords p={p} t={t} family={f.bebas} lang={ly.lang} /> : null}
      {idle ? <TvDots t={t} /> : null}
    </div>
  );
  return (
    <Stage props={props} frame="square" bg="#050505" overPicture={screenText} wrapPicture={(pic, r) => <CrtScreen r={r}>{pic}</CrtScreen>} />
  );
};

const TvWords: React.FC<{ p: Phrase; t: number; family: string; lang?: string }> = ({ p, t, family, lang }) => {
  const r = useRegion();
  // the glass is the region less the CRT bezel
  const W = r.w * 0.93;
  const H = r.h * 0.93;
  const rows = React.useMemo(() => {
    const out: WordRef[][] = [];
    p.words.forEach((w) => {
      const cur = out[out.length - 1];
      const len = cur ? cur.reduce((a, x) => a + x.text.length + 1, 0) + w.text.length : 0;
      if (cur && w.emph < 1 && !cur.some((x) => x.emph >= 1) && len <= 8) cur.push(w);
      else out.push([w]);
    });
    return out;
  }, [p]);
  const size0 = (H * 0.135) / 0.7;
  return (
    <>
      {rows.map((row, ri) => {
        const vis = row.filter((w) => t >= w.start - 0.02);
        if (!vis.length) return null;
        const text = upper(vis.map((w) => w.text).join(' '), lang);
        const full = upper(row.map((w) => w.text).join(' '), lang);
        // more than three rows: spread them evenly over the same height
        const n = rows.length;
        const slot = n <= 3 ? TV_ROWS[ri] : { base: 0.31 + ((0.86 - 0.31) * ri) / (n - 1), x: TV_ROWS[ri % 3].x };
        const wid = measureText({ text: full, fontFamily: family, fontSize: size0, fontWeight: '400' }).width;
        const size = size0 * Math.min(1, (n > 3 ? 3 / n : 1) * 1.0, (W * 0.9) / wid);
        const width = wid * (size / size0);
        const x = Math.max(W * 0.05, Math.min(W * slot.x, W * 0.95 - width));
        return (
          <div
            key={ri}
            style={{
              position: 'absolute', left: x, top: H * slot.base - size * 0.86, fontFamily: family, fontSize: size, lineHeight: 1, color: '#F3ECCB',
              letterSpacing: '0.01em', whiteSpace: 'nowrap', textShadow: '0 2px 6px rgba(0,0,0,.35)',
            }}
          >
            {text}
          </div>
        );
      })}
    </>
  );
};

const TvDots: React.FC<{ t: number }> = ({ t }) => {
  const r = useRegion();
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Dots t={t} size={r.w * 0.026} />
    </div>
  );
};

const Dots: React.FC<{ t: number; size: number }> = ({ t, size }) => (
  <div style={{ display: 'flex', gap: size * 0.55, marginTop: size * 4 }}>
    {[0, 1, 2].map((i) => (
      <div key={i} style={{ width: size, height: size, background: '#F3ECCB', opacity: Math.floor(t * 3 - i) % 3 === 0 ? 0.45 : 1 }} />
    ))}
  </div>
);

const GothicVhs: React.FC<EditProps> = (props) => (
  <Kinetic
    props={props}
    cfg={{
      frame: 'four3', look: 'vhs', font: 'oldStandard', size: 56, color: '#F4F1E8', reveal: 'word', tilde: true,
      chunk: { maxWords: 5, maxChars: 22 }, width: 0.8, leading: 1.05,
      shadow: '2px 2px 0 rgba(0,0,0,.85), 0 0 10px rgba(0,0,0,.6), 0 0 2px rgba(255,255,255,.4)',
      emph: { level: 2, scale: 1.6 },
    }}
  />
);

export const retroTemplates: Template[] = [
  {
    id: '14-old-tv',
    name: 'Old TV',
    description: 'The video plays on a curved old TV screen (bulge, scanlines, vignette, flicker); huge cream condensed capitals fill the glass on up to three staggered rows and bend with it. Three blinking blocks fill the pauses.',
    timing: 'word by word; the strongest word of each line takes its own bigger row',
    frame: 'square', restyles: true,
    component: OldTv,
  },
  {
    id: '24-gothic-vhs',
    name: 'Gothic VHS',
    description: 'Worn green-grey VHS picture with noise and tracking; embossed white serif words, held notes shown half-sung with "~".',
    timing: 'word by word; held notes hang as "dea~" until the word ends; the strongest words of the clip are bigger',
    frame: 'four3', restyles: true,
    component: GothicVhs,
  },
];
