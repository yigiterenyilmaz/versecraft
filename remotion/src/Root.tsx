import React from 'react';
import { Composition, type CalculateMetadataFunction } from 'remotion';
import type { EditProps } from './engine/types';
import { sampleLyrics } from './sample';
import { templates } from './templates';

const calc: CalculateMetadataFunction<EditProps> = ({ props }) => ({
  durationInFrames: Math.max(1, Math.round(props.lyrics.duration * props.fps)),
  fps: props.fps,
  width: props.width,
  height: props.height,
});

const defaults: EditProps = { lyrics: sampleLyrics, video: null, audio: null, options: { hook: 'when the lyrics tell your story:' }, width: 1080, height: 1920, fps: 30 };

export const Root: React.FC = () => (
  <>
    {templates.map((t) => (
      <Composition
        key={t.id}
        id={`t${t.id}`}
        component={t.component as React.FC<Record<string, unknown>>}
        defaultProps={defaults as unknown as Record<string, unknown>}
        calculateMetadata={calc as never}
        durationInFrames={Math.round(sampleLyrics.duration * 30)}
        fps={30}
        width={1080}
        height={1920}
      />
    ))}
  </>
);
