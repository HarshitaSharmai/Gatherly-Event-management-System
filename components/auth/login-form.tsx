"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button, Field, Input } from "@/components/ui";
import { loginSchema } from "@/lib/validators";
import { apiFetch, ApiError, applyFieldErrors } from "@/lib/client-api";

type Values = z.input<typeof loginSchema>;

export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [formError, setFormError] = useState("");
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(loginSchema) });

  async function onSubmit(values: Values) {
    setFormError("");
    try {
      const res = await apiFetch<{ redirectTo: string }>("/api/auth/login", { body: values });
      // Only follow same-site relative redirects (prevents open-redirect abuse).
      const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
      router.replace(safeNext && res.redirectTo === "/dashboard" ? safeNext : res.redirectTo);
      router.refresh();
    } catch (e) {
      applyFieldErrors(e, setError);
      setFormError(e instanceof ApiError ? e.message : "Something went wrong.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {formError && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}
      <Field label="Email" htmlFor="email" error={errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
      </Field>
      <Field label="Password" htmlFor="password" error={errors.password?.message}>
        <Input id="password" type="password" autoComplete="current-password" aria-invalid={!!errors.password} {...register("password")} />
      </Field>
      <Button type="submit" className="w-full" loading={isSubmitting}>{isSubmitting ? "Signing in…" : "Sign in"}</Button>
    </form>
  );
}
