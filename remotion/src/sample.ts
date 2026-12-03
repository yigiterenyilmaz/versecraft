import type { Lyrics } from './engine/types';

// original placeholder lines (not from any song), timed like a slow verse and a loud chorus
const raw: [string, number, number][] = [
  ['I kept the light on', 0.4, 2.6],
  ['even when the night was long', 2.9, 5.6],
  ['we were never lost', 6.2, 8.4],
  ['only far from home', 8.7, 11.4],
];

const STOP = new Set(['i', 'the', 'on', 'when', 'was', 'we', 'were', 'from', 'even', 'only']);

export const sampleLyrics: Lyrics = {
  duration: 12.5,
  tempo: 92,
  beats: Array.from({ length: 19 }, (_, i) => +(0.3 + i * 0.652).toFixed(3)),
  lang: 'en',
  lines: raw.map(([text, a, b], li) => {
    const ws = text.split(' ');
    const step = (b - a) / ws.length;
    const words = ws.map((w, i) => {
      const last = i === ws.length - 1;
      const score = (STOP.has(w.toLowerCase()) ? -0.8 : 0.6) + (last ? 0.6 : 0) + w.length * 0.05;
      return { text: w, start: +(a + i * step).toFixed(3), end: +(a + (i + 1) * step - 0.04 + (last ? 0.3 : 0)).toFixed(3), score, emph: 0 as 0 | 1 | 2, held: last, beat: i % 2 === 0 };
    });
    const top = words.reduce((m, w) => (w.score > m.score ? w : m), words[0]);
    top.emph = li >= 2 ? 2 : 1;
    return { start: a, end: b, text, loud: li >= 2 ? 0.9 : -0.6, words };
  }),
};
