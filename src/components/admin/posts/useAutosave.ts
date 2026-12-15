"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { PostForm } from "../types";

export type AutosaveState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "saved"; at: string }
  | { status: "error" };

const AUTOSAVE_DELAY_MS = 1500;

/**
 * Keeps unsaved editor state on the server while the form differs from the
 * last saved version, so edits survive a closed tab, a crash or another device.
 * The key is "new" for a post that does not exist yet, else the post id.
 */
export function useAutosave(options: {
  key: string;
  form: PostForm;
  dirty: boolean;
  /** Off until the user has decided about an autosave found on load. */
  enabled: boolean;
  baseUpdatedAt: string | null;
}) {
  const { key, form, dirty, enabled, baseUpdatedAt } = options;
  const [state, setState] = useState<AutosaveState>({ status: "idle" });
  const generation = useRef(0);

  useEffect(() => {
    if (!enabled || !dirty) return;
    const run = ++generation.current;
    const timer = setTimeout(async () => {
      setState({ status: "saving" });
      try {
        const res = await apiFetch<{ updatedAt: string }>(`/admin/posts/autosave/${key}`, {
          method: "PUT",
          body: JSON.stringify({ data: form, baseUpdatedAt }),
        });
        if (run === generation.current) setState({ status: "saved", at: res.updatedAt });
      } catch {
        if (run === generation.current) setState({ status: "error" });
      }
    }, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [key, form, dirty, enabled, baseUpdatedAt]);

  /** Drops the server copy, e.g. when the user discards their edits. */
  const clear = useCallback(async () => {
    generation.current++;
    setState({ status: "idle" });
    try {
      await apiFetch(`/admin/posts/autosave/${key}`, { method: "DELETE" });
    } catch {
      // A leftover autosave is offered again next time; nothing breaks.
    }
  }, [key]);

  /** Forget the status after a manual save (the server deleted the copy). */
  const markSaved = useCallback(() => {
    generation.current++;
    setState({ status: "idle" });
  }, []);

  return { state, clear, markSaved };
}
