import { random, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Lyrics, WordRef } from './types';

export const useTime = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return frame / fps;
};

export const allWords = (ly: Lyrics): WordRef[] => {
  const out: WordRef[] = [];
  ly.lines.forEach((l, li) =>
    l.words.forEach((w, wi) =>
      out.push({ ...w, line: li, index: wi, first: wi === 0, last: wi === l.words.length - 1, global: out.length }),
    ),
  );
  return out;
};

export type Phrase = {
  i: number;
  line: number;
  words: WordRef[];
  start: number;
  end: number;
  /** the phrase stays on screen until here (next phrase or a short hold after its last word) */
  hide: number;
  loud: number;
  /** the line goes on in the next phrase */
  continues: boolean;
};

export type ChunkOpts = {
  /** most words in one phrase */
  maxWords?: number;
  /** most characters in one phrase */
  maxChars?: number;
  /** a silence longer than this (s) inside a line starts a new phrase */
  gap?: number;
  /** how long a phrase stays after its last word when nothing follows (s) */
  hold?: number;
  /** split long phrases into halves instead of filling greedily */
  balance?: boolean;
  /** let one phrase run over several lyric lines (until maxWords / maxChars) */
  acrossLines?: boolean;
  /** cut lines so every phrase ends on a strong word (stressed, content word, before punctuation), never on "the" or "upon" */
  endOnStrong?: boolean;
};

// small function words in the languages we see most; a phrase should not end on one of them
const WEAK = new Set(
  `a an the and or but so to of in on at by for from with as is are was were be am i me my you your he she it we they his her its our their this that these those
upon into onto over under than then if when while just not no do does did have has had will would can could should all some any
because cause 'cause till until 'til like about what where who how why there here gonna wanna i'm you're it's
ve ile da de ki bir bu şu o ben sen biz siz onlar mi mı mu mü için gibi ama fakat çok daha en ne
el la los las un una y o de del en con por para que se lo mi tu su
le la les un une et ou de du des en au aux à que qui je tu il elle ne pas
der die das ein eine und oder zu mit von im in an auf ich du er sie es nicht`.split(/\s+/),
);
const bare = (t: string) => t.toLocaleLowerCase().replace(/[^\p{L}\p{N}']+/gu, '');
/** how good a word is as the last (biggest) word of a phrase */
export const phraseEndStrength = (w: { text: string; score: number; emph: number }) =>
  w.score + 0.6 * w.emph + (/[.,!?;:…]$/.test(w.text) ? 0.8 : 0) - (WEAK.has(bare(w.text)) ? 1.6 : 0) + Math.min(bare(w.text).length, 7) * 0.06;

/** split a run of words into phrases of at most maxW words / maxC chars, choosing the cuts so each phrase ends strong */
const splitStrong = (lw: WordRef[], maxW: number, maxC: number): WordRef[][] => {
  const n = lw.length;
  const best: number[] = [0];
  const from: number[] = [0];
  for (let j = 1; j <= n; j++) {
    best[j] = Infinity;
    for (let i = j - 1; i >= 0 && j - i <= maxW; i--) {
      const chars = lw.slice(i, j).reduce((a, x) => a + x.text.length + 1, -1);
      if (j - i > 1 && chars > maxC) break;
      // every phrase costs a little, a weak last word costs more: cut only when a line is too long or ends weak
      const c = best[i] + 0.6 + Math.max(0, 1.5 - phraseEndStrength(lw[j - 1])) + (j - i === 1 ? 0.5 : 0);
      if (c < best[j]) {
        best[j] = c;
        from[j] = i;
      }
    }
  }
  const out: WordRef[][] = [];
  for (let j = n; j > 0; j = from[j]) out.unshift(lw.slice(from[j], j));
  return out;
};

/** split lyric lines into on-screen phrases */
export const phrases = (ly: Lyrics, o: ChunkOpts = {}): Phrase[] => {
  const maxW = o.maxWords ?? 8;
  const maxC = o.maxChars ?? 40;
  const gap = o.gap ?? 0.9;
  const hold = o.hold ?? 1.2;
  const words = allWords(ly);
  const groups: { line: number; words: WordRef[] }[] = [];
  const sources = o.acrossLines ? [words] : ly.lines.map((_, li) => words.filter((w) => w.line === li));
  sources.forEach((lw) => {
    const li = lw.length ? lw[0].line : 0;
    let parts: WordRef[][] = [[]];
    lw.forEach((w, k) => {
      const cur = parts[parts.length - 1];
      const chars = cur.reduce((s, x) => s + x.text.length + 1, 0) + w.text.length;
      const pause = k > 0 && w.start - lw[k - 1].end > gap;
      if (cur.length && (pause || (!o.endOnStrong && (cur.length >= maxW || chars > maxC)))) parts.push([w]);
      else cur.push(w);
    });
    if (o.endOnStrong) parts = parts.flatMap((p) => (p.length > 1 ? splitStrong(p, maxW, maxC) : [p]));
    if (o.balance) {
      parts = parts.flatMap((p) => {
        const chars = p.reduce((s, x) => s + x.text.length + 1, 0);
        if (p.length < 4 || chars <= maxC * 0.75) return [p];
        const h = Math.ceil(p.length / 2);
        return [p.slice(0, h), p.slice(h)];
      });
    }
    parts.filter((p) => p.length).forEach((p) => groups.push({ line: li, words: p }));
  });
  return groups.map((g, i) => {
    const next = groups[i + 1];
    const end = g.words[g.words.length - 1].end;
    const start = g.words[0].start;
    const hide = next ? Math.min(next.words[0].start, Math.max(end + hold, end)) : Math.min(ly.duration, end + hold + 2);
    return {
      i,
      line: g.line,
      words: g.words,
      start,
      end,
      hide: next && next.words[0].start - end < 0.35 ? next.words[0].start : hide,
      loud: ly.lines[g.line].loud,
      continues: !!next && next.line === g.line,
    };
  });
};

export const currentPhrase = (ps: Phrase[], t: number): Phrase | null => {
  for (let k = ps.length - 1; k >= 0; k--) {
    if (t >= ps[k].start - 0.02) return t < ps[k].hide ? ps[k] : null;
  }
  return null;
};

/** the word being sung now, or the last one sung, kept until `hold` seconds after it ends */
export const currentWord = <T extends WordRef>(ws: T[], t: number, hold = 0.6): T | null => {
  for (let k = ws.length - 1; k >= 0; k--) {
    if (t >= ws[k].start - 0.02) {
      const next = ws[k + 1];
      const until = next ? Math.min(next.start, ws[k].end + hold) : ws[k].end + hold;
      return t < Math.max(until, ws[k].end) ? ws[k] : null;
    }
  }
  return null;
};

export const shown = (w: { start: number }, t: number) => t >= w.start - 0.02;

/** 0..1 progress of t through [a, b] */
export const prog = (t: number, a: number, b: number) => (b <= a ? (t >= a ? 1 : 0) : Math.min(1, Math.max(0, (t - a) / (b - a))));

/** rough syllables: groups of consonants + vowels, for revealing a held word piece by piece */
export const syllables = (word: string): string[] => {
  const m = word.match(/[^aeiouyıöüâêîôûàèéíóúAEIOUYIİÖÜ]*[aeiouyıöüâêîôûàèéíóúAEIOUYIİÖÜ]+(?:[^aeiouyıöüâêîôûàèéíóúAEIOUYIİÖÜ]*$|[^aeiouyıöüâêîôûàèéíóúAEIOUYIİÖÜ](?=[^aeiouyıöüâêîôûàèéíóúAEIOUYIİÖÜ]))?/g);
  if (!m || m.join('') !== word) return [word];
  return m;
};

/** the visible part of a word that is revealed syllable by syllable while it is sung */
export const syllablePart = (w: { text: string; start: number; end: number }, t: number) => {
  const syl = syllables(w.text);
  if (syl.length < 2) return w.text;
  const p = prog(t, w.start, w.start + (w.end - w.start) * 0.8);
  const n = Math.max(1, Math.ceil(p * syl.length - 1e-6));
  return syl.slice(0, n).join('');
};

/** characters typed so far, for typewriter reveals */
export const typed = (w: { text: string; start: number; end: number }, t: number, speed = 1) => {
  const dur = Math.max(0.12, Math.min(w.end - w.start, 0.06 * w.text.length + 0.1)) / speed;
  return w.text.slice(0, Math.ceil(prog(t, w.start, w.start + dur) * w.text.length));
};

export const rnd = (seed: string | number, lo = 0, hi = 1) => lo + random(String(seed)) * (hi - lo);

/** keep the case rules of Turkish when upper-casing (i -> İ, ı -> I) */
export const upper = (s: string, lang?: string) => (lang === 'tr' || lang === 'az' ? s.toLocaleUpperCase('tr') : s.toUpperCase());
export const lower = (s: string, lang?: string) => (lang === 'tr' || lang === 'az' ? s.toLocaleLowerCase('tr') : s.toLowerCase());

export const stripPunct = (s: string) => s.replace(/[.,!?;:"“”]+$/g, '');

export const nearBeat = (beats: number[], t: number, win = 0.12) => beats.some((b) => t >= b && t - b < win);
