export const VIDEO_EXTENSIONS = [".mp4", ".mov", ".m4v", ".mkv", ".mts", ".avi"] as const;
export const AUDIO_EXTENSIONS = [".mp3", ".wav", ".m4a", ".aac", ".flac", ".aiff"] as const;

export const PROXY_HEIGHT = 720;
export const PROXY_BITRATE = "4M";
export const ANALYSIS_AUDIO_SAMPLE_RATE = 16000;

// ffmpeg scene score is 0-1; 0.3 catches hard cuts without firing on every camera shake
export const SCENE_CHANGE_THRESHOLD = 0.3;
export const MIN_SCENE_DURATION_SEC = 1.0;

export const KEYFRAME_WIDTH = 512;
export const MAX_KEYFRAMES_PER_ASSET = 24;

// Under the 10 MB body that proxy.ts can buffer
export const UPLOAD_CHUNK_BYTES = 8 * 1024 * 1024;
export const STALE_UPLOAD_MS = 7 * 24 * 60 * 60 * 1000;

// A file still growing on disk (being copied in) is skipped until its size is stable
export const INBOX_STABLE_CHECK_MS = 3000;
