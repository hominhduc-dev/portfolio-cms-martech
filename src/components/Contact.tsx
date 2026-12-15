"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { apiFetch } from "@/lib/api";

const Contact = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", message: "" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
    <section id="contact" className="py-16 sm:py-24 px-4 sm:px-6 bg-gradient-subtle">
      <div className="container mx-auto max-w-4xl">
        <div className="text-center mb-12">
          <span className="inline-block text-primary text-sm font-medium tracking-wider uppercase mb-3">Contact</span>
          <h2 className="font-display text-3xl md:text-4xl font-semibold text-foreground mb-3">Let’s <em>talk.</em></h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Have a role in mind or a project you’d like to build? Tell me about your team and what you need.
          </p>
        </div>

        <div className="p-6 sm:p-8 md:p-10 rounded-2xl border border-border bg-card shadow-card">
          <form className="space-y-6" onSubmit={handleSubmit}>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground" htmlFor="name">
                  Full name
                </label>
                <Input
                  id="name"
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  required
                  placeholder="Jenny"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground" htmlFor="email">
                  Email
                </label>
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  required
                  placeholder="you@example.com"
                />
              </div>
            </div>
            <div className="space-y-2">
                <label className="text-sm font-medium text-foreground" htmlFor="message">
                  Message
                </label>
              <Textarea
                id="message"
                rows={5}
                value={form.message}
                onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
                required
                placeholder="Describe what you need help with..."
              />
            </div>
            <Button type="submit" size="lg" variant="hero" disabled={loading} className="w-full md:w-auto">
              {loading ? "Sending..." : "Send message"}
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
};

export default Contact;
