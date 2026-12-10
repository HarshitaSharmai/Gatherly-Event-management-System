"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, ExternalLink, Lock, LockOpen, Rocket, Trash2, Undo2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button, ConfirmDialog } from "@/components/ui";
import { CopyLinkButton } from "@/components/copy-button";
import { apiFetch, ApiError } from "@/lib/client-api";

type Status = "DRAFT" | "PUBLISHED" | "CLOSED" | "CANCELLED";
type Action = "publish" | "unpublish" | "close" | "reopen" | "cancel";

const DONE: Record<Action, string> = {
  publish: "Published", unpublish: "Unpublished", close: "Registrations closed", reopen: "Registrations reopened", cancel: "Event cancelled",
};

export function EventActions({ id, slug, status, takenDown }: { id: string; slug: string; status: Status; takenDown: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"cancel" | "delete" | null>(null);

  async function run(action: Action) {
    setBusy(action);
    try {
      await apiFetch(`/api/events/${id}/status`, { body: { action } });
      toast.success(DONE[action]);
      router.refresh();
    } catch (e) { toast.error(e instanceof ApiError ? e.message : "Action failed"); }
    finally { setBusy(null); setConfirm(null); }
  }
  async function remove() {
    setBusy("delete");
    try {
      await apiFetch(`/api/events/${id}`, { method: "DELETE" });
      toast.success("Event deleted");
      router.replace("/dashboard"); router.refresh();
    } catch (e) { toast.error(e instanceof ApiError ? e.message : "Delete failed"); setBusy(null); setConfirm(null); }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === "DRAFT" && <Button size="sm" onClick={() => run("publish")} loading={busy === "publish"} disabled={takenDown}><Rocket className="h-4 w-4" />Publish</Button>}
      {status === "CLOSED" && <Button size="sm" onClick={() => run("reopen")} loading={busy === "reopen"} disabled={takenDown}><LockOpen className="h-4 w-4" />Reopen registrations</Button>}
      {status === "PUBLISHED" && <Button size="sm" variant="outline" onClick={() => run("close")} loading={busy === "close"}><Lock className="h-4 w-4" />Close registrations</Button>}
      {(status === "PUBLISHED" || status === "CLOSED") && <Button size="sm" variant="outline" onClick={() => run("unpublish")} loading={busy === "unpublish"}><Undo2 className="h-4 w-4" />Unpublish</Button>}

      <Link href={`/event/${slug}?preview=true`} target="_blank" className="inline-flex h-8 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium hover:bg-slate-50"><Eye className="h-4 w-4" />Preview</Link>
      {status === "PUBLISHED" && (
        <>
          <Link href={`/event/${slug}`} target="_blank" className="inline-flex h-8 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium hover:bg-slate-50"><ExternalLink className="h-4 w-4" />View live</Link>
          <CopyLinkButton path={`/event/${slug}`} />
        </>
      )}

      <span className="grow" />
      {status !== "CANCELLED" && <Button size="sm" variant="ghost" onClick={() => setConfirm("cancel")}><XCircle className="h-4 w-4" />Cancel event</Button>}
      <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setConfirm("delete")}><Trash2 className="h-4 w-4" />Delete</Button>

      <ConfirmDialog open={confirm === "cancel"} onClose={() => setConfirm(null)} onConfirm={() => run("cancel")} loading={busy === "cancel"} danger
        title="Cancel this event?" description="The public page will show the event as cancelled and registrations stop. Existing registrations are kept." confirmLabel="Cancel event" />
      <ConfirmDialog open={confirm === "delete"} onClose={() => setConfirm(null)} onConfirm={remove} loading={busy === "delete"} danger
        title="Delete this event permanently?" description="This removes the event, its landing page, ticket categories and ALL registrations. This can't be undone." confirmLabel="Delete forever" />
    </div>
  );
}
