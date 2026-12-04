export const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".heic"] as const;

// Claude takes images up to 5 MB; it scales anything over 1568 px down anyway
export const CLAUDE_IMAGE_MAX_SIDE = 1568;

// klein-9b balances quality and price (about $0.015 per image); dev is sharper and slower
export const FLUX_MODELS = {
  fast: "@cf/black-forest-labs/flux-2-klein-4b",
  default: "@cf/black-forest-labs/flux-2-klein-9b",
  quality: "@cf/black-forest-labs/flux-2-dev",
} as const;
// Workers AI accepts reference images under 512x512
export const FLUX_INPUT_MAX_SIDE = 511;
export const FLUX_OUTPUT_MAX_SIDE = 1920;
export const FLUX_OUTPUT_MIN_SIDE = 256;

export const SOCIAL_IMAGE_FORMATS = {
  square: { label: "Square 1:1 (Instagram feed)", width: 1080, height: 1080 },
  portrait: { label: "Portrait 4:5 (Instagram feed)", width: 1080, height: 1350 },
  story: { label: "Story 9:16 (Reels, Stories)", width: 1080, height: 1920 },
  landscape: { label: "Landscape 16:9 (YouTube, LinkedIn)", width: 1920, height: 1080 },
  linkedin: { label: "LinkedIn 1.91:1", width: 1200, height: 627 },
} as const;
export type SocialImageFormatId = keyof typeof SOCIAL_IMAGE_FORMATS;

export const RETOUCH_PROMPTS = {
  light:
    "Retouch the portrait in image 0 naturally: even out skin tone, reduce blemishes and shine, keep skin texture, face shape, expression, hair, clothes and background exactly the same.",
  strong:
    "Professionally retouch the portrait in image 0: smooth skin, remove blemishes, brighten eyes, even lighting, while keeping the person fully recognisable and the clothes and background unchanged.",
} as const;

export const THUMBNAIL_SIZE = { width: 1280, height: 720 } as const;
export const THUMBNAIL_CANDIDATE_FRAMES = 8;
export const THUMBNAIL_OPTIONS = 3;
