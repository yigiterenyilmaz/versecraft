export type Word = {
  text: string;
  start: number;
  end: number;
  score: number;
  /** 0 = plain, 1 = the strongest word of its line, 2 = one of the strongest words of the whole clip */
  emph: 0 | 1 | 2;
  /** the singer holds this word noticeably longer than the rest of the line */
  held: boolean;
  /** the word starts on a beat */
  beat: boolean;
};

export type Line = {
  start: number;
  end: number;
  text: string;
  /** loudness of the line compared with the others (z-score): > 0.5 is a loud / chorus-like line */
  loud: number;
  words: Word[];
};

export type Lyrics = {
  duration: number;
  lines: Line[];
  beats: number[];
  tempo: number;
  lang?: string;
};

export type FrameKind = 'full' | 'letterbox' | 'square' | 'four3' | 'solid';

export type EditOptions = {
  /** text shown as a caption above the video (e.g. "Starting to understand what Pink Floyd meant") */
  hook?: string;
  /** overrides the template's own framing */
  frame?: FrameKind;
  /** mean brightness of the video 0..1, measured by the CLI; lets templates pick dark or light ink */
  luma?: number;
  /** turn the whole edit 90° for videos meant to be watched sideways */
  sideways?: boolean;
  /** what is playing: for templates that show a now-playing card (title and artist from the lyrics search or the
   *  file name, cover from the link's thumbnail or the file's own picture; at = where the part starts in the song) */
  song?: { title?: string; artist?: string; cover?: string; at?: number; length?: number };
};

export type EditProps = {
  lyrics: Lyrics;
  video?: { src: string; durationInFrames?: number; startFrom?: number } | null;
  audio?: { src: string } | null;
  options?: EditOptions;
  width: number;
  height: number;
  fps: number;
};

/** a word with its place in the clip */
export type WordRef = Word & { line: number; index: number; first: boolean; last: boolean; global: number };
