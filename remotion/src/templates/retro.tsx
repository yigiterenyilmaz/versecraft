import React from 'react';
import { CrtScreen } from '../engine/fx';
import { useFonts } from '../engine/fonts';
import { Kinetic } from '../engine/Kinetic';
import { currentPhrase, phrases, upper, useTime } from '../engine/lyrics';
import { Stage, useUnit } from '../engine/Stage';
import type { EditProps } from '../engine/types';
import type { Template } from './types';

/** 14 — the whole picture plays on an old curved TV; condensed caps pile up inside the screen */
const OldTv: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['bebas']);
  const t = useTime();
  const u = useUnit();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 6, maxChars: 26, hold: 1.0 }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  const idle = ready && !p;
  // rows: plain words share a row, the stressed word gets a row of its own and is bigger
  const rows: { text: string; big: boolean }[] = [];
  if (p) {
    p.words
      .filter((w) => t >= w.start - 0.02)
      .forEach((w) => {
        const txt = upper(w.text, ly.lang);
        const cur = rows[rows.length - 1];
        if (w.emph >= 1) rows.push({ text: txt, big: true });
        else if (cur && !cur.big && cur.text.length + txt.length < 13) cur.text += ' ' + txt;
        else rows.push({ text: txt, big: false });
      });
  }
  const screenText = (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {p ? (
        <div style={{ transform: `rotate(${p.i % 2 ? 1.6 : -2.2}deg)`, display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 0.96 }}>
          {rows.map((r, i) => (
            <div key={i} style={{ fontFamily: f.bebas, fontSize: (r.big ? 150 : 112) * u, color: '#F3ECCB', letterSpacing: '0.01em', whiteSpace: 'nowrap', textShadow: '0 2px 6px rgba(0,0,0,.35)' }}>
              {r.text}
            </div>
          ))}
        </div>
      ) : null}
      {idle ? <Dots t={t} size={26 * u} /> : null}
    </div>
  );
  return (
    <Stage props={props} frame="square" bg="#050505" overPicture={screenText} wrapPicture={(pic, r) => <CrtScreen r={r}>{pic}</CrtScreen>} />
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
    description: 'The video plays on a curved old TV screen (bulge, scanlines, vignette, flicker); cream condensed capitals pile up inside the glass and bend with it. Three blinking blocks fill the pauses.',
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
