"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "", label: "Overview & participants" },
  { href: "/edit", label: "Event details" },
  { href: "/builder", label: "Landing page" },
  { href: "/form-tickets", label: "Form & tickets" },
];

export function EventTabs({ id }: { id: string }) {
  const path = usePathname();
  const base = `/dashboard/events/${id}`;
  return (
    <nav aria-label="Event workspace" className="-mx-4 overflow-x-auto px-4">
      <ul className="flex min-w-max gap-1 border-b border-slate-200">
        {TABS.map((t) => {
          const href = base + t.href;
          const active = t.href === "" ? path === base : path.startsWith(href);
          return (
            <li key={t.label}>
              <Link href={href} aria-current={active ? "page" : undefined}
                className={cn("-mb-px block border-b-2 px-3 py-2.5 text-sm font-medium", active ? "border-accent text-accent" : "border-transparent text-slate-600 hover:text-ink")}>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
