import React, { useMemo } from 'react';
import { AbsoluteFill, random, useCurrentFrame } from 'remotion';
import type { Region } from './Stage';

/** film grain over the whole frame */
export const Grain: React.FC<{ opacity?: number; scale?: number; blend?: React.CSSProperties['mixBlendMode'] }> = ({
  opacity = 0.12,
  scale = 0.9,
  blend = 'overlay',
}) => {
  const f = useCurrentFrame();
  const id = `grain${f % 6}`;
  return (
    <AbsoluteFill style={{ opacity, mixBlendMode: blend, pointerEvents: 'none' }}>
      <svg width="100%" height="100%">
        <filter id={id}>
          <feTurbulence type="fractalNoise" baseFrequency={scale} numOctaves={2} seed={f % 97} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${id})`} />
      </svg>
    </AbsoluteFill>
  );
};

/** svg filter that roughens glyph edges like worn print; use with filter: url(#worn) */
export const WornDefs: React.FC<{ id?: string; amount?: number }> = ({ id = 'worn', amount = 3 }) => {
  const f = useCurrentFrame();
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }}>
      <filter id={id} x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={Math.floor(f / 3) % 50} result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale={amount} xChannelSelector="R" yChannelSelector="G" result="d" />
        <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves={1} seed={7} result="speck" />
        <feColorMatrix in="speck" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.2 1.6" result="mask" />
        <feComposite in="d" in2="mask" operator="in" />
      </filter>
    </svg>
  );
};

export const Scanlines: React.FC<{ opacity?: number; gap?: number }> = ({ opacity = 0.18, gap = 4 }) => (
  <AbsoluteFill
    style={{
      pointerEvents: 'none',
      opacity,
      background: `repeating-linear-gradient(0deg, rgba(0,0,0,.9) 0px, rgba(0,0,0,.9) 1px, transparent ${gap * 0.5}px, transparent ${gap}px)`,
    }}
  />
);

/** a radial displacement map that bulges the picture like a curved CRT screen */
const useBarrelMap = (w: number, h: number) =>
  useMemo(() => {
    const W = 256;
    const H = Math.max(64, Math.round((256 * h) / w));
    if (typeof document === 'undefined') return '';
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const nx = (x / (W - 1)) * 2 - 1;
        const ny = (y / (H - 1)) * 2 - 1;
        const r2 = nx * nx + ny * ny;
        // pull samples toward the centre more at the edges -> bulging picture
        const dx = -nx * r2 * 0.5;
        const dy = -ny * r2 * 0.5;
        const i = (y * W + x) * 4;
        img.data[i] = Math.round(128 + dx * 127);
        img.data[i + 1] = Math.round(128 + dy * 127);
        img.data[i + 2] = 128;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL();
  }, [w, h]);

/** old television: bulged picture in a rounded screen, scanlines, vignette, flicker */
export const CrtScreen: React.FC<{ r: Region; children: React.ReactNode; inset?: number }> = ({ r, children, inset = 0.035 }) => {
  const f = useCurrentFrame();
  const map = useBarrelMap(r.w, r.h);
  const flicker = 0.94 + random(`fl${f}`) * 0.06;
  const pad = r.w * inset;
  const w = r.w - pad * 2;
  const h = r.h - pad * 2;
  return (
    <div style={{ position: 'absolute', left: r.x + pad, top: r.y + pad, width: w, height: h }}>
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        <filter id="crt" x="0" y="0" width="100%" height="100%" filterUnits="objectBoundingBox" primitiveUnits="userSpaceOnUse">
          <feImage href={map} x="0" y="0" width={w} height={h} preserveAspectRatio="none" result="m" />
          <feDisplacementMap in="SourceGraphic" in2="m" scale={w * 0.16} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: `${w * 0.09}px / ${h * 0.1}px`,
          overflow: 'hidden',
          filter: `url(#crt) brightness(${flicker})`,
          boxShadow: 'inset 0 0 50px 12px rgba(0,0,0,.6)',
        }}
      >
        <div style={{ position: 'absolute', inset: 0, filter: 'sepia(.18) saturate(.95) contrast(1.1) brightness(1.08)' }}>{children}</div>
        <Scanlines opacity={0.12} gap={Math.max(3, h / 240)} />
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 62%, rgba(0,0,0,.45) 100%)' }} />
        <AbsoluteFill style={{ boxShadow: `inset 0 0 ${w * 0.05}px ${w * 0.02}px rgba(0,0,0,.85)`, borderRadius: 'inherit' }} />
      </div>
    </div>
  );
};

/** worn VHS tape: green-grey grade, noise, jitter, rolling tracking band */
export const VhsLook: React.FC<{ r: Region; children: React.ReactNode }> = ({ r, children }) => {
  const f = useCurrentFrame();
  const jx = (random(`j${f}`) - 0.5) * 3;
  const band = ((f * 7) % (r.h * 1.6)) - r.h * 0.3;
  return (
    <div style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: `translateX(${jx}px)`,
          filter: 'grayscale(1) sepia(.45) hue-rotate(38deg) saturate(.75) contrast(1.25) brightness(.78) blur(0.6px)',
        }}
      >
        {children}
      </div>
      <Grain opacity={0.28} scale={1.2} blend="overlay" />
      <Scanlines opacity={0.25} gap={3} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: band, height: r.h * 0.05, background: 'linear-gradient(180deg, transparent, rgba(255,255,255,.08), transparent)', filter: 'blur(2px)' }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,.6) 100%)' }} />
    </div>
  );
};
