"use client";
import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { uploadFile } from "@/lib/client-api";
import { cn } from "@/lib/utils";

/** Click-to-upload image control that stores the returned URL via onChange. */
export function ImageUpload({ value, onChange, label, className, aspect = "aspect-video", endpoint }: {
  value?: string | null; onChange: (url: string) => void; label: string; className?: string; aspect?: string; endpoint?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function pick(file?: File) {
    if (!file) return;
    setBusy(true);
    try { onChange(await uploadFile(file, endpoint)); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Upload failed"); }
    finally { setBusy(false); if (ref.current) ref.current.value = ""; }
  }

  return (
    <div className={cn("relative", className)}>
      <button
        type="button" onClick={() => ref.current?.click()} disabled={busy} aria-label={label}
        className={cn("group relative flex w-full items-center justify-center overflow-hidden rounded-md border border-dashed border-slate-300 bg-slate-50 text-slate-500 hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent", aspect)}
      >
        {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : (
          <span className="flex flex-col items-center gap-1 text-xs">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}{label}
          </span>
        )}
        {busy && value && <span className="absolute inset-0 flex items-center justify-center bg-white/70"><Loader2 className="h-5 w-5 animate-spin" /></span>}
      </button>
      {value && !busy && (
        <button type="button" onClick={() => onChange("")} aria-label={`Remove ${label}`}
          className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-slate-700 shadow hover:bg-white">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}
