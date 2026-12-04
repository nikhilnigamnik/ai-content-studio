import type { BrandKit } from "@/features/settings/schema";
import { escapeAssText } from "@/features/render/captions";

// ASS colours are &HAABBGGRR, with alpha 00 meaning opaque
export function hexToAssColor(hex: string, alpha = 0): string {
  const value = hex.replace("#", "");
  const [r, g, b] = [value.slice(0, 2), value.slice(2, 4), value.slice(4, 6)];
  return `&H${alpha.toString(16).padStart(2, "0").toUpperCase()}${b}${g}${r}`.toUpperCase();
}

interface ThumbnailAssInput {
  width: number;
  height: number;
  headline: string;
  brand: BrandKit;
}

export function buildThumbnailAss({ width, height, headline, brand }: ThumbnailAssInput): string {
  const isPortrait = height > width;
  const fontSize = Math.round((isPortrait ? width : height) * (isPortrait ? 0.12 : 0.13));
  const outline = Math.max(4, Math.round(fontSize * 0.08));
  const margin = Math.round(height * (isPortrait ? 0.14 : 0.07));
  const side = Math.round(width * 0.06);
  const style = [
    "Headline",
    brand.fontFamily,
    fontSize,
    hexToAssColor(brand.textColor),
    hexToAssColor(brand.textColor),
    hexToAssColor(brand.primaryColor),
    hexToAssColor("#000000", 0x60),
    -1, 0, 0, 0, 100, 100, 0, 0, 1, outline, Math.round(outline / 2), 2, side, side, margin, 1,
  ].join(",");
  return [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: ${style}`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    `Dialogue: 0,0:00:00.00,0:00:10.00,Headline,,0,0,0,,${escapeAssText(headline.toUpperCase())}`,
    "",
  ].join("\n");
}

interface ComposeArgsInput {
  framePath: string;
  logoPath: string | null;
  assFile: string;
  outputPath: string;
  width: number;
  height: number;
  shadeColor: string;
}

// Paths in the filtergraph are relative to the job's work directory, so nothing needs escaping
export function buildComposeArgs({ framePath, logoPath, assFile, outputPath, width, height, shadeColor }: ComposeArgsInput): string[] {
  const shadeTop = Math.round(height * 0.55);
  const base =
    `[0:v]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},` +
    `eq=contrast=1.08:saturation=1.18,` +
    `drawbox=x=0:y=${shadeTop}:w=iw:h=ih-${shadeTop}:color=${shadeColor}@0.45:t=fill,` +
    `subtitles=${assFile}`;
  const args = ["-y", "-i", framePath];
  if (!logoPath) {
    return [...args, "-filter_complex", `${base}[out]`, "-map", "[out]", "-frames:v", "1", "-q:v", "3", outputPath];
  }
  const logoWidth = Math.round(Math.min(width, height) * 0.18);
  const margin = Math.round(Math.min(width, height) * 0.04);
  return [
    ...args,
    "-i",
    logoPath,
    "-filter_complex",
    `${base}[bg];[1:v]scale=${logoWidth}:-1[logo];[bg][logo]overlay=W-w-${margin}:${margin}[out]`,
    "-map",
    "[out]",
    "-frames:v",
    "1",
    "-q:v",
    "3",
    outputPath,
  ];
}

// Spreads candidate frames across the middle of the video, avoiding fades at either end
export function candidateTimes(durationSec: number, count: number): number[] {
  const start = durationSec * 0.08;
  const span = durationSec * 0.84;
  return Array.from({ length: count }, (_, index) => Number((start + (span * (index + 0.5)) / count).toFixed(2)));
}
