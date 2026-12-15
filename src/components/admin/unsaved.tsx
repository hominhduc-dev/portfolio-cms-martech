"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Guard = { dirty: boolean; discard?: () => void };

type UnsavedContextValue = {
  setGuard: (id: string, guard: Guard | null) => void;
  /** Runs the action now, or after the user agrees to drop unsaved edits. */
  guard: (action: () => void) => void;
  anyDirty: boolean;
};

const UnsavedContext = createContext<UnsavedContextValue | null>(null);

export function UnsavedChangesProvider({ children }: { children: React.ReactNode }) {
  const guards = useRef(new Map<string, Guard>());
  const [anyDirty, setAnyDirty] = useState(false);
  const [pending, setPending] = useState<(() => void) | null>(null);

  const setGuard = useCallback((id: string, guard: Guard | null) => {
    if (guard) guards.current.set(id, guard);
    else guards.current.delete(id);
    setAnyDirty([...guards.current.values()].some((g) => g.dirty));
  }, []);

  const guard = useCallback((action: () => void) => {
    if ([...guards.current.values()].some((g) => g.dirty)) {
      setPending(() => action);
    } else {
      action();
    }
  }, []);

  useEffect(() => {
    if (!anyDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [anyDirty]);

  const value = useMemo(() => ({ setGuard, guard, anyDirty }), [setGuard, guard, anyDirty]);

  return (
    <UnsavedContext.Provider value={value}>
      {children}
      <Dialog open={!!pending} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Discard unsaved changes?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            You have edits on this page that are not saved. Leaving now discards them.
          </p>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setPending(null)}>
              Stay
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                const action = pending;
                setPending(null);
                for (const g of guards.current.values()) if (g.dirty) g.discard?.();
                action?.();
              }}
            >
              Discard & continue
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </UnsavedContext.Provider>
  );
}

function useUnsavedContext() {
  const ctx = useContext(UnsavedContext);
  if (!ctx) throw new Error("UnsavedChangesProvider is missing");
  return ctx;
}

/** Declares that this page has unsaved edits; discard runs if the user leaves anyway. */
export function useUnsavedChanges(dirty: boolean, discard?: () => void) {
  const { setGuard } = useUnsavedContext();
  const id = useId();
  const discardRef = useRef(discard);
  discardRef.current = discard;

  useEffect(() => {
    setGuard(id, { dirty, discard: () => discardRef.current?.() });
  }, [dirty, id, setGuard]);

  useEffect(() => () => setGuard(id, null), [id, setGuard]);
}

export function useGuard() {
  return useUnsavedContext().guard;
}

export function useAnyUnsaved() {
  return useUnsavedContext().anyDirty;
}

/** A Link that asks before leaving a page with unsaved edits. */
export function GuardedLink({ href, onClick, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const { guard, anyDirty } = useUnsavedContext();
  const router = useRouter();
  return (
    <Link
      href={href}
      {...props}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || !anyDirty || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        guard(() => router.push(href));
      }}
    />
  );
}
