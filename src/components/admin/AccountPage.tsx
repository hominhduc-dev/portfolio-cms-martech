"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Eye, EyeOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { apiFetch, ApiError } from "@/lib/api";
import { changePassword, getSession } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";

// Same rules as the server (server/src/routes/auth.ts), checked as you type.
const MIN_LENGTH = 10;
const MAX_BYTES = 72;

function rules(next: string, current: string, username: string) {
  const bytes = new TextEncoder().encode(next).length;
  return [
    { ok: next.length >= MIN_LENGTH, label: `At least ${MIN_LENGTH} characters` },
    { ok: bytes <= MAX_BYTES, label: `At most ${MAX_BYTES} bytes` },
    { ok: next.trim() === next, label: "No spaces at the start or end" },
    { ok: !!next && next !== current, label: "Different from the current password" },
    { ok: !!next && (!username || !next.toLowerCase().includes(username.toLowerCase())), label: "Does not include the username" },
    { ok: new Set(next).size >= 4, label: "Not too repetitive" },
  ];
}

type Field = "currentPassword" | "newPassword" | "confirm";

export default function AccountPage() {
  const { toast } = useToast();
  const me = useQuery({ queryKey: ["auth", "me"], queryFn: getSession, staleTime: Infinity });
  const username = me.data?.username ?? "";

  const [revoking, setRevoking] = useState(false);
  async function revokeChatGPT() {
    if (!window.confirm("Disconnect all ChatGPT sessions for this account?")) return;
    setRevoking(true);
    try {
      const { count } = await apiFetch<{count:number}>("/auth/revoke-chatgpt", { method: "POST" });
      toast({title: count ? "ChatGPT disconnected" : "No connections to revoke"});
    } catch (e) {
      toast({title: "Could not revoke access", description: getErrorMessage(e), variant:"destructive"});
    } finally {
      setRevoking(false);
    }
  }

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ field: Field; message: string } | null>(null);

  const checks = rules(next, current, username);
  const allOk = checks.every((c) => c.ok);
  const matches = confirm.length > 0 && confirm === next;
  const canSubmit = !!current && allOk && matches && !saving;

  const submit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    setError(null);
    try {
      await changePassword(current, next);
      setCurrent("");
      setNext("");
      setConfirm("");
      toast({ title: "Password changed", description: "Every other browser and device has been signed out." });
    } catch (err: unknown) {
      const field = err instanceof ApiError && (err.data as { field?: Field } | null)?.field;
      setError({ field: field || "currentPassword", message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const type = show ? "text" : "password";
  const fieldError = (field: Field) =>
    error?.field === field ? (
      <p className="text-xs text-destructive" role="alert">
        {error.message}
      </p>
    ) : null;

  return (
    <Card className="border-border bg-card admin-surface max-w-xl">
      <CardHeader className="space-y-1">
        <CardTitle className="font-display text-xl">Account</CardTitle>
        <p className="text-sm text-muted-foreground">
          Signed in as <span className="font-medium text-foreground">{username || "…"}</span>
        </p>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Change password</h3>
            <Button type="button" variant="ghost" size="sm" className="gap-1.5" onClick={() => setShow((v) => !v)}>
              {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {show ? "Hide" : "Show"}
            </Button>
          </div>

          {/* Lets password managers save the new password under the right account. */}
          <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />

          <div className="space-y-1.5">
            <Label htmlFor="current-password">Current password</Label>
            <Input
              id="current-password"
              type={type}
              autoComplete="current-password"
              value={current}
              onChange={(e) => {
                setCurrent(e.target.value);
                if (error?.field === "currentPassword") setError(null);
              }}
              aria-invalid={error?.field === "currentPassword"}
            />
            {fieldError("currentPassword")}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-password">New password</Label>
            <Input
              id="new-password"
              type={type}
              autoComplete="new-password"
              value={next}
              onChange={(e) => {
                setNext(e.target.value);
                if (error?.field === "newPassword") setError(null);
              }}
              aria-invalid={error?.field === "newPassword"}
              aria-describedby="password-rules"
            />
            {fieldError("newPassword")}
            <ul id="password-rules" className="grid gap-1 pt-1 text-xs sm:grid-cols-2">
              {checks.map((c) => (
                <li key={c.label} className={`flex items-center gap-1.5 ${c.ok ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}>
                  {c.ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                  {c.label}
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirm-password">Confirm new password</Label>
            <Input
              id="confirm-password"
              type={type}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              aria-invalid={confirm.length > 0 && !matches}
            />
            {confirm.length > 0 && !matches && <p className="text-xs text-destructive">The passwords do not match.</p>}
          </div>

          <p className="text-xs text-muted-foreground">
            Changing the password signs out every other browser and device; this one stays signed in.
          </p>

          <div className="flex justify-end">
            <Button type="submit" disabled={!canSubmit}>
              {saving ? "Changing…" : "Change password"}
            </Button>
          </div>
        </form>
        {me.data?.chatgptEnabled && <section className="mt-8 space-y-3 border-t pt-6">
          <h2 className="font-semibold">ChatGPT access</h2>
          <p className="text-sm text-muted-foreground">Disconnect all OAuth sessions for this account. API keys stay active.</p>
          <Button type="button" variant="outline" onClick={revokeChatGPT} disabled={revoking}>Revoke ChatGPT access</Button>
        </section>}
      </CardContent>
    </Card>
  );
}
