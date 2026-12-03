import React from 'react';
import { WornDefs } from '../engine/fx';
import { useFonts } from '../engine/fonts';
import { currentPhrase, currentWord, phrases, syllablePart, upper, useTime } from '../engine/lyrics';
import { InRegion, Stage, useRegion, useUnit } from '../engine/Stage';
import type { EditProps } from '../engine/types';
import type { Template } from './types';

const MAROON = '#2E0C14';
const CREAM = '#F2E6AE';
const CRIMSON = '#8E0D2F';

/** 01 — quiet lines build up small; loud lines turn into giant single words on flipping colour blocks */
const Flip: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['anton', 'barlowCondensed']);
  const t = useTime();
  const u = useUnit();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 6, maxChars: 34 }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  let solo: (typeof ps)[number]['words'][number] | null = null;
  if (p) {
    const w = currentWord(p.words, t, 0.45);
    // loud lines go word by word in giant type; in quiet lines only the very strongest words break out
    if (w && (p.loud >= 0.3 || w.emph === 2)) solo = w;
  }
  const flip = solo ? solo.global % 2 === 0 : false;
  const block = solo ? <div style={{ position: 'absolute', inset: 0, background: flip ? CREAM : MAROON }} /> : null;
  return (
    <Stage props={props} frame="letterbox" bg="#000" overPicture={block}>
      <WornDefs amount={4} />
      {ready && solo ? <Giant text={upper(syllablePart(solo, t), ly.lang)} color={flip ? CRIMSON : CREAM} font={f.anton} /> : null}
      {ready && p && !solo ? (
        <InRegion y={0.5} w={0.86}>
          <div style={{ fontFamily: f.barlowCondensed, fontWeight: 400, fontSize: 46 * u, color: CREAM, textAlign: 'center', textShadow: '0 1px 6px rgba(0,0,0,.5)' }}>
            {p.words.filter((w) => t >= w.start - 0.02).map((w) => w.text).join(' ')}
          </div>
        </InRegion>
      ) : null}
    </Stage>
  );
};

const Giant: React.FC<{ text: string; color: string; font: string }> = ({ text, color, font }) => {
  const r = useRegion();
  // Anton capitals are about 0.46em wide on average
  const size = Math.min(r.h * 0.42, (r.w * 0.82) / Math.max(1, text.length * 0.46));
  return (
    <InRegion y={0.5} w={1}>
      <div style={{ fontFamily: font, fontSize: size, lineHeight: 1, color, filter: 'url(#worn)', whiteSpace: 'nowrap' }}>{text}</div>
    </InRegion>
  );
};

export const flipTemplates: Template[] = [
  {
    id: '01-flip-solo',
    name: 'Flip solo',
    description: 'Quiet lines build up in small condensed type; loud lines become giant worn capitals one word at a time on blocks flipping between maroon and cream.',
    timing: 'loud (chorus-like) lines go word by word, syllable by syllable; in quiet lines only the strongest words break out',
    frame: 'letterbox',
    component: Flip,
  },
];
