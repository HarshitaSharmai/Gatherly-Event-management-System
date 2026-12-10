"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { registerSchema } from "@/lib/validators";
import { apiFetch, ApiError, applyFieldErrors } from "@/lib/client-api";

type Values = z.input<typeof registerSchema>;

export function RegisterForm() {
  const router = useRouter();
  const [logo, setLogo] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [logoError, setLogoError] = useState("");
  const [formError, setFormError] = useState("");
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(registerSchema) });

  function pickLogo(file?: File) {
    setLogoError("");
    if (!file) return setLogo(null), setPreview("");
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return setLogoError("Logo must be a PNG, JPG, WebP or GIF image.");
    if (file.size > 5 * 1024 * 1024) return setLogoError("Logo must be smaller than 5 MB.");
    setLogo(file);
    setPreview(URL.createObjectURL(file));
  }

  async function onSubmit(values: Values) {
    setFormError("");
    const form = new FormData();
    Object.entries(values).forEach(([k, v]) => form.append(k, String(v ?? "")));
    if (logo) form.append("logo", logo);
    try {
      await apiFetch("/api/auth/register", { form });
      router.replace("/dashboard");
      router.refresh();
    } catch (e) {
      applyFieldErrors(e, setError);
      setFormError(e instanceof ApiError ? e.message : "Something went wrong.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {formError && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}
      <Field label="Organization name" htmlFor="name" error={errors.name?.message}>
        <Input id="name" autoComplete="organization" aria-invalid={!!errors.name} {...register("name")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
        </Field>
        <Field label="Phone" htmlFor="phone" error={errors.phone?.message}>
          <Input id="phone" type="tel" autoComplete="tel" placeholder="+91 98765 43210" aria-invalid={!!errors.phone} {...register("phone")} />
        </Field>
      </div>
      <Field label="Password" htmlFor="password" hint="At least 8 characters with a letter and a number." error={errors.password?.message}>
        <Input id="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register("password")} />
      </Field>
      <Field label="Description (optional)" htmlFor="description" error={errors.description?.message}>
        <Textarea id="description" rows={3} placeholder="What does your organization do?" {...register("description")} />
      </Field>
      <Field label="Logo (optional)" htmlFor="logo" error={logoError}>
        <div className="flex items-center gap-3">
          {preview && <img src={preview} alt="Logo preview" className="h-12 w-12 rounded-md border object-cover" />}
          <input id="logo" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => pickLogo(e.target.files?.[0])}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-slate-200" />
        </div>
      </Field>
      <Button type="submit" className="w-full" loading={isSubmitting} disabled={!!logoError}>{isSubmitting ? "Creating account…" : "Create account"}</Button>
    </form>
  );
}
