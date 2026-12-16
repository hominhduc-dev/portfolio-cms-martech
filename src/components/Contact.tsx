"use client";
import { portraitUrl } from "@/lib/portrait";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { apiFetch } from "@/lib/api";

const Contact = ({ copy, preview }: { copy: import("@/lib/landing").Landing["content"]; preview?: boolean }) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", message: "" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview) return;
    setLoading(true);
    try {
      await apiFetch("/contact", {
        method: "POST",
        body: JSON.stringify(form),
      });
      toast({ title: "Message sent" });
      setForm({ name: "", email: "", message: "" });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to send message";
      toast({ title: "Failed to send", description: message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="contact" className="py-12 sm:py-24 bg-gradient-subtle">
      <div className="container mx-auto max-w-4xl">
        <div className="text-center mb-8 sm:mb-12">
          <img className="story-return" width="64" height="64" src={portraitUrl(copy.aboutImageUrl, "avatar")} alt="" loading="lazy" />
          <span className="inline-block text-primary text-sm font-medium tracking-wider uppercase mb-3">{copy.contactLabel}</span>
          <h2 className="font-display text-3xl md:text-4xl font-semibold text-foreground mb-3">{copy.contactTitle} <em>{copy.contactAccent}</em></h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            {copy.contactIntro}
          </p>
        </div>

        <div className="p-5 sm:p-8 md:p-10 rounded-2xl border border-border bg-card shadow-card">
          <form className="space-y-5 sm:space-y-6" onSubmit={handleSubmit}>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground" htmlFor="name">
                  {copy.nameLabel}
                </label>
                <Input
                  id="name"
                  className="h-11 text-base md:text-sm"
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  required
                  placeholder={copy.nameHint}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground" htmlFor="email">
                  {copy.emailLabel}
                </label>
                <Input
                  id="email"
                  type="email"
                  className="h-11 text-base md:text-sm"
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  required
                  placeholder={copy.emailHint}
                />
              </div>
            </div>
            <div className="space-y-2">
                <label className="text-sm font-medium text-foreground" htmlFor="message">
                  {copy.messageLabel}
                </label>
              <Textarea
                id="message"
                rows={5}
                className="text-base md:text-sm"
                value={form.message}
                onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
                required
                placeholder={copy.messageHint}
              />
            </div>
            <Button type="submit" size="lg" variant="hero" disabled={preview || loading} className="w-full md:w-auto min-h-[44px]">
              {loading ? "Sending..." : copy.submitText}
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
};

export default Contact;
