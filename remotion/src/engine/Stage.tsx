import React, { createContext, useContext } from 'react';
import { AbsoluteFill, Audio, Loop, OffthreadVideo, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import type { EditProps, FrameKind } from './types';

export type Region = { x: number; y: number; w: number; h: number; W: number; H: number };
const RegionCtx = createContext<Region | null>(null);
/** the rectangle the video occupies; templates place text relative to it (outside a Stage: the whole frame) */
export const useRegion = (): Region => {
  const r = useContext(RegionCtx);
  const { width, height } = useVideoConfig();
  return r ?? { x: 0, y: 0, w: width, h: height, W: width, H: height };
};
/** px per design px: sizes are given for a 1080px-wide portrait frame and follow the frame's short side,
 *  so a landscape or square edit gets type of the same size relative to its height as a portrait one has to its width */
export const useUnit = () => {
  const { width, height } = useVideoConfig();
  return Math.min(width, height) / 1080;
};

const regionFor = (kind: FrameKind, W: number, H: number): Region => {
  const box = (ar: number) => {
    let w = W;
    let h = W / ar;
    if (h > H) {
      h = H;
      w = H * ar;
    }
    return { x: (W - w) / 2, y: (H - h) / 2, w, h, W, H };
  };
  if (kind === 'letterbox') return W / H >= 16 / 9 ? { x: 0, y: 0, w: W, h: H, W, H } : box(16 / 9);
  if (kind === 'square') return box(1);
  if (kind === 'four3') return box(4 / 3);
  return { x: 0, y: 0, w: W, h: H, W, H };
};

/** placeholder picture when no video is given (template previews): out-of-focus night lights, like a blurred street at dusk */
const BOKEH = ['255,178,92', '255,122,89', '242,207,107', '255,214,170', '127,183,255', '195,139,255'];
const DemoBackdrop: React.FC = () => {
  const f = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const k = W / 1080;
  const dots = React.useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => {
        const r = (key: string) => random(`bk${i}${key}`);
        const near = r('n') < 0.35;
        return {
          x: r('x'),
          y: 0.08 + r('y') * 0.84,
          size: near ? 150 + r('s') * 190 : 40 + r('s') * 110,
          c: BOKEH[Math.floor(r('c') * BOKEH.length)],
          a: near ? 0.16 + r('a') * 0.16 : 0.3 + r('a') * 0.4,
          sp: 0.15 + r('v') * 0.5,
          ph: r('p') * 6.28,
          near,
        };
      }),
    [],
  );
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(180deg, #07080d 0%, #0f1020 42%, #1a1118 75%, #0a0709 100%)', overflow: 'hidden' }}>
      <AbsoluteFill style={{ background: 'radial-gradient(70% 45% at 50% 62%, rgba(255,150,80,.16), transparent 70%), radial-gradient(60% 35% at 20% 30%, rgba(110,140,255,.10), transparent 70%)' }} />
      {dots.map((d, i) => {
        const s = d.size * k;
        const x = d.x * W + Math.sin(f / 90 + d.ph) * 18 * k + f * d.sp * k * (d.near ? 0.6 : 0.3);
        const y = d.y * H + Math.cos(f / 110 + d.ph) * 10 * k;
        const tw = 0.85 + 0.15 * Math.sin(f / 23 + d.ph * 3);
        const wx = ((x + s) % (W + 2 * s)) - s;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: wx - s / 2,
              top: y - s / 2,
              width: s,
              height: s,
              borderRadius: '50%',
              opacity: d.a * tw,
              background: `radial-gradient(circle, rgba(${d.c},.55) 0%, rgba(${d.c},.45) 52%, rgba(${d.c},.75) 63%, rgba(${d.c},0) 70%)`,
              filter: `blur(${(d.near ? 6 : 1.5) * k}px)`,
            }}
          />
        );
      })}
      <AbsoluteFill style={{ background: 'radial-gradient(120% 80% at 50% 50%, transparent 45%, rgba(0,0,0,.55) 100%)' }} />
    </AbsoluteFill>
  );
};

export const BackgroundVideo: React.FC<{ props: EditProps; style?: React.CSSProperties }> = ({ props, style }) => {
  const { durationInFrames } = useVideoConfig();
  const v = props.video;
  if (!v?.src) return <DemoBackdrop />;
  const loopLen = Math.max(1, Math.min(v.durationInFrames ?? durationInFrames, durationInFrames + (v.startFrom ?? 0)) - (v.startFrom ?? 0));
  const media = (
    <OffthreadVideo
      src={v.src.startsWith('http') ? v.src : staticFile(v.src)}
      muted
      startFrom={v.startFrom ?? 0}
      style={{ width: '100%', height: '100%', objectFit: 'cover', ...style }}
    />
  );
  return loopLen < durationInFrames ? <Loop durationInFrames={loopLen}>{media}</Loop> : media;
};

export type StageProps = {
  props: EditProps;
  frame: FrameKind;
  /** colour around / behind the video */
  bg?: string;
  /** css filter for the picture (colour grade) */
  grade?: string;
  /** draw over the picture, inside the video rectangle */
  overPicture?: React.ReactNode;
  /** wrap the picture (used by the TV and VHS looks) */
  wrapPicture?: (pic: React.ReactNode, r: Region) => React.ReactNode;
  /** hide the picture (template draws its own background) */
  noVideo?: boolean;
  children?: React.ReactNode;
};

export const Stage: React.FC<StageProps> = ({ props, frame, bg = '#000', grade, overPicture, wrapPicture, noVideo, children }) => {
  const { width: W, height: H, durationInFrames, fps } = useVideoConfig();
  const kind = props.options?.frame ?? frame;
  const sideways = props.options?.sideways;
  // turned sideways, everything is laid out on a landscape canvas that is then rotated into the frame
  const r = sideways ? regionFor(kind, H, W) : regionFor(kind, W, H);
  const pic = (
    <div
      style={{
        position: 'absolute',
        // a wrapper (TV, VHS) places the picture itself, so inside it the picture fills its box
        ...(wrapPicture ? { inset: 0 } : { left: r.x, top: r.y, width: r.w, height: r.h }),
        overflow: 'hidden',
        filter: grade,
      }}
    >
      {!noVideo && kind !== 'solid' ? <BackgroundVideo props={props} /> : null}
      {overPicture}
    </div>
  );
  const fadeOut = Math.max(1, durationInFrames - Math.round(fps * 0.35));
  const inner = (
    <RegionCtx.Provider value={r}>
      {wrapPicture ? wrapPicture(pic, r) : pic}
      <AbsoluteFill>{children}</AbsoluteFill>
    </RegionCtx.Provider>
  );
  return (
    <AbsoluteFill style={{ background: bg }}>
      {props.audio?.src ? (
        <Audio
          src={props.audio.src.startsWith('http') ? props.audio.src : staticFile(props.audio.src)}
          volume={(f) => interpolate(f, [0, Math.round(fps * 0.12), fadeOut, durationInFrames], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}
        />
      ) : null}
      {sideways ? (
        <AbsoluteFill style={{ transform: `rotate(90deg)`, width: H, height: W, left: (W - H) / 2, top: (H - W) / 2 }}>{inner}</AbsoluteFill>
      ) : (
        inner
      )}
    </AbsoluteFill>
  );
};

/** text box positioned inside the video rectangle, fractions of its size */
export const InRegion: React.FC<{
  x?: number;
  y?: number;
  w?: number;
  anchor?: 'center' | 'left' | 'right' | 'top-left';
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ x = 0.5, y = 0.5, w = 0.86, anchor = 'center', style, children }) => {
  const r = useRegion();
  const tx = anchor === 'left' || anchor === 'top-left' ? '0' : anchor === 'right' ? '-100%' : '-50%';
  const ty = anchor === 'top-left' ? '0' : '-50%';
  return (
    <div
      style={{
        position: 'absolute',
        left: r.x + r.w * x,
        top: r.y + r.h * y,
        width: r.w * w,
        transform: `translate(${tx}, ${ty})`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: anchor === 'left' || anchor === 'top-left' ? 'flex-start' : anchor === 'right' ? 'flex-end' : 'center',
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** a caption above the video in the black bar (letterbox) or at the top of the picture */
export const HookBar: React.FC<{ text?: string; font: string; size: number; weight?: number; color?: string; lines?: number }> = ({
  text,
  font,
  size,
  weight = 700,
  color = '#fff',
}) => {
  const r = useRegion();
  if (!text) return null;
  const top = r.y > size * 3 ? r.y - size * 0.6 : r.y + size * 2.4;
  return (
    <div
      style={{
        position: 'absolute',
        left: r.x + r.w * 0.06,
        width: r.w * 0.88,
        top,
        transform: 'translateY(-100%)',
        textAlign: 'center',
        fontFamily: font,
        fontWeight: weight,
        fontSize: size,
        lineHeight: 1.22,
        color,
        textShadow: r.y > size * 3 ? undefined : '0 1px 6px rgba(0,0,0,.45)',
      }}
    >
      {text}
    </div>
  );
};
