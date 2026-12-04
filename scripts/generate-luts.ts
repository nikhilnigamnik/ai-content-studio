import fs from "node:fs/promises";
import path from "node:path";

import { DATA_PATHS } from "@/config/paths";

// Starter grades so presets work out of the box. Replace them with
// professional .cube files of the same name in data/luts when you have them.

const LUT_SIZE = 17;

interface Grade {
  contrast: number;
  saturation: number;
  warmth: number;
  shadowTint: [number, number, number];
  highlightTint: [number, number, number];
}

const GRADES: Record<string, Grade> = {
  "club-neon.cube": {
    contrast: 1.25,
    saturation: 1.3,
    warmth: -0.02,
    shadowTint: [0.03, -0.02, 0.06],
    highlightTint: [0.02, 0.01, -0.01],
  },
  "concert-warm.cube": {
    contrast: 1.15,
    saturation: 1.12,
    warmth: 0.05,
    shadowTint: [0.01, 0, 0.02],
    highlightTint: [0.03, 0.01, -0.02],
  },
  "event-clean.cube": {
    contrast: 1.06,
    saturation: 1.06,
    warmth: 0.015,
    shadowTint: [0, 0, 0],
    highlightTint: [0.005, 0.005, 0],
  },
  "brand-neutral.cube": {
    contrast: 1.1,
    saturation: 0.98,
    warmth: 0,
    shadowTint: [0, 0.005, 0.01],
    highlightTint: [0, 0, 0],
  },
};

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function sCurve(value: number, contrast: number): number {
  const centred = (value - 0.5) * contrast;
  return clamp01(0.5 + centred / (1 + Math.abs(centred) * (contrast - 1)));
}

function applyGrade(rgb: [number, number, number], grade: Grade): [number, number, number] {
  const luma = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  const shadowWeight = (1 - luma) ** 2;
  const highlightWeight = luma ** 2;

  return rgb.map((channel, index) => {
    let value = luma + (channel - luma) * grade.saturation;
    value = sCurve(value, grade.contrast);
    if (index === 0) value += grade.warmth;
    if (index === 2) value -= grade.warmth;
    value += grade.shadowTint[index] * shadowWeight + grade.highlightTint[index] * highlightWeight;
    return clamp01(value);
  }) as [number, number, number];
}

function buildCube(name: string, grade: Grade): string {
  const lines = [`TITLE "${name}"`, `LUT_3D_SIZE ${LUT_SIZE}`, "DOMAIN_MIN 0 0 0", "DOMAIN_MAX 1 1 1"];
  const step = 1 / (LUT_SIZE - 1);
  // .cube order: red changes fastest, then green, then blue
  for (let b = 0; b < LUT_SIZE; b += 1) {
    for (let g = 0; g < LUT_SIZE; g += 1) {
      for (let r = 0; r < LUT_SIZE; r += 1) {
        const out = applyGrade([r * step, g * step, b * step], grade);
        lines.push(out.map((value) => value.toFixed(6)).join(" "));
      }
    }
  }
  return `${lines.join("\n")}\n`;
}

async function main(): Promise<void> {
  await fs.mkdir(DATA_PATHS.luts, { recursive: true });
  for (const [fileName, grade] of Object.entries(GRADES)) {
    const target = path.join(DATA_PATHS.luts, fileName);
    const exists = await fs
      .access(target)
      .then(() => true)
      .catch(() => false);
    if (exists) {
      console.log(`Skipping ${fileName}, already exists`);
      continue;
    }
    await fs.writeFile(target, buildCube(fileName, grade));
    console.log(`Wrote ${target}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
