"use client";
// Tiny fetch wrapper for client components: JSON in/out, typed errors with per-field messages.
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

export class ApiError extends Error {
  constructor(public status: number, message: string, public fieldErrors?: Record<string, string>) {
    super(message);
  }
}

export async function apiFetch<T = unknown>(url: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method ?? (opts.body || opts.form ? "POST" : "GET"),
      headers: opts.body ? { "Content-Type": "application/json" } : undefined,
      body: opts.form ?? (opts.body ? JSON.stringify(opts.body) : undefined),
    });
  } catch {
    throw new ApiError(0, "Network error. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || "Request failed.", data.fieldErrors);
  return data as T;
}

/** Push server-side field errors into React Hook Form so they show under the right input. */
export function applyFieldErrors<T extends FieldValues>(err: unknown, setError: UseFormSetError<T>) {
  if (err instanceof ApiError && err.fieldErrors) {
    for (const [k, message] of Object.entries(err.fieldErrors)) setError(k as Path<T>, { type: "server", message });
  }
}

export async function uploadFile(file: File, url = "/api/upload"): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const { url: out } = await apiFetch<{ url: string }>(url, { form });
  return out;
}
