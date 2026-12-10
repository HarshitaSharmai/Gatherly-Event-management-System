import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "ADMIN" ? "/admin" : "/dashboard");
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to manage your events."
      footer={<>New here? <Link className="font-medium text-accent hover:underline" href="/register">Create an organization account</Link></>}>
      <Suspense><LoginForm /></Suspense>
    </AuthShell>
  );
}
