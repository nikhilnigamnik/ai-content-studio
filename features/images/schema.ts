import { z } from "zod";

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const imageOperationSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("removeBackground") }),
  z.object({ type: z.literal("backgroundColor"), color: hexColor }),
  z.object({ type: z.literal("backgroundImage"), imagePath: z.string().min(1) }),
  z.object({ type: z.literal("backgroundScene"), prompt: z.string().min(3) }),
  z.object({ type: z.literal("aiEdit"), prompt: z.string().min(3) }),
  z.object({ type: z.literal("outfit"), referencePath: z.string().min(1), prompt: z.string().default("") }),
  z.object({ type: z.literal("retouch"), strength: z.enum(["light", "strong"]) }),
  z.object({ type: z.literal("upscale"), factor: z.union([z.literal(2), z.literal(4)]) }),
  z.object({
    type: z.literal("adjust"),
    brightness: z.number().min(-0.5).max(0.5),
    contrast: z.number().min(0.5).max(2),
    saturation: z.number().min(0).max(3),
  }),
  z.object({ type: z.literal("instruction"), text: z.string().trim().min(3) }),
]);

export type ImageOperation = z.infer<typeof imageOperationSchema>;

// What Claude turns a plain-language instruction into
export const interpretedEditSchema = z.object({
  operation: z.enum(["removeBackground", "backgroundColor", "backgroundScene", "aiEdit", "retouch", "upscale", "adjust"]),
  prompt: z.string().nullable().describe("Image model prompt for backgroundScene and aiEdit, else null"),
  color: z.string().nullable().describe("Hex colour for backgroundColor, else null"),
  strength: z.enum(["light", "strong"]).nullable(),
  brightness: z.number().nullable().describe("-0.5 to 0.5, 0 means unchanged"),
  contrast: z.number().nullable().describe("0.5 to 2, 1 means unchanged"),
  saturation: z.number().nullable().describe("0 to 3, 1 means unchanged"),
  explanation: z.string().describe("One line telling the user what will be done"),
});

export type InterpretedEdit = z.infer<typeof interpretedEditSchema>;
