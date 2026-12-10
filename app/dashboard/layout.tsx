import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { requireOrgPage } from "@/lib/auth";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const org = await requireOrgPage(); // redirects if signed out / deactivated / admin
  return (
    <div className="min-h-screen">
      <DashboardNav name={org.name} logoUrl={org.logoUrl} />
      <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8">{children}</div>
    </div>
  );
}
