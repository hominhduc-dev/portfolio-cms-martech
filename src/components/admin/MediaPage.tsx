"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import MediaLibraryPanel from "@/components/MediaLibraryPanel";

export default function MediaPage() {
  return (
    <Card className="border-border bg-card admin-surface">
      <CardHeader>
        <CardTitle className="font-display text-xl">Media library</CardTitle>
        <p className="text-sm text-muted-foreground">
          Upload images, add alt text, copy URLs, or remove images nothing uses any more.
        </p>
      </CardHeader>
      <CardContent>
        <MediaLibraryPanel />
      </CardContent>
    </Card>
  );
}
