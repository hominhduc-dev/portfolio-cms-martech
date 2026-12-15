"use client";

import { useState } from "react";
import LandingEditor, { storageKey } from "@/components/LandingEditor";
import { useMediaPicker } from "./MediaPicker";
import { useUnsavedChanges } from "./unsaved";

export default function LandingStudioPage() {
  const [dirty, setDirty] = useState(false);
  const openMediaPicker = useMediaPicker();
  useUnsavedChanges(dirty, () => {
    sessionStorage.removeItem(storageKey);
    setDirty(false);
  });

  return (
    <LandingEditor
      onDirtyChange={setDirty}
      onOpenMediaPicker={(onPick) => openMediaPicker((item) => onPick(item.url))}
    />
  );
}
