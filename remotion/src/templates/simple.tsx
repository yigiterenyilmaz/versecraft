import React from 'react';
import { Kinetic, type KineticCfg } from '../engine/Kinetic';
import type { EditProps } from '../engine/types';
import type { Template } from './types';

const soft = (a = 0.45) => `0 2px 10px rgba(0,0,0,${a})`;
const make = (cfg: KineticCfg): React.FC<EditProps> => {
  const C: React.FC<EditProps> = (props) => <Kinetic cfg={cfg} props={props} />;
  return C;
};

export const simpleTemplates: Template[] = [
  {
    id: '03-serif-script',
    name: 'Serif + script',
    description: 'Small white serif words stack up; the rhyme word lands in big yellow calligraphy.',
    timing: 'word by word; the strongest word of each line becomes the script word',
    frame: 'full',
    component: make({
      frame: 'full', font: 'playfair', weight: 400, size: 56, color: '#FFFFFF', reveal: 'word', layout: 'flow', align: 'left', width: 0.27,
      leading: 0.98, chunk: { maxWords: 5, maxChars: 24 }, shadow: soft(0.3),
      emph: { font: 'pinyon', scale: 1.9, color: '#F7D61B', level: 1 },
      slots: [{ x: 0.2, y: 0.33, anchor: 'left' }, { x: 0.42, y: 0.4, anchor: 'left' }, { x: 0.28, y: 0.52, anchor: 'left' }, { x: 0.46, y: 0.3, anchor: 'left' }],
    }),
  },
  {
    id: '07-typewriter-serif',
    name: 'Typewriter serif',
    description: 'Cream soft serif typed letter by letter in the middle of a letterboxed picture.',
    timing: 'letters type out while each word is sung',
    frame: 'letterbox', hook: true,
    component: make({
      frame: 'letterbox', font: 'fraunces', weight: 700, size: 44, color: '#F3E7B0', reveal: 'char', chunk: { maxWords: 7, maxChars: 34 },
      shadow: soft(0.35), hook: { font: 'inter', size: 25, weight: 700 },
    }),
  },
  {
    id: '09-hand-caps',
    name: 'Handwritten caps',
    description: 'Pale yellow handwritten capitals, whole line at once, moving between thirds of the frame.',
    timing: 'one lyric line at a time, ends with a full stop',
    frame: 'full', hook: true,
    component: make({
      frame: 'full', font: 'patrickHandSC', size: 50, color: '#F2E59B', textCase: 'upper', tracking: 0.04, reveal: 'line', suffix: '.',
      chunk: { maxWords: 7, maxChars: 30, hold: 1.4 }, width: 0.78, shadow: soft(0.25),
      slots: [{ x: 0.5, y: 0.24 }, { x: 0.5, y: 0.47 }, { x: 0.5, y: 0.66 }], hook: { font: 'patrickHandSC', size: 46, weight: 400, color: '#F2E59B' },
    }),
  },
  {
    id: '11-tiny-garamond',
    name: 'Tiny Garamond',
    description: 'A very small classic serif line in the centre. Quiet and minimal.',
    timing: 'one line at a time',
    frame: 'full', hook: true,
    component: make({
      frame: 'full', font: 'ebGaramond', size: 36, color: '#FFFFFF', reveal: 'line', chunk: { maxWords: 8, maxChars: 44 }, shadow: soft(0.5),
      hook: { font: 'ebGaramond', size: 30, weight: 400 },
    }),
  },
  {
    id: '12-italic-subs',
    name: 'Italic subtitles',
    description: 'White italic sans at the bottom of a letterboxed picture, each line trailing off with "…".',
    timing: 'one line at a time',
    frame: 'letterbox',
    component: make({
      frame: 'letterbox', font: 'inter', weight: 500, italic: true, size: 36, color: '#FFFFFF', reveal: 'line', suffix: '…',
      chunk: { maxWords: 9, maxChars: 46 }, at: { x: 0.5, y: 0.87 }, shadow: soft(0.6),
    }),
  },
  {
    id: '13-drift-words',
    name: 'Drifting words',
    description: 'Thin small words float up into a wavy line, mixing italic and upright, fading in from faint.',
    timing: 'word by word, each word settles over half a second',
    frame: 'full',
    component: make({
      frame: 'full', font: 'inter', weight: 300, size: 40, color: '#FFFFFF', reveal: 'word', mixItalic: 0.45, wave: 0.32, enter: 'drift',
      enterDur: 0.5, dimNew: true, chunk: { maxWords: 6, maxChars: 32 }, at: { x: 0.47, y: 0.55 }, width: 0.62, shadow: soft(0.35),
    }),
  },
  {
    id: '15-spaced-columns',
    name: 'Spaced columns',
    description: 'Thin lowercase words spread across the width, each popping in at its own place.',
    timing: 'word by word in fixed slots across the line',
    frame: 'full',
    component: make({
      frame: 'full', font: 'inter', weight: 300, size: 34, color: '#FFFFFF', textCase: 'lower', reveal: 'word', layout: 'columns', stable: true,
      width: 0.9, chunk: { maxWords: 5, maxChars: 38 }, shadow: soft(0.4),
    }),
  },
  {
    id: '16-scatter-marker',
    name: 'Scattered marker',
    description: 'White felt-tip capitals, loosely spaced and tilted, piling up word by word.',
    timing: 'word by word',
    frame: 'full',
    component: make({
      frame: 'full', font: 'shadowsTwo', size: 60, color: '#FFFFFF', textCase: 'upper', reveal: 'word', layout: 'scatter', width: 0.8,
      chunk: { maxWords: 6, maxChars: 30 }, at: { x: 0.5, y: 0.3 }, shadow: soft(0.3), leading: 1.25,
    }),
  },
  {
    id: '17-cream-serif-line',
    name: 'Cream serif line',
    description: 'Lowercase cream serif building one centred line word by word.',
    timing: 'word by word',
    frame: 'full',
    component: make({
      frame: 'full', font: 'gelasio', size: 40, color: '#F6EED2', textCase: 'lower', reveal: 'word', chunk: { maxWords: 7, maxChars: 34 }, shadow: soft(0.4),
    }),
  },
  {
    id: '18-soft-subs',
    name: 'Soft subtitles',
    description: 'Light cream geometric sans near the bottom, fading softly between lines.',
    timing: 'one line at a time with a short fade',
    frame: 'full',
    component: make({
      frame: 'full', font: 'poppins', weight: 400, size: 42, color: '#F0E6C0', reveal: 'line', enter: 'fade', enterDur: 0.18, exit: 'fade', exitDur: 0.2,
      chunk: { maxWords: 8, maxChars: 40 }, at: { x: 0.5, y: 0.74 }, shadow: '0 0 6px rgba(0,0,0,.75), 0 2px 12px rgba(0,0,0,.55)',
    }),
  },
  {
    id: '19-condensed-center',
    name: 'Condensed centre',
    description: 'Plain white condensed sans across the middle, like a home-video lyric overlay.',
    timing: 'one line at a time',
    frame: 'full',
    component: make({
      frame: 'full', font: 'barlowCondensed', weight: 500, size: 46, color: '#FFFFFF', reveal: 'line', chunk: { maxWords: 8, maxChars: 38 }, shadow: soft(0.55),
    }),
  },
  {
    id: '20-cinzel-stack',
    name: 'Engraved caps',
    description: 'Wide-spaced engraved capitals in soft grey, rows building up near the top.',
    timing: 'word by word',
    frame: 'full',
    component: make({
      frame: 'full', font: 'cinzel', weight: 400, size: 46, color: '#E6E6E6', opacity: 0.88, tracking: 0.06, reveal: 'word', leading: 1.35,
      chunk: { maxWords: 7, maxChars: 34 }, at: { x: 0.5, y: 0.2 }, width: 0.92, shadow: soft(0.6),
    }),
  },
  {
    id: '21-yellow-word',
    name: 'One yellow word',
    description: 'A single small bold yellow word at a time, with an optional caption in the top bar.',
    timing: 'only the word being sung',
    frame: 'letterbox', hook: true,
    component: make({
      frame: 'letterbox', font: 'inter', weight: 700, size: 40, color: '#F5E50A', reveal: 'single', chunk: { hold: 0.35 }, shadow: soft(0.5),
      hook: { font: 'inter', size: 30, weight: 700 },
    }),
  },
  {
    id: '22-orange-ladder',
    name: 'Orange ladder',
    description: 'Warm orange high-contrast serif, one word per row in a tight staircase, blurring away.',
    timing: 'word by word; each phrase takes a new corner',
    frame: 'full',
    component: make({
      frame: 'full', font: 'gloock', size: 86, color: '#E8902A', textCase: 'lower', reveal: 'word', layout: 'stack', stairs: 0.45, leading: 0.78,
      align: 'left', width: 0.5, exit: 'blur', exitDur: 0.45, chunk: { maxWords: 6, maxChars: 30 },
      slots: [{ x: 0.12, y: 0.3, anchor: 'left' }, { x: 0.52, y: 0.62, anchor: 'left' }, { x: 0.18, y: 0.66, anchor: 'left' }, { x: 0.5, y: 0.26, anchor: 'left' }],
    }),
  },
  {
    id: '23-gold-caps-word',
    name: 'Gold caps word',
    description: 'One gold serif capital word at a time, always the same size, dead centre.',
    timing: 'only the word being sung',
    frame: 'full',
    component: make({
      frame: 'full', font: 'cormorant', weight: 600, size: 64, color: '#F2CF1D', textCase: 'upper', tracking: 0.03, reveal: 'single', chunk: { hold: 0.5 }, shadow: soft(0.3),
    }),
  },
  {
    id: '26-yellow-soft-word',
    name: 'Soft yellow word',
    description: 'One rounded yellow word at a time over home-video footage.',
    timing: 'only the word being sung',
    frame: 'full',
    component: make({
      frame: 'full', font: 'nunito', weight: 700, size: 58, color: '#F2E93F', reveal: 'single', chunk: { hold: 0.4 }, shadow: soft(0.45),
    }),
  },
  {
    id: '28-glow-block',
    name: 'Glow block',
    description: 'Big pale-blue condensed lines in a left block with a cold glow, on black-and-white footage.',
    timing: 'one phrase at a time',
    frame: 'full', restyles: true,
    component: make({
      frame: 'full', grade: 'grayscale(1) contrast(1.12) brightness(.92)', font: 'pathway', size: 96, color: '#DDE6FF', reveal: 'line', align: 'left',
      width: 0.6, leading: 1.0, chunk: { maxWords: 6, maxChars: 22, balance: true }, at: { x: 0.08, y: 0.5, anchor: 'left' },
      shadow: '0 0 14px rgba(140,165,255,.75), 0 0 3px rgba(200,215,255,.9)',
    }),
  },
  {
    id: '29-gold-condensed-line',
    name: 'Gold condensed line',
    description: 'Warm gold condensed sans line over night footage.',
    timing: 'one line at a time',
    frame: 'full',
    component: make({
      frame: 'full', font: 'barlowCondensed', weight: 500, size: 58, color: '#F3C85A', reveal: 'line', chunk: { maxWords: 7, maxChars: 34 }, at: { x: 0.5, y: 0.45 }, shadow: soft(0.5),
    }),
  },
  {
    id: '31-semibold-groups',
    name: 'Semibold groups',
    description: 'Small white semibold words in short groups with a soft shadow.',
    timing: 'short groups split at pauses',
    frame: 'full',
    component: make({
      frame: 'full', font: 'openSans', weight: 600, size: 42, color: '#FFFFFF', reveal: 'line', chunk: { maxWords: 4, maxChars: 26, gap: 0.3 }, shadow: '0 2px 6px rgba(0,0,0,.55)',
    }),
  },
  {
    id: '32-film-subs',
    name: 'Film subtitles',
    description: 'Times-style white subtitles in the lower third, like a film with dialogue.',
    timing: 'one line at a time, trailing "..."',
    frame: 'full',
    component: make({
      frame: 'full', font: 'tinos', size: 44, color: '#FFFFFF', reveal: 'line', suffix: '...', chunk: { maxWords: 8, maxChars: 42 }, at: { x: 0.5, y: 0.8 },
      shadow: '0 0 5px rgba(0,0,0,.95), 0 0 2px #000, 0 2px 10px rgba(0,0,0,.6)',
    }),
  },
  {
    id: '33-terminal-type',
    name: 'Terminal typing',
    description: 'Small monospace text typed letter by letter at the top left with a blinking block cursor.',
    timing: 'letters type out while sung; lines pile up',
    frame: 'full',
    component: make({
      frame: 'full', font: 'courierPrime', size: 36, color: '#FFFFFF', reveal: 'char', cursor: true, align: 'left', leading: 1.25, breakLines: true,
      chunk: { maxWords: 14, maxChars: 64, acrossLines: true, gap: 1.6 }, width: 0.72, at: { x: 0.08, y: 0.3, anchor: 'top-left' }, shadow: '0 1px 4px rgba(0,0,0,.5)',
    }),
  },
  {
    id: '34-whisper-caps',
    name: 'Whisper caps',
    description: 'Tiny, widely spaced serif capitals, half transparent, fading in and out.',
    timing: 'one line at a time with slow fades',
    frame: 'letterbox',
    component: make({
      frame: 'letterbox', font: 'cinzel', size: 28, color: '#EDE6D6', opacity: 0.9, tracking: 0.22, textCase: 'upper', reveal: 'line', enter: 'fade',
      enterDur: 0.45, exit: 'fade', exitDur: 0.45, chunk: { maxWords: 8, maxChars: 44 }, shadow: soft(0.5),
    }),
  },
  {
    id: '35-red-justified',
    name: 'Red justified',
    description: 'Dark red bold lowercase words fill a fixed justified box, appearing one by one in place.',
    timing: 'word by word in their final places',
    frame: 'full',
    component: make({
      frame: 'full', font: 'arimo', weight: 700, size: 70, color: '#A0101E', textCase: 'lower', reveal: 'word', layout: 'justify', stable: true, leading: 1.05,
      width: 0.62, chunk: { maxWords: 6, maxChars: 30 }, at: { x: 0.5, y: 0.36 },
    }),
  },
];
