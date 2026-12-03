/* Templates 38+: each one measured frame by frame from its reference before it was written.
 * Sizes are given as shares of the picture (r.w / r.h) or in design px on the short side (u), as noted. */
import React from 'react';
import { measureText } from '@remotion/layout-utils';
import { useFonts } from '../engine/fonts';
import { type Phrase, allWords, currentPhrase, currentWord, lower, phrases, prog, rnd, syllablePart, upper, useTime } from '../engine/lyrics';
import { Stage, useRegion, useUnit } from '../engine/Stage';
import { WornDefs } from '../engine/fx';
import type { EditProps, WordRef } from '../engine/types';
import type { Template } from './types';
import { Kinetic, type KineticCfg } from '../engine/Kinetic';

const make = (cfg: KineticCfg): React.FC<EditProps> => {
  const C: React.FC<EditProps> = (props) => <Kinetic cfg={cfg} props={props} />;
  return C;
};

const mix = (a: string, b: string, k: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a);
  const y = p(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`;
};
/** when each character of a phrase appears: spread over its word's sung time */
const charTimes = (ws: WordRef[]) =>
  ws.map((w) => {
    const dur = Math.max(0.12, Math.min(w.end - w.start, 0.065 * w.text.length + 0.12));
    return Array.from(w.text, (_, i) => w.start + (dur * i) / Math.max(1, w.text.length));
  });

/* ------------------------------------------------------------------ 38 golden subtitle
 * Reference: landscape ride at sunset, one lyric line as a subtitle. Measured on the 1916x1078 frame:
 *  - Montserrat Medium, cap height 0.030 of the height (font 0.043h), centred, baseline at 0.94 of the height
 *  - letters are typed with the voice, each fading in over ~0.12 s (a soft leading edge)
 *  - the line starts orange (#E2771F) and warms to gold (#EBBE2A) over its first ~0.9 s
 *  - it stays until the next line and fades out over ~1.2 s when the singing stops */
const GoldenSub: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['montserrat']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 9, maxChars: 44, gap: 1.2, hold: 1.4, endOnStrong: true, acrossLines: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="full">{p ? <GoldenBody p={p} t={t} family={f.montserrat} /> : null}</Stage>;
};
const GoldenBody: React.FC<{ p: Phrase; t: number; family: string }> = ({ p, t, family }) => {
  const r = useRegion();
  const times = React.useMemo(() => charTimes(p.words), [p]);
  // the whole line has to fit: measured, so a narrow (portrait) frame gets a smaller line
  const line = p.words.map((w) => w.text).join(' ');
  const w43 = measureText({ text: line, fontFamily: family, fontSize: r.h * 0.043, fontWeight: '500' }).width;
  const size = r.h * 0.043 * Math.min(1, (r.w * 0.92) / Math.max(1, w43));
  const color = mix('#E2771F', '#EBBE2A', prog(t, p.start, p.start + 0.9));
  const out = 1 - prog(t, p.hide - 1.2, p.hide);
  return (
    <div
      style={{
        position: 'absolute', left: r.x, width: r.w, top: r.y + r.h * 0.94 - size * 0.86, textAlign: 'center', fontFamily: family, fontWeight: 500,
        fontSize: size, lineHeight: 1, color, whiteSpace: 'pre', opacity: out, textShadow: '0 1px 4px rgba(0,0,0,.35)',
      }}
    >
      {p.words.map((w, wi) => (
        <React.Fragment key={w.global}>
          {wi ? ' ' : ''}
          {/* like the reference, no full stop at the end of the line */}
          {Array.from(wi === p.words.length - 1 ? w.text.replace(/[.]+$/, '') : w.text).map((ch, ci) => (
            <span key={ci} style={{ opacity: prog(t, times[wi][ci] - 0.02, times[wi][ci] + 0.12) }}>
              {ch}
            </span>
          ))}
        </React.Fragment>
      ))}
    </div>
  );
};

/* ------------------------------------------------------------------ 39 clean subtitle with an italic intro
 * Reference: portrait, a face in low light. Measured on the 1080x1920 frame:
 *  - Montserrat Regular, white, font 0.0325 of the width, centred on the middle of the frame (y 0.5)
 *  - a whole line at a time, hard cuts, gone in the pauses between lines
 *  - before the song, the caption sits in the same place in italic, one sentence after the other
 *    ("When life is life-ing a little too hard," / "Linkin Park reminds us:") */
const CleanSub: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['montserrat', 'montserratItalic']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 9, maxChars: 44, gap: 0.8, hold: 0.6, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  // the caption: split into sentences, shown one after the other before the first sung line
  const hook = String(props.options?.hook || '').trim();
  const cards = hook ? hook.split(/\s*\|\s*|(?<=[.:!?,])\s+(?=[A-Z])/).filter(Boolean) : [];
  const first = ps.length ? ps[0].start : ly.duration;
  const span = Math.max(1.6, Math.min(2.4, (first - 0.1) / Math.max(1, cards.length)));
  const card = ready && !p && cards.length && t < first - 0.1 ? cards[Math.min(cards.length - 1, Math.floor(t / span))] : null;
  return (
    <Stage props={props} frame="full">
      {p || card ? <CleanLine text={p ? p.words.map((w) => w.text).join(' ') : card!} italic={!p} family={f.montserrat} /> : null}
    </Stage>
  );
};
const CleanLine: React.FC<{ text: string; italic: boolean; family: string }> = ({ text, italic, family }) => {
  const r = useRegion();
  const size = Math.min(r.w * 0.0325, (r.w * 0.9) / Math.max(1, text.length * 0.56));
  return (
    <div
      style={{
        position: 'absolute', left: r.x + r.w * 0.04, width: r.w * 0.92, top: r.y + r.h * 0.5, transform: 'translateY(-50%)', textAlign: 'center',
        fontFamily: family, fontWeight: 400, fontStyle: italic ? 'italic' : 'normal', fontSize: size, lineHeight: 1.2, color: '#FFFFFF',
        textShadow: '0 1px 6px rgba(0,0,0,.45)',
      }}
    >
      {text}
    </div>
  );
};

/* ------------------------------------------------------------------ 40 justified rows
 * Reference: landscape, red night wall, a red sun above. Measured on the 1920x1080 frame:
 *  - Roboto Condensed, white, lower case, no punctuation; font 86 design px (0.08 of the height on a landscape frame)
 *  - up to three rows of two words ("let's turn" / "forever you" / "and me"; a third word only if one is tiny,
 *    "love is free"), at most ~13 characters; each row of two or more words
 *    is spread to the width of the widest row, so short rows get wide gaps; a one-word row stays left
 *  - the block starts at 0.40 of the width (centred for a 13-character row), first baseline at 0.466 of the height,
 *    rows 1.22 font sizes apart
 *  - words appear in their final place as they are sung; the next phrase replaces the block */
const JustRows: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['robotoCondensed']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 6, maxChars: 38, gap: 0.9, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="full">{p ? <JustBody p={p} t={t} family={f.robotoCondensed} lang={ly.lang} /> : null}</Stage>;
};
const JustBody: React.FC<{ p: Phrase; t: number; family: string; lang?: string }> = ({ p, t, family, lang }) => {
  const r = useRegion();
  const u = useUnit();
  const fs = 86 * u;
  const label = (w: WordRef) => lower(w.text, lang).replace(/[.,!?;:…"]+/g, '');
  const placed = React.useMemo(() => {
    const width = (s: string) => measureText({ text: s, fontFamily: family, fontSize: fs, fontWeight: '400' }).width;
    // rows of at most ~13 characters, three rows at most (a longer phrase was already cut shorter)
    const rows: WordRef[][] = [];
    p.words.forEach((w) => {
      const cur = rows[rows.length - 1];
      const len = cur ? cur.reduce((a, x) => a + label(x).length + 1, 0) + label(w).length : 0;
      const tiny = cur && [...cur, w].some((x) => label(x).length <= 2);
      if (cur && len <= 13 && (cur.length < 2 || (cur.length === 2 && tiny))) cur.push(w);
      else rows.push([w]);
    });
    const ws = rows.map((row) => row.map((w) => width(label(w))));
    const natural = ws.map((row) => row.reduce((a, b) => a + b, 0) + fs * 0.25 * (row.length - 1));
    const W = Math.max(...natural);
    const left = r.x + Math.max(r.w * 0.04, r.w / 2 - fs * 2.65);
    const out: { w: WordRef; x: number; y: number }[] = [];
    rows.forEach((row, ri) => {
      const gap = row.length > 1 ? (W - ws[ri].reduce((a, b) => a + b, 0)) / (row.length - 1) : 0;
      let x = left;
      row.forEach((w, k) => {
        out.push({ w, x, y: r.y + r.h * 0.466 + ri * fs * 1.22 });
        x += ws[ri][k] + gap;
      });
    });
    return out;
  }, [p, r, family, fs, lang]);
  return (
    <>
      {placed.map((q) =>
        t >= q.w.start - 0.02 ? (
          <div key={q.w.global} style={{ position: 'absolute', left: q.x, top: q.y - fs * 0.78, fontFamily: family, fontWeight: 400, fontSize: fs, lineHeight: 1, letterSpacing: '-0.015em', color: '#FFFFFF', whiteSpace: 'nowrap', textShadow: '0 1px 6px rgba(0,0,0,.35)' }}>
            {label(q.w)}
          </div>
        ) : null,
      )}
    </>
  );
};

/* ------------------------------------------------------------------ 41 glow serif with a giant word
 * Reference: landscape mountains, 1080x608. Measured:
 *  - Gelasio Bold (Georgia's shapes), pale yellow #FBF1B5 with a soft warm glow
 *  - normal phrases (up to three words) build up word by word, centred, baseline at 0.53 of the height,
 *    font 0.081 of the height (87 design px)
 *  - the strongest word of the first phrase, and later any held strongest word, takes over: in capitals as wide as 0.89 of the picture (cap at most 0.21 of the height),
 *    baseline 0.605; the words before it sit small at the top left (x 0.053, baseline 0.35),
 *    the words after it small under its right half (x 0.67, baseline 0.71) */
const SERIF_YELLOW = '#FBF1B5';
const GLOW41 = '0 0 10px rgba(255,236,160,.35), 0 1px 3px rgba(0,0,0,.25)';
const GlowGiant: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['gelasio']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 4, maxChars: 22, gap: 0.8, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="full">{p ? <GlowBody p={p} t={t} family={f.gelasio} lang={ly.lang} /> : null}</Stage>;
};
const GlowBody: React.FC<{ p: Phrase; t: number; family: string; lang?: string }> = ({ p, t, family, lang }) => {
  const r = useRegion();
  const u = useUnit();
  const fs = Math.min(87 * u, r.h * 0.081);
  const vis = p.words.filter((w) => t >= w.start - 0.02);
  // the edit opens on a giant word (the strongest of the first phrase, as "ANYTIME"); later only a held strongest word goes giant
  const letters = (w: WordRef) => w.text.replace(/[^\p{L}]/gu, '').length;
  const giant =
    p.i === 0
      ? [...p.words].filter((w) => letters(w) >= 4).sort((a, b) => b.score + (b.end - b.start) - (a.score + (a.end - a.start)))[0]
      : p.words.find((w) => w.emph === 2 && w.held && letters(w) >= 4);
  const base: React.CSSProperties = { position: 'absolute', fontFamily: family, fontWeight: 700, color: SERIF_YELLOW, lineHeight: 1, whiteSpace: 'nowrap', textShadow: GLOW41 };
  if (giant && t >= giant.start - 0.02) {
    const word = upper(giant.text.replace(/[.,!?;:…"]+/g, ''), lang);
    const w100 = measureText({ text: word, fontFamily: family, fontSize: 100, fontWeight: '700' }).width;
    const size = Math.min((r.w * 0.89 * 100) / Math.max(1, w100), (r.h * 0.21) / 0.69);
    const width = (w100 * size) / 100;
    const left = r.x + (r.w - width) / 2;
    const before = vis.filter((w) => w.global < giant.global).map((w) => w.text).join(' ');
    const after = vis.filter((w) => w.global > giant.global).map((w) => w.text).join(' ');
    return (
      <>
        {before ? <div style={{ ...base, left: Math.max(r.x + r.w * 0.04, left), top: r.y + r.h * 0.35 - fs * 0.78, fontSize: fs }}>{before}</div> : null}
        <div style={{ ...base, left, top: r.y + r.h * 0.605 - size * 0.69 - size * 0.09, fontSize: size }}>{word}</div>
        {after ? <div style={{ ...base, left: r.x + r.w * 0.67, top: r.y + r.h * 0.71 - fs * 0.78, fontSize: fs }}>{after}</div> : null}
      </>
    );
  }
  return (
    <div style={{ ...base, left: r.x, width: r.w, textAlign: 'center', top: r.y + r.h * 0.53 - fs * 0.78, fontSize: fs }}>
      {(giant ? vis.filter((w) => w.global < giant.global) : vis).map((w) => w.text).join(' ')}
    </div>
  );
};

/* ------------------------------------------------------------------ 43 marker words, two loose rows
 * Reference: 4:3 street shots, 1440x1080. Measured:
 *  - thin felt-tip capitals (Shadows Into Light Two), white, cap height 0.073 of the height (font 112 design px)
 *  - a phrase of up to six words in two rows: up to three words on top (baseline ~0.26 of the height),
 *    the rest under it, started ~0.12 of the width further right (baseline ~0.47)
 *  - wide gaps (~0.7 of the font size); every word sits a little higher or lower (±0.03 of the height)
 *    and turns a few degrees, fixed per word
 *  - the top row is centred a little left of the middle (0.49); words appear in place as they are sung */
const MarkerRows: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['shadowsTwo']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 6, maxChars: 30, gap: 0.9, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="full">{p ? <MarkerBody p={p} t={t} family={f.shadowsTwo} lang={ly.lang} /> : null}</Stage>;
};
const MarkerBody: React.FC<{ p: Phrase; t: number; family: string; lang?: string }> = ({ p, t, family, lang }) => {
  const r = useRegion();
  const u = useUnit();
  const placed = React.useMemo(() => {
    const label = (w: WordRef) => upper(w.text.replace(/[.,!?;:…"]+/g, ''), lang);
    const n = p.words.length;
    const top = n <= 3 ? n : Math.ceil(n / 2);
    const rows = [p.words.slice(0, top), p.words.slice(top)].filter((x) => x.length);
    const width = (s: string, fs: number) => measureText({ text: s, fontFamily: family, fontSize: fs, fontWeight: '400' }).width;
    const rowW = (row: WordRef[], fs: number) => row.reduce((a, w) => a + width(label(w), fs), 0) + fs * 0.7 * (row.length - 1);
    let fs = 112 * u;
    // the rows stay inside the picture (portrait frames are narrow)
    const widest = Math.max(rowW(rows[0], fs), rows[1] ? rowW(rows[1], fs) + r.w * 0.12 : 0);
    if (widest > r.w * 0.9) fs *= (r.w * 0.9) / widest;
    const left0 = Math.max(r.w * 0.05, Math.min(r.w * 0.49 - rowW(rows[0], fs) / 2, r.w * 0.95 - widest));
    const out: { w: WordRef; text: string; x: number; y: number; rot: number }[] = [];
    rows.forEach((row, ri) => {
      let x = r.x + left0 + (ri ? r.w * 0.12 : 0);
      row.forEach((w) => {
        const text = label(w);
        out.push({ w, text, x, y: r.y + r.h * (ri ? 0.47 : 0.26) + rnd('y' + w.global, -0.03, 0.03) * r.h, rot: rnd('r' + w.global, -3, 3) });
        x += width(text, fs) + fs * 0.7;
      });
    });
    return { out, fs };
  }, [p, r, u, family, lang]);
  return (
    <>
      {placed.out.map((q) =>
        t >= q.w.start - 0.02 ? (
          <div key={q.w.global} style={{ position: 'absolute', left: q.x, top: q.y - placed.fs * 0.8, fontFamily: family, fontSize: placed.fs, lineHeight: 1, color: '#FFFFFF', whiteSpace: 'nowrap', transform: `rotate(${q.rot}deg)`, textShadow: '0 1px 5px rgba(0,0,0,.3)' }}>
            {q.text}
          </div>
        ) : null,
      )}
    </>
  );
};

/* ------------------------------------------------------------------ 44 title card, then quiet serif lines
 * Reference: landscape road trip, 1916x1078. Measured:
 *  - the first line is a title: bold geometric caps (Montserrat Bold), gold #F0D88F, cap height 0.063 of the height
 *    (font 97 design px, rows 0.98 font apart): the first words stacked on the left (left edge 0.10 of the width),
 *    the next ones stacked on the right (right edge 0.90), baselines at 0.525 and 0.61 of the height;
 *    what is left of the line comes in a swash italic serif in the middle, baseline 0.81 (font 0.07 of the height)
 *  - every later line is a small cream serif (EB Garamond) centred at the same baseline, 0.81, font 0.038 of the
 *    height, a whole line at a time, fading in */
const GOLD44 = '#F0D88F';
const TitleThenSerif: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['montserrat', 'playfairItalic', 'ebGaramond']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 8, maxChars: 42, gap: 1.0, hold: 1.2, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="full">{p ? <TitleBody p={p} t={t} f={f} lang={ly.lang} /> : null}</Stage>;
};
const TitleBody: React.FC<{ p: Phrase; t: number; f: Record<string, string>; lang?: string }> = ({ p, t, f, lang }) => {
  const r = useRegion();
  const u = useUnit();
  const shown = (w: WordRef) => t >= w.start - 0.02;
  const shadow = '0 2px 10px rgba(0,0,0,.25)';
  if (p.i === 0) {
    const ws = p.words;
    const nl = ws.length >= 4 ? 2 : 1;
    const left = ws.slice(0, nl);
    const right = ws.slice(nl, nl + Math.min(2, Math.max(0, ws.length - nl - (ws.length >= 5 ? 1 : 0))));
    const rest = ws.slice(nl + right.length);
    let fs = 97 * u;
    const longest = Math.max(...[...left, ...right].map((w) => measureText({ text: upper(w.text, lang), fontFamily: f.montserrat, fontSize: fs, fontWeight: '700' }).width));
    if (longest > r.w * 0.4) fs *= (r.w * 0.4) / longest;
    const stack = (words: WordRef[], side: 'left' | 'right') =>
      words.map((w, i) =>
        shown(w) ? (
          // the lower word of a stack is a little bigger (GOTTA, AWAY: cap 70 px against 60)
          <div key={w.global} style={{ position: 'absolute', [side]: r.x + r.w * 0.1, top: r.y + r.h * 0.525 + i * fs * 0.98 - fs * (i ? 1.12 : 1) * 0.78, fontFamily: f.montserrat, fontWeight: 700, fontSize: fs * (i ? 1.12 : 1), lineHeight: 1, color: GOLD44, whiteSpace: 'nowrap', textShadow: shadow }}>
            {upper(w.text.replace(/[.,!?;:…"]+/g, ''), lang)}
          </div>
        ) : null,
      );
    const script = rest.filter(shown).map((w) => w.text.replace(/[.,!?;:…"]+/g, '').replace(/^./, (c) => upper(c, lang))).join(' ');
    const sfs = Math.min(r.h * 0.07, 76 * u);
    return (
      <>
        {stack(left, 'left')}
        {stack(right, 'right')}
        {script ? <div style={{ position: 'absolute', left: r.x, width: r.w, textAlign: 'center', top: r.y + r.h * 0.81 - sfs * 0.8, fontFamily: f.playfairItalic, fontStyle: 'italic', fontSize: sfs, lineHeight: 1, color: GOLD44, textShadow: shadow }}>{script}</div> : null}
      </>
    );
  }
  const fs = Math.min(r.h * 0.038, 41 * u);
  return (
    <div style={{ position: 'absolute', left: r.x, width: r.w, textAlign: 'center', top: r.y + r.h * 0.81 - fs * 0.8, fontFamily: f.ebGaramond, fontSize: fs, lineHeight: 1, color: '#F3EAD3', opacity: prog(t, p.start - 0.05, p.start + 0.25), textShadow: '0 1px 6px rgba(0,0,0,.45)' }}>
      {p.words.map((w) => w.text).join(' ')}
    </div>
  );
};

/* ------------------------------------------------------------------ 45 warm condensed serif, sung syllable by syllable
 * Reference: landscape, warm film colours, 1920x1080. Measured:
 *  - a condensed ball-terminal serif with a big x-height (Gloock), cream #F2E6DA with a thin dark-red halo
 *  - the phrase is set left-aligned in up to two lines 0.82 of the width wide; the shorter the phrase the bigger
 *    (a two-word phrase about 0.157 of the height, a nine-word one about 0.105)
 *  - three places in turn: left 0.085 / middle; left 0.18 / middle; left 0.03 / top (first baseline 0.18)
 *  - lower case, no punctuation
 *  - every word keeps its final place; the word being sung shows syllable by syllable with a trailing hyphen
 *    ("good-", "goodby", "every-") */
const CASLON_CREAM = '#F2E6DA';
const CASLON_HALO = '0 0 1px #6B1A10, 0 0 3px #6B1A10, 0 0 8px rgba(107,26,16,.6), 0 2px 10px rgba(0,0,0,.3)';
// the reference face is narrower than Gloock: it is drawn 86% wide
const SQUEEZE45 = 0.86;
const SLOTS45 = [
  { x: 0.085, top: null as number | null },
  { x: 0.18, top: null as number | null },
  { x: 0.03, top: 0.18 },
];
const SungSerif: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['gloock']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 9, maxChars: 46, gap: 0.9, hold: 1.0, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="full">{p ? <SungBody p={p} t={t} family={f.gloock} lang={ly.lang} /> : null}</Stage>;
};
const SungBody: React.FC<{ p: Phrase; t: number; family: string; lang?: string }> = ({ p, t, family, lang }) => {
  const r = useRegion();
  const u = useUnit();
  const label = React.useCallback((w: WordRef) => lower(w.text, lang).replace(/[.,!?;:…"]+/g, ''), [lang]);
  const lay = React.useMemo(() => {
    const w100 = (s: string) => measureText({ text: s, fontFamily: family, fontSize: 100, fontWeight: '400' }).width * SQUEEZE45;
    const total = w100(p.words.map((w) => label(w)).join(' '));
    const fs = Math.min(170 * u, r.h * 0.157, (r.w * 1.15 * 100) / Math.max(1, total));
    const space = ((w100(' ') * fs) / 100) * 1.6;
    const maxW = r.w * 0.82;
    const slot = SLOTS45[p.i % SLOTS45.length];
    const lineH = fs * 1.02;
    const out: { w: WordRef; x: number; line: number }[] = [];
    let x = 0;
    let line = 0;
    p.words.forEach((w) => {
      const ww = (w100(label(w)) * fs) / 100;
      if (x > 0 && x + ww > maxW) {
        line++;
        x = 0;
      }
      out.push({ w, x, line });
      x += ww + space;
    });
    const lines = line + 1;
    const firstBase = slot.top != null ? r.h * slot.top : r.h * 0.5 + fs * 0.35 - ((lines - 1) * lineH) / 2;
    return { fs, out: out.map((q) => ({ ...q, x: r.x + r.w * slot.x + q.x, y: r.y + firstBase + q.line * lineH })) };
  }, [p, r, u, family, label]);
  return (
    <>
      {lay.out.map((q) => {
        if (t < q.w.start - 0.02) return null;
        const full = label(q.w);
        const part = syllablePart({ ...q.w, text: full }, t);
        const text = part.length < full.length ? part + '-' : full;
        return (
          <div key={q.w.global} style={{ position: 'absolute', left: q.x, top: q.y - lay.fs * 0.8, fontFamily: family, fontWeight: 400, fontSize: lay.fs, lineHeight: 1, color: CASLON_CREAM, whiteSpace: 'nowrap', textShadow: CASLON_HALO, transform: `scaleX(${SQUEEZE45})`, transformOrigin: '0 0' }}>
            {text}
          </div>
        );
      })}
    </>
  );
};

/* ------------------------------------------------------------------ 46 drive-in capitals
 * Reference: landscape drive through tunnels, 1916x1078. Measured:
 *  - Bebas Neue, white at 92% with a soft shadow; one line of up to ~22 characters, else two
 *  - cap height 0.125 of the height when a phrase starts (font 193 design px); the whole block then grows
 *    about 30% a second around the middle of the frame, like the camera driving into it (up to 1.6x)
 *  - letters wipe in from the left with a soft edge, following the voice
 *  - places in turn: left 0.14 / baseline 0.5; left 0.26 / 0.62; right-aligned to 0.95 / 0.62; left 0.03 / 0.47 */
const SLOTS46 = [
  { x: 0.14, base: 0.5, right: false },
  { x: 0.26, base: 0.62, right: false },
  { x: 0.95, base: 0.62, right: true },
  { x: 0.03, base: 0.47, right: false },
];
const DriveIn: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['bebas']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 5, maxChars: 24, gap: 0.6, hold: 0.6, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="full">{p ? <DriveBody p={p} t={t} family={f.bebas} lang={ly.lang} /> : null}</Stage>;
};
const DriveBody: React.FC<{ p: Phrase; t: number; family: string; lang?: string }> = ({ p, t, family, lang }) => {
  const r = useRegion();
  const u = useUnit();
  const slot = SLOTS46[p.i % SLOTS46.length];
  const times = React.useMemo(() => charTimes(p.words), [p]);
  // one line up to ~22 characters; a longer phrase, or one with a long word, breaks in two near the middle
  const lines = React.useMemo(() => {
    const ws = p.words;
    const chars = ws.reduce((a, w) => a + w.text.length + 1, -1);
    // the reference keeps "WAKE UP IN THE MORNIN'" on one line but breaks "EVERYTHING'S / ALRIGHT"
    if ((chars <= 22 && ws.every((w) => w.text.length < 10)) || ws.length < 2) return [ws.map((_, i) => i)];
    let best = 1;
    let acc = 0;
    let bestD = Infinity;
    ws.forEach((w, i) => {
      acc += w.text.length + 1;
      if (i < ws.length - 1 && Math.abs(acc - chars / 2) < bestD) {
        bestD = Math.abs(acc - chars / 2);
        best = i + 1;
      }
    });
    return [ws.slice(0, best).map((_, i) => i), ws.slice(best).map((_, i) => i + best)];
  }, [p]);
  let fs = 193 * u;
  const longest = Math.max(...lines.map((ln) => measureText({ text: upper(ln.map((i) => p.words[i].text).join(' '), lang), fontFamily: family, fontSize: fs, fontWeight: '400' }).width));
  if (longest > r.w * 0.85) fs *= (r.w * 0.85) / longest;
  const zoom = Math.min(1.6, 1 + 0.3 * Math.max(0, t - p.start));
  return (
    <div style={{ position: 'absolute', inset: 0, transform: `scale(${zoom})`, transformOrigin: `${r.x + r.w / 2}px ${r.y + r.h / 2}px` }}>
      {lines.map((ln, li) => (
        <div
          key={li}
          style={{
            position: 'absolute', top: r.y + r.h * slot.base + li * fs * 0.92 - fs * 0.86, fontFamily: family, fontSize: fs, lineHeight: 1, color: '#FFFFFF', opacity: 0.92,
            whiteSpace: 'pre', textShadow: '0 4px 18px rgba(0,0,0,.3)', ...(slot.right ? { right: r.x + r.w * (1 - slot.x) } : { left: r.x + r.w * slot.x }),
          }}
        >
          {ln.map((wi, k) => (
            <React.Fragment key={wi}>
              {k ? ' ' : ''}
              {Array.from(upper(p.words[wi].text, lang)).map((ch, ci) => (
                <span key={ci} style={{ opacity: prog(t, (times[wi][ci] ?? times[wi][times[wi].length - 1]) - 0.04, (times[wi][ci] ?? times[wi][times[wi].length - 1]) + 0.22) }}>
                  {ch}
                </span>
              ))}
            </React.Fragment>
          ))}
        </div>
      ))}
    </div>
  );
};

/* ------------------------------------------------------------------ 48 gold didone in a letterbox
 * Reference: portrait 720x1280, a band rehearsal in a near-4:3 picture (720x613). Measured:
 *  - lyrics in an ultra-condensed Didone (Imbue drawn 72% wide), gold #E6B82C, font 0.12 of the width,
 *    centred in the picture (y 0.506 of the frame); a short phrase builds up word by word and re-centres
 *  - the caption sits in the middle of the black bar above (y 0.177 of the frame) in a white condensed sans,
 *    font 0.058 of the width */
const GoldDidone: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['imbue', 'barlowCondensed']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 5, maxChars: 24, gap: 0.7, hold: 0.8, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return (
    <Stage props={props} frame="four3">
      {ready ? <DidoneBody p={p} t={t} f={f} hook={props.options?.hook} /> : null}
    </Stage>
  );
};
const DidoneBody: React.FC<{ p: Phrase | null; t: number; f: Record<string, string>; hook?: string }> = ({ p, t, f, hook }) => {
  const r = useRegion();
  const W = r.W;
  const H = r.H;
  const text = p ? p.words.filter((w) => t >= w.start - 0.02).map((w) => w.text).join(' ') : '';
  let fs = W * 0.12;
  if (text) {
    const wd = measureText({ text, fontFamily: f.imbue, fontSize: fs, fontWeight: '500' }).width * 0.72;
    if (wd > r.w * 0.9) fs *= (r.w * 0.9) / wd;
  }
  const hookFs = W * 0.058;
  return (
    <>
      {hook && r.y > hookFs * 2 ? (
        <div style={{ position: 'absolute', left: 0, width: W, top: H * 0.177, transform: 'translateY(-50%)', textAlign: 'center', fontFamily: f.barlowCondensed, fontWeight: 500, fontSize: hookFs, lineHeight: 1.15, color: '#FFFFFF', padding: `0 ${W * 0.06}px` }}>
          {hook}
        </div>
      ) : null}
      {text ? (
        <div style={{ position: 'absolute', left: r.x, width: r.w, top: H * 0.506, textAlign: 'center', fontFamily: f.imbue, fontWeight: 500, fontSize: fs, lineHeight: 1, color: '#E6B82C', whiteSpace: 'nowrap', textShadow: '0 2px 10px rgba(0,0,0,.35)', transform: 'translateY(-50%) scaleX(0.72)' }}>
          {text}
        </div>
      ) : null}
    </>
  );
};

/* ------------------------------------------------------------------ 49 difference-blend italic
 * Reference: 4:3 travel film, 960x720. Measured:
 *  - Arial-style bold italic, lower case, tight; white drawn in "difference" mode, so the word takes the opposite
 *    colour of what is behind it (orange on blue sky, navy on white snow)
 *  - centred in the middle of the picture, font 0.046 of the height (50 design px); short phrases build up word by word */
const DiffItalic: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['arimo', 'arimoItalic']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 5, maxChars: 26, gap: 0.7, hold: 0.8, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="full">{p ? <DiffBody p={p} t={t} family={f.arimo} lang={ly.lang} /> : null}</Stage>;
};
const DiffBody: React.FC<{ p: Phrase; t: number; family: string; lang?: string }> = ({ p, t, family, lang }) => {
  const r = useRegion();
  const u = useUnit();
  const text = lower(p.words.filter((w) => t >= w.start - 0.02).map((w) => w.text).join(' '), lang);
  return (
    <div
      style={{
        position: 'absolute', left: r.x, width: r.w, top: r.y + r.h * 0.5, transform: 'translateY(-50%)', textAlign: 'center', fontFamily: family, fontStyle: 'italic',
        fontWeight: 700, fontSize: Math.min(50 * u, r.h * 0.046), letterSpacing: '-0.02em', lineHeight: 1, color: '#FFFFFF', mixBlendMode: 'difference', whiteSpace: 'nowrap',
      }}
    >
      {text}
    </div>
  );
};

/* ------------------------------------------------------------------ 50 worn wide capitals, red for the stressed word
 * Reference: landscape night ride, 1916x1078. Measured:
 *  - heavy wide grotesk capitals (Archivo Black drawn 112% wide) with a worn print texture
 *  - plain words in off-white #F4EFE6, rows of up to ~10 characters, cap 0.115 of the height (font 0.16h),
 *    rows 0.78 of a font apart, starting top-left (x 0.025, first baseline 0.21)
 *  - the stressed word in red #E0201B, about 2.5x bigger (cap ~0.29h), on its own row, overlapping the rows around
 *    it and drawn under the white words
 *  - phrases alternate left-aligned and centred blocks; every third block is turned about -12 degrees (IM A LOSER) */
const WIDE = 1.12;
const WornWide: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['archivoBlack']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 5, maxChars: 22, gap: 0.6, hold: 0.8, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return (
    <Stage props={props} frame="full">
      <WornDefs id="worn50" amount={2} />
      {p ? <WideBody p={p} t={t} family={f.archivoBlack} lang={ly.lang} /> : null}
    </Stage>
  );
};
const WideBody: React.FC<{ p: Phrase; t: number; family: string; lang?: string }> = ({ p, t, family, lang }) => {
  const r = useRegion();
  const lay = React.useMemo(() => {
    const label = (w: WordRef) => upper(w.text.replace(/[.,!?;:…"]+/g, ''), lang);
    const width = (s: string, fs: number) => measureText({ text: s, fontFamily: family, fontSize: fs, fontWeight: '400' }).width * WIDE;
    // the stressed word: the strongest of the phrase if it is stressed at all
    const top = [...p.words].sort((a, b) => b.score - a.score)[0];
    const red = top && top.emph >= 1 && label(top).length >= 2 ? top : null;
    // runs of plain words are split into balanced rows of at most ~10 characters ("THATS / HOW MY", "WRITE THIS")
    const rows: { words: WordRef[]; red: boolean }[] = [];
    const flush = (run: WordRef[]) => {
      if (!run.length) return;
      const chars = run.reduce((a, x) => a + label(x).length + 1, -1);
      const k = Math.ceil(chars / 10);
      const target = chars / k;
      let cur: WordRef[] = [];
      run.forEach((w) => {
        const len = cur.reduce((a, x) => a + label(x).length + 1, 0) + label(w).length;
        if (cur.length && len > target + 1 && rows.length < 99) {
          rows.push({ words: cur, red: false });
          cur = [];
        }
        cur.push(w);
      });
      rows.push({ words: cur, red: false });
    };
    let run: WordRef[] = [];
    p.words.forEach((w) => {
      if (w === red) {
        flush(run);
        run = [];
        rows.push({ words: [w], red: true });
      } else run.push(w);
    });
    flush(run);
    let fs = r.h * 0.16;
    const widest = Math.max(...rows.filter((x) => !x.red).map((x) => width(x.words.map(label).join(' '), fs)), 0);
    if (widest > r.w * 0.92) fs *= (r.w * 0.92) / widest;
    const out: { w: WordRef[]; text: string; red: boolean; fs: number; y: number; wd: number }[] = [];
    let base = r.h * 0.21;
    rows.forEach((row, i) => {
      const text = row.words.map(label).join(' ');
      let rf = row.red ? fs * 2.5 : fs;
      const wd = width(text, rf);
      if (wd > r.w * 0.95) rf *= (r.w * 0.95) / wd;
      if (i > 0) base += row.red ? rf * 0.55 : rows[i - 1].red ? fs * 0.45 : fs * 0.78;
      out.push({ w: row.words, text, red: row.red, fs: rf, y: base, wd: width(text, rf) });
    });
    // keep the block inside the picture
    const bottom = base + fs * 0.1;
    const shift = bottom > r.h * 0.95 ? r.h * 0.95 - bottom : 0;
    return out.map((o) => ({ ...o, y: o.y + shift }));
  }, [p, r, family, lang]);
  const centred = p.i % 2 === 1;
  const turned = p.i % 3 === 2;
  const order = [...lay].sort((a, b) => Number(b.red) - Number(a.red));
  return (
    <div style={{ position: 'absolute', inset: 0, transform: turned ? 'rotate(-12deg)' : undefined, transformOrigin: `${r.x + r.w / 2}px ${r.y + r.h / 2}px` }}>
      {order.map((row, k) => {
        const vis = row.w.filter((w) => t >= w.start - 0.02);
        if (!vis.length) return null;
        const text = vis.map((w) => upper(w.text.replace(/[.,!?;:…"]+/g, ''), lang)).join(' ');
        const x = centred ? r.x + (r.w - row.wd) / 2 : r.x + r.w * 0.025;
        return (
          <div
            key={k}
            style={{
              position: 'absolute', left: x, top: r.y + row.y - row.fs * 0.74, fontFamily: family, fontSize: row.fs, lineHeight: 1, letterSpacing: '-0.01em',
              color: row.red ? '#E0201B' : '#F4EFE6', whiteSpace: 'nowrap', transform: `scaleX(${WIDE})`, transformOrigin: '0 0', filter: 'url(#worn50)',
            }}
          >
            {text}
          </div>
        );
      })}
    </div>
  );
};

/* ------------------------------------------------------------------ 51 spaced Didone
 * Reference: portrait 1080x1920, a night ride letterboxed 16:9. Measured:
 *  - a Didone (Bodoni Moda) in white with very wide letter spacing (0.7 em), font 0.044 of the width
 *  - one row in the middle of the picture (y 0.505 of the frame); stressed words in capitals (FROZEN, INSIDE,
 *    DARLING), the rest lower case (without, only)
 *  - each word fades in as it is sung and the earlier words of the row dim to a third, so only the newest is bright */
const SpacedDidone: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['bodoni']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 4, maxChars: 20, gap: 0.8, hold: 0.9, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="letterbox">{p ? <SpacedBody p={p} t={t} family={f.bodoni} lang={ly.lang} /> : null}</Stage>;
};
const SpacedBody: React.FC<{ p: Phrase; t: number; family: string; lang?: string }> = ({ p, t, family, lang }) => {
  const r = useRegion();
  const label = (w: WordRef) => {
    const s = w.text.replace(/[.,!?;:…"]+/g, '');
    return w.emph >= 1 && s.length >= 4 ? upper(s, lang) : lower(s, lang);
  };
  const vis = p.words.filter((w) => t >= w.start - 0.02);
  const all = p.words.map(label).join(' ');
  let fs = r.w * 0.044;
  const ls = 0.7;
  const wd = measureText({ text: all, fontFamily: family, fontSize: fs, fontWeight: '500' }).width + all.length * fs * ls;
  if (wd > r.w * 0.92) fs *= (r.w * 0.92) / wd;
  const newest = vis[vis.length - 1];
  return (
    <div style={{ position: 'absolute', left: r.x, width: r.w, top: r.H * 0.505, transform: 'translateY(-50%)', textAlign: 'center', whiteSpace: 'pre' }}>
      {p.words.map((w, i) => {
        const on = t >= w.start - 0.02;
        const fade = prog(t, w.start - 0.02, w.start + 0.25);
        const dim = w === newest ? 1 : 0.35 + 0.65 * (1 - prog(t, (vis[vis.indexOf(w) + 1]?.start ?? 1e9) - 0.02, (vis[vis.indexOf(w) + 1]?.start ?? 1e9) + 0.3));
        return (
          <span key={w.global} style={{ fontFamily: family, fontWeight: 500, fontSize: fs, letterSpacing: `${ls}em`, color: '#FFFFFF', opacity: on ? fade * dim : 0, textShadow: '0 1px 8px rgba(0,0,0,.4)' }}>
            {(i ? ' ' : '') + label(w)}
          </span>
        );
      })}
    </div>
  );
};

/* ------------------------------------------------------------------ 52 one rough word, black and white
 * Reference: 4:3 black-and-white tunnel, 1440x1080. Measured:
 *  - one word at a time, condensed heavy capitals (Oswald Bold) in off-white with rough edges,
 *    cap height 0.115 of the height, centred in the frame (x 0.5, y 0.5); hard cuts
 *  - the picture is black and white with a little more contrast */
const RoughWord: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['oswald']);
  const t = useTime();
  const ly = props.lyrics;
  const words = React.useMemo(() => allWords(ly), [ly]);
  const w = ready ? currentWord(words, t, 0.4) : null;
  return (
    <Stage props={props} frame="full" grade="grayscale(1) contrast(1.15) brightness(.95)">
      <WornDefs id="worn52" amount={2} />
      {w ? <RoughBody text={upper(w.text.replace(/[.,!?;:…"]+/g, ''), ly.lang)} family={f.oswald} /> : null}
    </Stage>
  );
};
const RoughBody: React.FC<{ text: string; family: string }> = ({ text, family }) => {
  const r = useRegion();
  let fs = (r.h * 0.115) / 0.81;
  const wd = measureText({ text, fontFamily: family, fontSize: fs, fontWeight: '700' }).width;
  if (wd > r.w * 0.9) fs *= (r.w * 0.9) / wd;
  return (
    <div style={{ position: 'absolute', left: r.x, width: r.w, top: r.y + r.h * 0.5, transform: 'translateY(-50%)', textAlign: 'center', fontFamily: family, fontWeight: 700, fontSize: fs, lineHeight: 1, color: '#EDEDED', filter: 'url(#worn52)', textShadow: '0 2px 12px rgba(0,0,0,.4)' }}>
      {text}
    </div>
  );
};

/* ------------------------------------------------------------------ 53 ink script on the surface
 * Reference: a skateboard deck filmed from above, 1280x560. Measured:
 *  - Lobster in near-black ink, printed into the picture (multiply), Title Case
 *  - quick phrases build up in a row from the left (x 0.045, baseline 0.47 of the height, font 0.15 of the short side)
 *  - slow phrases go one word at a time, centred and bigger (font 0.23 of the short side, baseline 0.52) */
const InkScript: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['lobster']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 6, maxChars: 30, gap: 0.7, hold: 0.8, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="full">{p ? <InkBody p={p} t={t} family={f.lobster} lang={ly.lang} /> : null}</Stage>;
};
const InkBody: React.FC<{ p: Phrase; t: number; family: string; lang?: string }> = ({ p, t, family, lang }) => {
  const r = useRegion();
  const short = Math.min(r.w, r.h);
  const label = (w: WordRef) => upper(w.text.slice(0, 1), lang) + w.text.slice(1).replace(/[.,!?;:…"]+$/g, '');
  const slow = p.words.reduce((a, w) => a + (w.end - w.start), 0) / p.words.length >= 0.4;
  const ink: React.CSSProperties = { position: 'absolute', fontFamily: family, lineHeight: 1.05, color: '#121212', opacity: 0.92, mixBlendMode: 'multiply', whiteSpace: 'nowrap' };
  if (slow) {
    const w = currentWord(p.words, t, 0.5) ?? p.words.filter((x) => t >= x.start - 0.02).pop();
    if (!w) return null;
    let fs = short * 0.23;
    const wd = measureText({ text: label(w), fontFamily: family, fontSize: fs, fontWeight: '400' }).width;
    if (wd > r.w * 0.85) fs *= (r.w * 0.85) / wd;
    return <div style={{ ...ink, left: r.x, width: r.w, textAlign: 'center', top: r.y + r.h * 0.52 - fs * 0.78, fontSize: fs }}>{label(w)}</div>;
  }
  const all = p.words.map(label).join('  ');
  let fs = short * 0.15;
  const wd = measureText({ text: all, fontFamily: family, fontSize: fs, fontWeight: '400' }).width;
  // a long row wraps into two lines on a narrow frame
  const lines = wd > r.w * 0.9 ? 2 : 1;
  if (wd / lines > r.w * 0.9) fs *= (r.w * 0.9 * lines) / wd;
  return (
    <div style={{ ...ink, whiteSpace: 'normal', left: r.x + r.w * 0.045, width: r.w * 0.91, top: r.y + r.h * 0.47 - fs * 0.78 - (lines - 1) * fs * 0.55, fontSize: fs, wordSpacing: '0.25em' }}>
      {p.words.filter((w) => t >= w.start - 0.02).map(label).join(' ')}
    </div>
  );
};

/* ------------------------------------------------------------------ 54 small Trajan caps, two tight lines
 * Reference: landscape gym at night, 1916x1078. Measured:
 *  - Cinzel capitals in soft white, font 0.047 of the height (51 design px), two lines that almost touch
 *    (0.77 of a font apart), centred at y 0.49 of the frame
 *  - letters fade in with the voice; the phrase fades out at its end */
const TwoLineCaps: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['cinzel']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 8, maxChars: 32, gap: 0.9, hold: 1.2, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="full">{p ? <TwoLineBody p={p} t={t} family={f.cinzel} lang={ly.lang} /> : null}</Stage>;
};
const TwoLineBody: React.FC<{ p: Phrase; t: number; family: string; lang?: string }> = ({ p, t, family, lang }) => {
  const r = useRegion();
  const u = useUnit();
  const times = React.useMemo(() => charTimes(p.words), [p]);
  // two lines when the phrase is longer than ~14 characters, broken near the middle
  const split = React.useMemo(() => {
    const chars = p.words.reduce((a, w) => a + w.text.length + 1, -1);
    if (chars <= 14 || p.words.length < 2) return p.words.length;
    let acc = 0;
    let best = 1;
    let bestD = Infinity;
    p.words.forEach((w, i) => {
      acc += w.text.length + 1;
      if (i < p.words.length - 1 && Math.abs(acc - chars / 2) < bestD) {
        bestD = Math.abs(acc - chars / 2);
        best = i + 1;
      }
    });
    return best;
  }, [p]);
  const fs = Math.min(51 * u, r.h * 0.047);
  const out = 1 - prog(t, p.hide - 0.4, p.hide);
  const line = (from: number, to: number) =>
    p.words.slice(from, to).map((w, k) => {
      const wi = from + k;
      return (
        <React.Fragment key={w.global}>
          {k ? ' ' : ''}
          {Array.from(upper(w.text.replace(/[.,!?;:…"]+/g, ''), lang)).map((ch, ci) => {
            const at = times[wi][Math.min(ci, times[wi].length - 1)];
            return <span key={ci} style={{ opacity: prog(t, at - 0.04, at + 0.3) }}>{ch}</span>;
          })}
        </React.Fragment>
      );
    });
  return (
    <div style={{ position: 'absolute', left: r.x, width: r.w, top: r.y + r.h * 0.49, transform: 'translateY(-50%)', textAlign: 'center', fontFamily: family, fontSize: fs, lineHeight: 0.77, color: '#EDEAE4', opacity: out, whiteSpace: 'pre', textShadow: '0 1px 8px rgba(0,0,0,.45)' }}>
      <div>{line(0, split)}</div>
      {split < p.words.length ? <div>{line(split, p.words.length)}</div> : null}
    </div>
  );
};

/* ------------------------------------------------------------------ 55 mono italic karaoke subtitle
 * Reference: landscape sunset with a car, 1916x1078. Measured:
 *  - IBM Plex Mono bold italic, white, font 0.048 of the height (52 design px), centred, baseline 0.867
 *  - the line builds word by word; the word being sung is faint (about 40%) and comes to full white when
 *    the next one starts */
const MonoKaraoke: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['plexMonoItalic']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 8, maxChars: 38, gap: 0.9, hold: 1.0, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="full">{p ? <MonoBody p={p} t={t} family={f.plexMonoItalic} /> : null}</Stage>;
};
const MonoBody: React.FC<{ p: Phrase; t: number; family: string }> = ({ p, t, family }) => {
  const r = useRegion();
  const u = useUnit();
  const vis = p.words.filter((w) => t >= w.start - 0.02);
  const chars = vis.reduce((a, w) => a + w.text.length + 1, -1);
  // a monospace character is 0.6 em wide: keep the line inside 0.92 of the width
  const fs = Math.min(52 * u, r.h * 0.048, (r.w * 0.92) / Math.max(1, chars * 0.6));
  return (
    <div style={{ position: 'absolute', left: r.x, width: r.w, top: r.y + r.h * 0.867 - fs * 0.8, textAlign: 'center', fontFamily: family, fontStyle: 'italic', fontWeight: 700, fontSize: fs, lineHeight: 1, color: '#FFFFFF', whiteSpace: 'pre', textShadow: '0 1px 6px rgba(0,0,0,.45)' }}>
      {vis.map((w, i) => {
        const next = vis[i + 1];
        const k = next ? prog(t, next.start - 0.02, next.start + 0.15) : prog(t, w.end - 0.05, w.end + 0.2);
        return (
          <span key={w.global} style={{ opacity: 0.4 + 0.6 * k }}>
            {(i ? ' ' : '') + w.text}
          </span>
        );
      })}
    </div>
  );
};

/* ------------------------------------------------------------------ 56 thin script line
 * Reference: landscape turntable on a bed, 1920x1080. Measured:
 *  - a thin calligraphic script (Italianno), white with a soft shadow, a whole line at a time
 *  - centred, baseline 0.52 of the height; the line is about 0.39 of the width for 19 characters
 *    (font 0.122 of the height, 132 design px); lines fade in and out softly */
const ThinScript: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['italianno']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 7, maxChars: 30, gap: 0.9, hold: 1.2, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="full">{p ? <ScriptBody p={p} t={t} family={f.italianno} /> : null}</Stage>;
};
const ScriptBody: React.FC<{ p: Phrase; t: number; family: string }> = ({ p, t, family }) => {
  const r = useRegion();
  const u = useUnit();
  const text = p.words.map((w) => w.text).join(' ').replace(/[.,;:]+$/, '');
  let fs = Math.min(132 * u, r.h * 0.122);
  const wd = measureText({ text, fontFamily: family, fontSize: fs, fontWeight: '400' }).width;
  if (wd > r.w * 0.9) fs *= (r.w * 0.9) / wd;
  const op = prog(t, p.start - 0.1, p.start + 0.25) * (1 - prog(t, p.hide - 0.3, p.hide));
  return (
    <div style={{ position: 'absolute', left: r.x, width: r.w, top: r.y + r.h * 0.52 - fs * 0.62, textAlign: 'center', fontFamily: family, fontSize: fs, lineHeight: 1, color: '#FFFFFF', opacity: op, whiteSpace: 'nowrap', textShadow: '0 2px 10px rgba(0,0,0,.45)' }}>
      {text}
    </div>
  );
};

/* ------------------------------------------------------------------ 57 quiet justified pairs, sung syllable by syllable
 * Reference: 4:3 night shots, 1440x1080. Measured:
 *  - Montserrat Medium in soft grey #C9C9C9 at 85%, lower case, font 0.05 of the height (54 design px)
 *  - two words a row, up to three rows; later rows are spread to the width of the widest ("love is   free")
 *  - the block is centred in the frame (x 0.5, rows 1.4 fonts apart around y 0.5)
 *  - the word being sung grows syllable by syllable with a trailing hyphen ("for-", "forev-", "win-") */
const QuietPairs: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['montserrat']);
  const t = useTime();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, { maxWords: 6, maxChars: 34, gap: 0.9, hold: 1.0, endOnStrong: true }), [ly]);
  const p = ready ? currentPhrase(ps, t) : null;
  return <Stage props={props} frame="full">{p ? <PairsBody p={p} t={t} family={f.montserrat} lang={ly.lang} /> : null}</Stage>;
};
const PairsBody: React.FC<{ p: Phrase; t: number; family: string; lang?: string }> = ({ p, t, family, lang }) => {
  const r = useRegion();
  const u = useUnit();
  const fs = Math.min(54 * u, r.h * 0.05);
  const label = React.useCallback((w: WordRef) => lower(w.text, lang).replace(/[.,!;:…"]+$/g, ''), [lang]);
  const placed = React.useMemo(() => {
    const width = (s: string) => measureText({ text: s, fontFamily: family, fontSize: fs, fontWeight: '500' }).width;
    const rows: WordRef[][] = [];
    p.words.forEach((w) => {
      const cur = rows[rows.length - 1];
      if (cur && cur.length < 2) cur.push(w);
      else rows.push([w]);
    });
    const ws = rows.map((row) => row.map((w) => width(label(w))));
    const natural = ws.map((row) => row.reduce((a, b) => a + b, 0) + fs * 0.9 * (row.length - 1));
    const W = Math.max(...natural);
    const left = r.x + (r.w - W) / 2;
    const top = r.y + r.h * 0.5 - ((rows.length - 1) * fs * 1.4) / 2;
    const out: { w: WordRef; x: number; y: number }[] = [];
    rows.forEach((row, ri) => {
      const gap = row.length > 1 ? (W - ws[ri].reduce((a, b) => a + b, 0)) / (row.length - 1) : 0;
      let x = left;
      row.forEach((w, k) => {
        out.push({ w, x, y: top + ri * fs * 1.4 });
        x += ws[ri][k] + gap;
      });
    });
    return out;
  }, [p, r, family, fs, label]);
  return (
    <>
      {placed.map((q) => {
        if (t < q.w.start - 0.02) return null;
        const full = label(q.w);
        const part = syllablePart({ ...q.w, text: full }, t);
        return (
          <div key={q.w.global} style={{ position: 'absolute', left: q.x, top: q.y - fs * 0.78, fontFamily: family, fontWeight: 500, fontSize: fs, lineHeight: 1, color: '#C9C9C9', opacity: 0.85, whiteSpace: 'nowrap', textShadow: '0 1px 6px rgba(0,0,0,.4)' }}>
            {part.length < full.length ? part + '-' : full}
          </div>
        );
      })}
    </>
  );
};

/* ------------------------------------------------------------------ 58 one thin rounded word
 * Reference: portrait street from above, 1080x1920. Measured:
 *  - one word at a time in thin rounded capitals (Quicksand Medium), white, cap height 0.049 of the height
 *    (font 0.124 of the width), centred at x 0.5 / y 0.5; hard cuts */
const ThinWord: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['quicksand']);
  const t = useTime();
  const ly = props.lyrics;
  const words = React.useMemo(() => allWords(ly), [ly]);
  const w = ready ? currentWord(words, t, 0.4) : null;
  return <Stage props={props} frame="full">{w ? <ThinWordBody text={upper(w.text.replace(/[.,!?;:…"]+/g, ''), ly.lang)} family={f.quicksand} /> : null}</Stage>;
};
const ThinWordBody: React.FC<{ text: string; family: string }> = ({ text, family }) => {
  const r = useRegion();
  let fs = Math.min(r.w * 0.124, r.h * 0.07);
  const wd = measureText({ text, fontFamily: family, fontSize: fs, fontWeight: '500' }).width;
  if (wd > r.w * 0.9) fs *= (r.w * 0.9) / wd;
  return (
    <div style={{ position: 'absolute', left: r.x, width: r.w, top: r.y + r.h * 0.5, transform: 'translateY(-50%)', textAlign: 'center', fontFamily: family, fontWeight: 500, fontSize: fs, lineHeight: 1, color: '#FFFFFF', textShadow: '0 2px 10px rgba(0,0,0,.3)' }}>
      {text}
    </div>
  );
};

/* ------------------------------------------------------------------ 59 one Didone word
 * Reference: landscape coffee bar, 1920x1080. Measured:
 *  - one word at a time in white Didone capitals (Bodoni Moda), cap height 0.118 of the height, centred at
 *    x 0.5 / y 0.47 (NERVES is 0.41 of the width); hard cuts, gone in the pauses */
const DidoneWord: React.FC<EditProps> = (props) => {
  const { ready, f } = useFonts(['bodoni']);
  const t = useTime();
  const ly = props.lyrics;
  const words = React.useMemo(() => allWords(ly), [ly]);
  const w = ready ? currentWord(words, t, 0.35) : null;
  return <Stage props={props} frame="full">{w ? <DidoneWordBody text={upper(w.text.replace(/[.,!?;:…"]+/g, ''), ly.lang)} family={f.bodoni} /> : null}</Stage>;
};
const DidoneWordBody: React.FC<{ text: string; family: string }> = ({ text, family }) => {
  const r = useRegion();
  let fs = Math.min((r.h * 0.118) / 0.66, r.w * 0.118);
  const wd = measureText({ text, fontFamily: family, fontSize: fs, fontWeight: '500' }).width;
  if (wd > r.w * 0.9) fs *= (r.w * 0.9) / wd;
  return (
    <div style={{ position: 'absolute', left: r.x, width: r.w, top: r.y + r.h * 0.47, transform: 'translateY(-50%)', textAlign: 'center', fontFamily: family, fontWeight: 500, fontSize: fs, lineHeight: 1, color: '#FFFFFF', textShadow: '0 2px 14px rgba(0,0,0,.35)' }}>
      {text}
    </div>
  );
};

export const set2Templates: Template[] = [
  {
    id: '38-golden-subtitle',
    name: 'Golden subtitle',
    description: 'One lyric line as a medium geometric-sans subtitle low in the frame, typed letter by letter with a soft edge; it starts orange, warms to gold and fades out when the line is over.',
    timing: 'letters follow the voice; a whole line at a time',
    frame: 'full',
    component: GoldenSub,
  },
  {
    id: '39-clean-subtitle',
    name: 'Clean subtitle',
    description: 'A small white geometric-sans line in the middle of the frame, a whole lyric line at a time with hard cuts; the caption plays first in italic in the same place, sentence by sentence.',
    timing: 'one line at a time, gone in the pauses; caption before the first line',
    frame: 'full', hook: true,
    component: CleanSub,
  },
  {
    id: '40-justified-rows',
    name: 'Justified rows',
    description: 'Light condensed white words in up to three short rows, each row spread to the width of the widest one, so short rows open wide gaps; words land in their final place.',
    timing: 'word by word; phrases of up to three rows replace each other',
    frame: 'full',
    component: JustRows,
  },
  {
    id: '41-glow-serif-giant',
    name: 'Glow serif, giant word',
    description: 'Pale yellow bold serif with a soft glow, a few words at a time in the middle; a held, strong word takes over the frame in giant capitals with the words around it small above and below.',
    timing: 'word by word; a held strongest word becomes the giant',
    frame: 'full',
    component: GlowGiant,
  },
  {
    // Reference: portrait, a turntable in red light (1080x1920). Montserrat Regular, white, 44 px on a 1080 frame,
    // centred with its baseline at 0.254 of the height; the line's words rise in one by one (about 0.25 s each,
    // sliding up and fading in); lines replace each other and the text leaves in the pauses.
    id: '42-rising-top-line',
    name: 'Rising top line',
    description: 'A clean white sans line in the upper part of the frame; each word slides up and fades in as it is sung.',
    timing: 'word by word inside a line; lines replace each other',
    frame: 'full',
    component: make({
      frame: 'full', font: 'montserrat', weight: 500, size: 44, color: '#FFFFFF', tracking: -0.015, reveal: 'word', enter: 'rise', enterDur: 0.25,
      chunk: { maxWords: 8, maxChars: 34, gap: 0.9, hold: 1.0, endOnStrong: true }, at: { x: 0.5, y: 0.246 }, width: 0.86, shadow: '0 1px 6px rgba(0,0,0,.35)',
    }),
  },
  {
    id: '43-marker-two-rows',
    name: 'Marker, two rows',
    description: 'Thin white felt-tip capitals in two loose rows across the upper half, widely spaced, each word a little off the line and tilted.',
    timing: 'word by word; phrases of up to six words replace each other',
    frame: 'full',
    component: MarkerRows,
  },
  {
    id: '44-title-then-serif',
    name: 'Title, then serif',
    description: 'The first line opens like a film title: bold gold capitals stacked on the left and right with the rest in a swash italic below; after it, small cream serif lines low in the middle.',
    timing: 'the first line word by word as a title; then one quiet line at a time',
    frame: 'full',
    component: TitleThenSerif,
  },
  {
    id: '45-sung-caslon',
    name: 'Sung Caslon',
    description: 'A warm condensed serif in cream with a thin dark-red halo, set big and left-aligned; the word being sung grows syllable by syllable with a hyphen, short phrases come out bigger.',
    timing: 'syllable by syllable; phrases replace each other in three places',
    frame: 'full',
    component: SungSerif,
  },
  {
    id: '46-drive-in-caps',
    name: 'Drive-in caps',
    description: 'Big white condensed capitals in one or two lines that wipe in with the voice and keep growing, as if the camera drives into them.',
    timing: 'letters follow the voice; short phrases replace each other in four places',
    frame: 'full',
    component: DriveIn,
  },
  {
    id: '48-gold-didone',
    name: 'Gold Didone',
    description: 'Tall ultra-condensed gold serif words in the middle of a letterboxed picture, with an optional white caption in the black bar above.',
    timing: 'word by word inside short phrases',
    frame: 'four3', hook: true,
    component: GoldDidone,
  },
  {
    id: '49-difference-italic',
    name: 'Difference italic',
    description: 'A small bold italic sans line in the middle that takes the opposite colour of the picture behind it (orange on sky, navy on snow).',
    timing: 'word by word inside short phrases',
    frame: 'full',
    component: DiffItalic,
  },
  {
    id: '50-worn-wide-red',
    name: 'Worn wide, red word',
    description: 'Heavy wide off-white capitals with a worn print texture stacked in short rows; the stressed word comes in red, much bigger, underneath; some blocks are turned.',
    timing: 'word by word; the strongest word of a phrase goes red and big',
    frame: 'full',
    component: WornWide,
  },
  {
    id: '51-spaced-didone',
    name: 'Spaced Didone',
    description: 'A white Didone with very wide letter spacing in one row across a letterboxed picture; stressed words in capitals; each new word fades in and the earlier ones dim.',
    timing: 'word by word; only the newest word is bright',
    frame: 'letterbox',
    component: SpacedDidone,
  },
  {
    id: '52-rough-word-bw',
    name: 'Rough word, B&W',
    description: 'One condensed heavy word at a time in off-white with rough edges, in the middle of a black-and-white picture.',
    timing: 'one word at a time, hard cuts',
    frame: 'full', restyles: true,
    component: RoughWord,
  },
  {
    id: '53-ink-script',
    name: 'Ink script',
    description: 'Bold black script printed into the surface of the picture: quick lines build up in a row from the left, slow ones go one big word at a time in the middle.',
    timing: 'quick phrases word by word in a row; slow phrases one word at a time',
    frame: 'full',
    component: InkScript,
  },
  {
    id: '54-two-line-caps',
    name: 'Two-line caps',
    description: 'Small classic Roman capitals in two tight lines in the middle of the frame, letters fading in with the voice.',
    timing: 'letters follow the voice; phrases fade out at their end',
    frame: 'full',
    component: TwoLineCaps,
  },
  {
    id: '55-mono-karaoke',
    name: 'Mono karaoke',
    description: 'A bold italic monospace subtitle low in the frame that builds word by word; the word being sung stays faint until the next one comes.',
    timing: 'word by word; the current word is faint',
    frame: 'full',
    component: MonoKaraoke,
  },
  {
    id: '56-thin-script',
    name: 'Thin script',
    description: 'A thin white calligraphic script line in the middle of the frame, a whole line at a time, fading softly in and out.',
    timing: 'one line at a time',
    frame: 'full',
    component: ThinScript,
  },
  {
    id: '57-quiet-pairs',
    name: 'Quiet pairs',
    description: 'Soft grey geometric sans in the middle, two words a row with the second row spread to the first; the word being sung grows syllable by syllable with a hyphen.',
    timing: 'syllable by syllable; up to three rows at a time',
    frame: 'full',
    component: QuietPairs,
  },
  {
    id: '58-thin-rounded-word',
    name: 'Thin rounded word',
    description: 'One word at a time in thin white rounded capitals in the middle of the frame.',
    timing: 'one word at a time, hard cuts',
    frame: 'full',
    component: ThinWord,
  },
  {
    id: '59-didone-word',
    name: 'Didone word',
    description: 'One big white Didone capital word at a time in the middle of the frame.',
    timing: 'one word at a time, hard cuts',
    frame: 'full',
    component: DidoneWord,
  },
];
