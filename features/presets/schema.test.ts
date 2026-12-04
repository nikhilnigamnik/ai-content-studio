import { describe, expect, it } from "vitest";

import { NO_LUT_VALUE } from "@/config/presets";

import { presetFormSchema, toPresetDraft } from "./schema";

const VALID_FORM = {
  label: "Wedding teaser",
  brief: "Soft and romantic. Vows, rings, first dance.",
  targetDurationSec: "40",
  minShotSec: "1",
  maxShotSec: "4",
  beatsPerCut: "2",
  transition: "cut",
  lutFile: "event-clean.cube",
  captionStyle: "clean",
  musicVolume: "0.7",
  originalAudioVolume: "0.5",
};

function firstIssue(form: Record<string, string>): string | undefined {
  const result = presetFormSchema.safeParse(form);
  return result.success ? undefined : result.error.issues[0].message;
}

describe("presetFormSchema", () => {
  it("parses form strings into numbers", () => {
    const parsed = presetFormSchema.parse(VALID_FORM);
    expect(parsed.targetDurationSec).toBe(40);
    expect(parsed.beatsPerCut).toBe(2);
    expect(parsed.musicVolume).toBeCloseTo(0.7);
  });

  it("rejects a longest shot shorter than the shortest", () => {
    expect(firstIssue({ ...VALID_FORM, minShotSec: "3", maxShotSec: "2" })).toMatch(/Longest shot/);
  });

  it("requires a sensible crossfade length for crossfade presets", () => {
    expect(firstIssue({ ...VALID_FORM, transition: "crossfade" })).toMatch(/Crossfade length/);
    expect(firstIssue({ ...VALID_FORM, transition: "crossfade", crossfadeSec: "1.2" })).toMatch(/shorter than the shortest/);
    expect(firstIssue({ ...VALID_FORM, transition: "crossfade", crossfadeSec: "0.3" })).toBeUndefined();
  });

  it("rejects an empty name and out-of-range volumes", () => {
    expect(firstIssue({ ...VALID_FORM, label: "  " })).toMatch(/name/);
    expect(presetFormSchema.safeParse({ ...VALID_FORM, musicVolume: "3" }).success).toBe(false);
  });
});

describe("toPresetDraft", () => {
  it("drops the crossfade length for hard cuts and maps no grade to null", () => {
    const draft = toPresetDraft(
      presetFormSchema.parse({ ...VALID_FORM, crossfadeSec: "0.4", lutFile: NO_LUT_VALUE }),
    );
    expect(draft.settings.crossfadeSec).toBe(0);
    expect(draft.settings.lutFile).toBeNull();
    expect(draft.label).toBe("Wedding teaser");
  });

  it("rounds float noise from the form", () => {
    const draft = toPresetDraft(
      presetFormSchema.parse({ ...VALID_FORM, transition: "crossfade", crossfadeSec: "0.30000000000000004" }),
    );
    expect(draft.settings.crossfadeSec).toBe(0.3);
  });
});
