"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui";
import { apiFetch } from "@/lib/client-api";

export function DashboardNav({ name, logoUrl, homeHref = "/dashboard", badge }: { name: string; logoUrl?: string | null; homeHref?: string; badge?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    try { await apiFetch("/api/auth/logout", { method: "POST", body: {} }); } finally {
      router.replace("/login"); router.refresh();
    }
  }
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4">
        <Link href={homeHref} className="flex items-center gap-2 font-semibold tracking-tight">
          Gatherly {badge && <span className="rounded bg-ink px-1.5 py-0.5 text-xs font-medium text-white">{badge}</span>}
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-2 text-sm text-slate-600 sm:flex">
            {logoUrl && <img src={logoUrl} alt="" className="h-6 w-6 rounded object-cover" />}
            {name}
          </span>
          <Button variant="outline" size="sm" onClick={logout} loading={busy}><LogOut className="h-4 w-4" />Sign out</Button>
        </div>
      </div>
    </header>
  );
}
