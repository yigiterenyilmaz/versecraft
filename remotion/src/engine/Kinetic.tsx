import React from 'react';
import { random, useVideoConfig } from 'remotion';
import { type FontKey, useFonts } from './fonts';
import { type ChunkOpts, type Phrase, allWords, currentPhrase, currentWord, phrases, prog, syllables, typed, upper, lower, useTime } from './lyrics';
import { HookBar, InRegion, Stage, useUnit } from './Stage';
import { CrtScreen, VhsLook } from './fx';
import type { EditProps, FrameKind, WordRef } from './types';

export type Anchor = 'center' | 'left' | 'right' | 'top-left';
export type Spot = { x: number; y: number; anchor?: Anchor; w?: number };

export type KineticCfg = {
  frame: FrameKind;
  bg?: string;
  grade?: string;
  font: FontKey;
  weight?: number;
  italic?: boolean;
  /** font size in px on a 1080px-wide canvas */
  size: number;
  /** size follows the frame's width instead of its short side (type that fills a box across a wide picture) */
  sizeByWidth?: boolean;
  color: string;
  /** title: every word starts with a capital */
  textCase?: 'upper' | 'lower' | 'title' | 'none';
  tracking?: number;
  leading?: number;
  shadow?: string;
  opacity?: number;
  /** line: whole phrase at once; word: word by word; char: typewriter; single: only the current word */
  reveal: 'line' | 'word' | 'char' | 'single';
  chunk?: ChunkOpts;
  layout?: 'flow' | 'stack' | 'columns' | 'scatter' | 'justify';
  /** columns layout: gather the words into this many groups ("and i could · tell you · where it's from") */
  columnGroups?: number;
  /** start a new row where a lyric line starts inside a phrase */
  breakLines?: boolean;
  /** keep every word's final place from the start (words fill in instead of re-centring) */
  stable?: boolean;
  align?: 'center' | 'left' | 'right';
  /** text block width, fraction of the picture */
  width?: number;
  at?: Spot;
  /** positions used in turn, one per phrase */
  slots?: Spot[];
  enter?: 'cut' | 'fade' | 'rise' | 'blur' | 'drift' | 'pop';
  enterDur?: number;
  exit?: 'cut' | 'fade' | 'blur';
  exitDur?: number;
  emph?: { level?: 1 | 2; /** the last word of every phrase (of two or more words) is emphasised too */ phraseEnd?: boolean; scale?: number; color?: string; font?: FontKey; weight?: number; italic?: boolean; ownLine?: boolean };
  /** appended to the last word of a lyric line (replaces a trailing comma) */
  suffix?: string;
  /** every phrase starts with a capital, like a subtitle */
  capFirst?: boolean;
  /** baseline wave, in em */
  wave?: number;
  /** some words in italic, chosen by a fixed seed */
  mixItalic?: number;
  /** indent per row in stack layout (em), 0 = none */
  stairs?: number;
  cursor?: boolean;
  /** held notes: show the word half-sung with a "~" until it ends */
  tilde?: boolean;
  /** new words appear faint and settle to full opacity */
  dimNew?: boolean;
  hook?: { font: FontKey; size: number; weight?: number; color?: string };
  extraFonts?: FontKey[];
  /** picture look: worn VHS tape or an old curved TV */
  look?: 'vhs' | 'crt';
};

const applyCase = (s: string, c: KineticCfg['textCase'], lang?: string) =>
  c === 'upper' ? upper(s, lang) : c === 'lower' ? lower(s, lang) : c === 'title' ? upper(s.slice(0, 1), lang) + s.slice(1) : s;

export const Kinetic: React.FC<{ cfg: KineticCfg; props: EditProps }> = ({ cfg, props }) => {
  const keys = [cfg.font, ...(cfg.emph?.font ? [cfg.emph.font] : []), ...(cfg.hook ? [cfg.hook.font] : []), ...(cfg.extraFonts ?? [])];
  const { ready, f } = useFonts(Array.from(new Set(keys)));
  const t = useTime();
  const u = useUnit();
  const { width: frameW } = useVideoConfig();
  const ly = props.lyrics;
  const ps = React.useMemo(() => phrases(ly, cfg.chunk), [ly, cfg.chunk]);
  const words = React.useMemo(() => allWords(ly), [ly]);
  const wrap = cfg.look === 'vhs' ? (pic: React.ReactNode, r: Parameters<typeof VhsLook>[0]['r']) => <VhsLook r={r}>{pic}</VhsLook> : cfg.look === 'crt' ? (pic: React.ReactNode, r: Parameters<typeof CrtScreen>[0]['r']) => <CrtScreen r={r}>{pic}</CrtScreen> : undefined;
  const wrapPicture = wrap ? (pic: React.ReactNode, r: Parameters<typeof VhsLook>[0]['r']) => wrap(<div style={{ position: 'absolute', inset: 0 }}>{pic}</div>, r) : undefined;
  if (!ready) return <Stage props={props} frame={cfg.frame} bg={cfg.bg} grade={cfg.grade} wrapPicture={wrapPicture} />;

  let p: Phrase | null = null;
  let list: WordRef[] = [];
  if (cfg.reveal === 'single') {
    const w = currentWord(words, t, cfg.chunk?.hold ?? 0.5);
    if (w) {
      list = [w];
      p = ps.find((x) => x.words.some((y) => y.global === w.global)) ?? null;
    }
  } else {
    p = currentPhrase(ps, t);
    if (p) list = p.words;
  }

  const spot: Spot = p && cfg.slots?.length ? cfg.slots[p.i % cfg.slots.length] : cfg.at ?? { x: 0.5, y: 0.5 };
  const size = cfg.size * (cfg.sizeByWidth ? frameW / 1080 : u);
  const lvl = cfg.emph?.level ?? 1;
  const exitDur = cfg.exitDur ?? 0.25;
  const exitK = p && cfg.exit && cfg.exit !== 'cut' ? 1 - prog(t, p.hide - exitDur, p.hide) : 1;
  // phrases that run over lyric lines end where the phrase ends; otherwise a lyric line ends at its last word
  const lineEnd = (w: WordRef) => (cfg.chunk?.acrossLines || cfg.chunk?.endOnStrong ? !!p && w.global === p.words[p.words.length - 1].global : w.last);

  const els = list.map((w, k) => {
    const shownNow = cfg.reveal === 'line' ? true : t >= w.start - 0.02;
    if (!shownNow && !cfg.stable) return null;
    const isE = !!cfg.emph && (w.emph >= lvl || (!!cfg.emph.phraseEnd && cfg.reveal !== 'single' && k === list.length - 1 && list.length > 1));
    let text = applyCase(w.text, cfg.textCase, ly.lang);
    if (cfg.capFirst && k === 0) text = upper(text.slice(0, 1), ly.lang) + text.slice(1);
    if (cfg.suffix && lineEnd(w) && !/[!?…]$/.test(text)) text = text.replace(/[.,;:]+$/, '') + cfg.suffix;
    if (cfg.reveal === 'char' && shownNow) text = typed({ ...w, text }, t);
    if (cfg.tilde && w.held && shownNow && t < w.start + (w.end - w.start) * 0.7) {
      const syl = syllables(text);
      text = (syl.length > 1 ? syl.slice(0, Math.max(1, syl.length - 1)).join('') : text.slice(0, Math.ceil(text.length * 0.6))) + '~';
    }
    const age = t - (cfg.reveal === 'line' ? p!.start : w.start);
    const ed = cfg.enterDur ?? 0.22;
    const e = cfg.enter && cfg.enter !== 'cut' ? prog(age, 0, ed) : 1;
    const ease = 1 - Math.pow(1 - e, 3);
    let op = shownNow ? 1 : 0;
    let tf = '';
    let blur = 0;
    if (cfg.enter === 'fade') op *= ease;
    if (cfg.enter === 'rise') {
      op *= ease;
      tf += ` translateY(${(1 - ease) * 0.35}em)`;
    }
    if (cfg.enter === 'drift') {
      op *= ease;
      tf += ` translate(${(1 - ease) * 0.25}em, ${(1 - ease) * 0.5}em)`;
    }
    if (cfg.enter === 'blur') {
      op *= ease;
      blur += (1 - ease) * 10;
    }
    if (cfg.enter === 'pop') tf += ` scale(${0.85 + 0.15 * ease})`;
    if (cfg.dimNew && shownNow) op *= 0.45 + 0.55 * prog(age, 0.05, 0.5);
    if (cfg.wave) tf += ` translateY(${Math.sin(w.global * 1.7) * cfg.wave}em)`;
    if (cfg.layout === 'scatter') {
      const s = `${w.global}`;
      tf += ` translateY(${(random('y' + s) - 0.5) * 0.5}em) rotate(${(random('r' + s) - 0.5) * 7}deg)`;
    }
    if (cfg.exit === 'blur') blur += (1 - exitK) * 12;
    const italic = isE && cfg.emph?.italic !== undefined ? cfg.emph.italic : cfg.mixItalic ? random(`it${w.global}`) < cfg.mixItalic : cfg.italic;
    const fs = isE && cfg.emph?.scale ? cfg.emph.scale : 1;
    const style: React.CSSProperties = {
      display: 'inline-block',
      whiteSpace: 'pre',
      fontFamily: isE && cfg.emph?.font ? f[cfg.emph.font] : f[cfg.font],
      fontWeight: isE && cfg.emph?.weight ? cfg.emph.weight : cfg.weight ?? 400,
      fontStyle: italic ? 'italic' : 'normal',
      fontSize: `${fs}em`,
      color: isE && cfg.emph?.color ? cfg.emph.color : cfg.color,
      opacity: op,
      transform: tf || undefined,
      filter: blur ? `blur(${blur}px)` : undefined,
      marginLeft: cfg.layout === 'stack' && cfg.stairs ? `${((w.index % 3) - 1) * cfg.stairs}em` : undefined,
      marginRight: cfg.layout === 'scatter' ? `${0.15 + random('m' + w.global) * 0.5}em` : undefined,
      visibility: shownNow ? 'visible' : 'hidden',
    };
    const isLastShown = cfg.cursor && (k === list.length - 1 || !(t >= list[k + 1].start - 0.02));
    return (
      <React.Fragment key={w.global}>
        {cfg.breakLines && w.first && k > 0 ? <div style={{ flexBasis: '100%', height: 0 }} /> : null}
        {cfg.layout === 'justify' && k > 0 ? ' ' : null}
        {cfg.emph?.ownLine && isE ? <div style={{ flexBasis: '100%', height: 0 }} /> : null}
        <span style={style}>
          {text}
          {isLastShown && shownNow ? <Cursor t={t} typing={t < w.start + 0.06 * w.text.length + 0.1} /> : null}
        </span>
        {cfg.emph?.ownLine && isE ? <div style={{ flexBasis: '100%', height: 0 }} /> : null}
      </React.Fragment>
    );
  });

  // columns in groups: cut the phrase into n runs of about the same length, each run one column
  let items: React.ReactNode[] = els;
  if (cfg.layout === 'columns' && cfg.columnGroups && list.length > cfg.columnGroups) {
    const n = cfg.columnGroups;
    const total = list.reduce((a, w) => a + w.text.length + 1, 0);
    const groups: React.ReactNode[][] = Array.from({ length: n }, () => []);
    let acc = 0;
    list.forEach((w, k) => {
      const g = Math.min(n - 1, Math.floor(((acc + (w.text.length + 1) / 2) / total) * n));
      groups[g].push(els[k]);
      acc += w.text.length + 1;
    });
    items = groups.filter((g) => g.length).map((g, gi) => (
      <span key={'g' + gi} style={{ display: 'inline-flex', gap: '0.26em', alignItems: 'baseline', whiteSpace: 'pre' }}>
        {g}
      </span>
    ));
  }
  const flexDir = cfg.layout === 'stack' ? 'column' : 'row';
  const justify = cfg.layout === 'columns' ? 'space-between' : cfg.align === 'left' ? 'flex-start' : cfg.align === 'right' ? 'flex-end' : 'center';
  const block = cfg.layout === 'justify' ? (
    <div
      style={{
        width: '100%',
        fontSize: size,
        lineHeight: cfg.leading ?? 1.1,
        textAlign: 'justify',
        textAlignLast: 'justify',
        letterSpacing: cfg.tracking ? `${cfg.tracking}em` : undefined,
        textShadow: cfg.shadow,
        opacity: (cfg.opacity ?? 1) * exitK,
      }}
    >
      {els}
    </div>
  ) : (
    <div
      style={{
        display: 'flex',
        flexDirection: flexDir,
        flexWrap: cfg.layout === 'stack' ? 'nowrap' : 'wrap',
        justifyContent: flexDir === 'row' ? justify : undefined,
        alignItems: flexDir === 'column' ? (cfg.align === 'left' ? 'flex-start' : cfg.align === 'right' ? 'flex-end' : 'center') : 'baseline',
        columnGap: cfg.layout === 'columns' ? 0 : '0.26em',
        rowGap: `${((cfg.leading ?? 1.15) - 1) * 1}em`,
        width: '100%',
        fontSize: size,
        lineHeight: cfg.leading ?? 1.15,
        letterSpacing: cfg.tracking ? `${cfg.tracking}em` : undefined,
        textAlign: cfg.align ?? 'center',
        textShadow: cfg.shadow,
        opacity: (cfg.opacity ?? 1) * exitK,
      }}
    >
      {items}
    </div>
  );

  return (
    <Stage props={props} frame={cfg.frame} bg={cfg.bg} grade={cfg.grade} wrapPicture={wrapPicture}>
      {cfg.hook ? <HookBar text={props.options?.hook} font={f[cfg.hook.font]} size={cfg.hook.size * u} weight={cfg.hook.weight} color={cfg.hook.color} /> : null}
      {list.length ? (
        <InRegion x={spot.x} y={spot.y} w={spot.w ?? cfg.width ?? 0.86} anchor={spot.anchor ?? (cfg.align === 'left' ? 'left' : cfg.align === 'right' ? 'right' : 'center')}>
          {block}
        </InRegion>
      ) : null}
    </Stage>
  );
};

const Cursor: React.FC<{ t: number; typing: boolean }> = ({ t, typing }) => {
  const on = typing || Math.floor(t * 2) % 2 === 0;
  return <span style={{ display: 'inline-block', width: '0.55em', height: '1.05em', marginLeft: '0.08em', verticalAlign: '-0.18em', background: 'currentColor', opacity: on ? 0.85 : 0 }} />;
};
