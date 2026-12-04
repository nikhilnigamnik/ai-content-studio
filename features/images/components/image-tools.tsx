"use client";

import { useState, useTransition, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Tabs } from "@/components/ui/tabs";
import { FormField } from "@/components/forms/form-field";
import { SOCIAL_IMAGE_FORMATS, type SocialImageFormatId } from "@/config/images";
import { ROUTES } from "@/config/routes";

import { editImageAction } from "../actions";
import type { ImageOperation } from "../schema";

interface ImageToolsProps {
  imageId: string;
  isBusy: boolean;
  brandColor: string;
}

const FORMAT_OPTIONS = Object.entries(SOCIAL_IMAGE_FORMATS).map(([value, format]) => ({ value, label: format.label }));

export function ImageTools({ imageId, isBusy, brandColor }: ImageToolsProps) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [instruction, setInstruction] = useState("");
  const [scene, setScene] = useState("");
  const [color, setColor] = useState(brandColor);
  const [backgroundPath, setBackgroundPath] = useState("");
  const [outfitPath, setOutfitPath] = useState("");
  const [outfitNote, setOutfitNote] = useState("");
  const [exportFormat, setExportFormat] = useState<SocialImageFormatId>("portrait");
  const isDisabled = isBusy || isPending;

  function run(operation: ImageOperation) {
    setError(null);
    startTransition(async () => {
      const result = await editImageAction(imageId, operation);
      if (!result.success) setError(result.error ?? "The edit could not start");
    });
  }

  const tool = (children: ReactNode) => <div className="space-y-3 pt-3">{children}</div>;

  return (
    <div className="space-y-3">
      <Tabs
        ariaLabel="Image tools"
        items={[
          {
            value: "describe",
            label: "Describe",
            content: tool(
              <>
                <Textarea rows={3} aria-label="Describe the edit" placeholder="Make the sky a warm sunset and remove the person on the left" value={instruction} onChange={(event) => setInstruction(event.target.value)} />
                <Button type="button" disabled={isDisabled || instruction.trim().length < 3} onClick={() => run({ type: "instruction", text: instruction })}>
                  Edit with AI
                </Button>
                <p className="text-xs text-neutral-500">Claude turns this into the right tool. AI edits use Cloudflare Workers AI (about $0.015 each).</p>
              </>,
            ),
          },
          {
            value: "background",
            label: "Background",
            content: tool(
              <>
                <Button type="button" variant="secondary" disabled={isDisabled} onClick={() => run({ type: "removeBackground" })}>
                  Remove background (on this Mac)
                </Button>
                <div className="flex items-end gap-2">
                  <FormField label="Solid colour" htmlFor="bg-color">
                    <Input id="bg-color" type="color" className="h-9 w-16 p-1" value={color} onChange={(event) => setColor(event.target.value)} />
                  </FormField>
                  <Button type="button" variant="secondary" disabled={isDisabled} onClick={() => run({ type: "backgroundColor", color })}>
                    Use colour
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Input aria-label="Background image path" placeholder="/Users/you/Backgrounds/stage.jpg" value={backgroundPath} onChange={(event) => setBackgroundPath(event.target.value)} />
                  <Button type="button" variant="secondary" disabled={isDisabled || !backgroundPath} onClick={() => run({ type: "backgroundImage", imagePath: backgroundPath })}>
                    Use image
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Input aria-label="New scene" placeholder="A rooftop bar at night with city lights" value={scene} onChange={(event) => setScene(event.target.value)} />
                  <Button type="button" disabled={isDisabled || scene.trim().length < 3} onClick={() => run({ type: "backgroundScene", prompt: scene })}>
                    Generate scene
                  </Button>
                </div>
              </>,
            ),
          },
          {
            value: "outfit",
            label: "Outfit",
            content: tool(
              <>
                <FormField label="Photo of the outfit" htmlFor="outfit-path" hint="A product photo or another person wearing it">
                  <Input id="outfit-path" placeholder="/Users/you/Products/jacket.jpg" value={outfitPath} onChange={(event) => setOutfitPath(event.target.value)} />
                </FormField>
                <Input aria-label="Outfit notes" placeholder="Optional: keep the sleeves rolled up" value={outfitNote} onChange={(event) => setOutfitNote(event.target.value)} />
                <Button type="button" disabled={isDisabled || !outfitPath} onClick={() => run({ type: "outfit", referencePath: outfitPath, prompt: outfitNote })}>
                  Try it on
                </Button>
              </>,
            ),
          },
          {
            value: "enhance",
            label: "Retouch",
            content: tool(
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" disabled={isDisabled} onClick={() => run({ type: "retouch", strength: "light" })}>
                  Light retouch
                </Button>
                <Button type="button" variant="secondary" disabled={isDisabled} onClick={() => run({ type: "retouch", strength: "strong" })}>
                  Strong retouch
                </Button>
                <Button type="button" variant="secondary" disabled={isDisabled} onClick={() => run({ type: "upscale", factor: 2 })}>
                  Enlarge 2x
                </Button>
                <Button type="button" variant="secondary" disabled={isDisabled} onClick={() => run({ type: "adjust", brightness: 0.05, contrast: 1.1, saturation: 1.2 })}>
                  Auto pop
                </Button>
              </div>,
            ),
          },
          {
            value: "export",
            label: "Export",
            content: tool(
              <>
                <Select ariaLabel="Format" options={FORMAT_OPTIONS} value={exportFormat} onValueChange={(value) => setExportFormat(value as SocialImageFormatId)} />
                <div className="flex gap-2">
                  <a href={ROUTES.imageExport(imageId, exportFormat, "crop")} className="rounded-md bg-white px-3 py-1.5 text-sm font-medium text-neutral-950 hover:bg-neutral-200">
                    Download (crop to fill)
                  </a>
                  <a href={ROUTES.imageExport(imageId, exportFormat, "blur")} className="rounded-md border border-neutral-700 px-3 py-1.5 text-sm hover:bg-neutral-800">
                    Download (fit with blur)
                  </a>
                </div>
              </>,
            ),
          },
        ]}
      />
      {isBusy && <p className="text-sm text-amber-300">Working on the edit...</p>}
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  );
}
