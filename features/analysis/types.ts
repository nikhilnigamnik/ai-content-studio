export interface TranscriptWord {
  word: string;
  start: number;
  end: number;
}

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
  words: TranscriptWord[];
}

export interface Transcript {
  language: string | null;
  segments: TranscriptSegment[];
}

export interface Scene {
  start: number;
  end: number;
}

export interface Keyframe {
  time: number;
  sceneIndex: number;
  path: string;
}

export interface AssetAnalysis {
  transcript: Transcript;
  scenes: Scene[];
  keyframes: Keyframe[];
}

export interface BeatGrid {
  bpm: number;
  beats: number[];
}
