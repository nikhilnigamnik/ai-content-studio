"use client";

import { useState } from "react";

import { ActionButton } from "@/components/common/action-button";
import { Input } from "@/components/ui/input";

import { retitleThumbnailAction } from "../actions";

interface HeadlineEditorProps {
  thumbnailId: string;
  headline: string;
}

export function HeadlineEditor({ thumbnailId, headline }: HeadlineEditorProps) {
  const [text, setText] = useState(headline);
  return (
    <div className="flex gap-2">
      <Input aria-label="Headline" value={text} maxLength={60} onChange={(event) => setText(event.target.value)} />
      <ActionButton label="Redo" isDisabled={text.trim() === headline} action={() => retitleThumbnailAction(thumbnailId, text)} />
    </div>
  );
}
