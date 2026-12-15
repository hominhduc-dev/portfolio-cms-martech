"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import MediaLibraryPanel from "@/components/MediaLibraryPanel";
import type { MediaItem } from "./types";

type OpenPicker = (onSelect: (item: MediaItem) => void) => void;

const MediaPickerContext = createContext<OpenPicker | null>(null);

/** Provides a shared "choose from media library" dialog to the admin pages. */
export function MediaPickerProvider({ children }: { children: React.ReactNode }) {
  const [callback, setCallback] = useState<((item: MediaItem) => void) | null>(null);

  const open = useCallback<OpenPicker>((onSelect) => setCallback(() => onSelect), []);
  const value = useMemo(() => open, [open]);

  return (
    <MediaPickerContext.Provider value={value}>
      {children}
      <Dialog open={!!callback} onOpenChange={(isOpen) => !isOpen && setCallback(null)}>
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>Choose from media library</DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[75vh] pr-2">
            {callback && (
              <MediaLibraryPanel
                compact
                onSelect={(item) => {
                  callback(item);
                  setCallback(null);
                }}
              />
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </MediaPickerContext.Provider>
  );
}

export function useMediaPicker() {
  const open = useContext(MediaPickerContext);
  if (!open) throw new Error("MediaPickerProvider is missing");
  return open;
}
