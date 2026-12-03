import type React from 'react';
import type { EditProps, FrameKind } from '../engine/types';

export type Template = {
  /** stable id used on the command line, e.g. "07-typewriter-serif" */
  id: string;
  name: string;
  /** what it looks like, one sentence */
  description: string;
  /** how the words are timed / which words get emphasis */
  timing: string;
  frame: FrameKind;
  /** supports the --hook caption */
  hook?: boolean;
  /** changes the picture itself, not only the text */
  restyles?: boolean;
  component: React.FC<EditProps>;
};
