import React from 'react';
import { WornDefs } from '../engine/fx';
import { useFonts } from '../engine/fonts';
import { currentPhrase, currentWord, phrases, syllablePart, upper, useTime } from '../engine/lyrics';
import { useVideoConfig } from 'remotion';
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
  const ps = React.useMemo(() => phrases(ly, { maxWords: 6, maxChars: 34, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  let solo: (typeof ps)[number]['words'][number] | null = null;
  if (p) {
    const w = currentWord(p.words, t, 0.45);
    // as in the reference: in lines sung with force the stressed and strong words break out giant
    // (NEVER, ONE, YOU); in quiet lines only a held, strongest word does; the rest builds up small
    if (w && ((p.loud >= 0 && (w.emph >= 1 || w.score >= 0.8)) || (w.emph === 2 && w.held))) solo = w;
  }
  // as in the reference, the first part of the edit plays on flat colour blocks that flip with every new word
  // (cream with crimson type, maroon with cream type); after that the picture comes in under the same type
  const { durationInFrames, fps } = useVideoConfig();
  const blocks = t < (durationInFrames / fps) * 0.55;
  const lastShown = p ? p.words.filter((w) => t >= w.start - 0.02).pop() : undefined;
  const key = solo ?? lastShown;
  const flip = key ? key.global % 2 === 0 : p ? p.i % 2 === 0 : false;
  const onBlock = blocks || !!solo;
  const block = onBlock && (solo || p) ? <div style={{ position: 'absolute', inset: 0, background: flip ? CREAM : MAROON }} /> : null;
  const ink = onBlock && flip ? CRIMSON : CREAM;
  return (
    <Stage props={props} frame="letterbox" bg="#000" overPicture={block}>
      <WornDefs amount={4} />
      {ready && solo ? <Giant text={upper(syllablePart(solo, t), ly.lang).replace(/[.,!?;:…"]+$/, '')} color={ink} font={f.anton} /> : null}
      {ready && p && !solo ? (
        <InRegion y={0.5} w={0.86}>
          <div style={{ fontFamily: f.barlowCondensed, fontWeight: 300, fontSize: 80 * u, color: ink, textAlign: 'center', textShadow: onBlock ? undefined : '0 1px 6px rgba(0,0,0,.5)' }}>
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
    description: 'Flat blocks flip between maroon and cream with every word: quiet lines build up in small condensed type, loud ones become giant worn capitals one word at a time; later the picture comes in under the same type.',
    timing: 'loud (chorus-like) lines go word by word, syllable by syllable; in quiet lines only the strongest words break out',
    frame: 'letterbox',
    component: Flip,
  },
];
