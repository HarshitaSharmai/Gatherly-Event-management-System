import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Create your organization" };

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "ADMIN" ? "/admin" : "/dashboard");
  return (
    <AuthShell title="Create your organization" subtitle="Set up an account to start hosting events."
      footer={<>Already registered? <Link className="font-medium text-accent hover:underline" href="/login">Sign in</Link></>}>
      <RegisterForm />
    </AuthShell>
  );
}
