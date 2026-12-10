"use client";
import { Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui";

export function CopyLinkButton({ path, label = "Copy public link" }: { path: string; label?: string }) {
  return (
    <Button variant="outline" size="sm" onClick={async () => {
      try { await navigator.clipboard.writeText(`${window.location.origin}${path}`); toast.success("Link copied"); }
      catch { toast.error("Couldn't copy — select the link and copy it manually."); }
    }}>
      <Link2 className="h-4 w-4" />{label}
    </Button>
  );
}
