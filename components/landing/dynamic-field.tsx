"use client";
// Renders ONE field of an organiser-defined form. Used by the public registration widget.
import { useState } from "react";
import { Controller, type Control } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { Field, Input, Select, Textarea } from "@/components/ui";
import { uploadFile } from "@/lib/client-api";
import type { FormField } from "@/lib/form-schema";

export function DynamicField({ field, control, error, disabled }: {
  field: FormField; control: Control<Record<string, unknown>>; error?: string; disabled?: boolean;
}) {
  const id = `f-${field.id}`;
  const label = field.required ? field.label : `${field.label} (optional)`;
  return (
    <Controller
      name={field.id} control={control}
      render={({ field: rhf }) => {
        const value = rhf.value as never;
        const common = { id, disabled, "aria-invalid": !!error, onBlur: rhf.onBlur, placeholder: field.placeholder } as const;
        let input: React.ReactNode;
        switch (field.type) {
          case "long_text":
            input = <Textarea {...common} rows={3} value={(value as string) ?? ""} onChange={(e) => rhf.onChange(e.target.value)} />; break;
          case "dropdown":
            input = (
              <Select {...common} value={(value as string) ?? ""} onChange={(e) => rhf.onChange(e.target.value)}>
                <option value="">Select…</option>{field.options?.map((o) => <option key={o}>{o}</option>)}
              </Select>
            ); break;
          case "radio":
            input = (
              <div role="radiogroup" aria-labelledby={`${id}-l`} className="flex flex-wrap gap-x-5 gap-y-2">
                {field.options?.map((o) => (
                  <label key={o} className="flex items-center gap-2 text-sm"><input type="radio" disabled={disabled} checked={value === o} onChange={() => rhf.onChange(o)} onBlur={rhf.onBlur} className="accent-teal-700" />{o}</label>
                ))}
              </div>
            ); break;
          case "checkbox": {
            const arr = (Array.isArray(value) ? value : []) as string[];
            input = (
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {field.options?.map((o) => (
                  <label key={o} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" disabled={disabled} checked={arr.includes(o)} onBlur={rhf.onBlur} className="accent-teal-700"
                      onChange={(e) => rhf.onChange(e.target.checked ? [...arr, o] : arr.filter((x) => x !== o))} />{o}
                  </label>
                ))}
              </div>
            ); break;
          }
          case "file":
            input = <FileInput id={id} disabled={disabled} value={value as string} onChange={rhf.onChange} />; break;
          default: {
            const type = { short_text: "text", email: "email", phone: "tel", number: "number", date: "date" }[field.type];
            input = <Input {...common} type={type} inputMode={field.type === "number" ? "decimal" : undefined} step={field.type === "number" ? "any" : undefined}
              value={(value as string | number) ?? ""} onChange={(e) => rhf.onChange(e.target.value)} />;
          }
        }
        return (
          <Field label={undefined} error={error}>
            <label id={`${id}-l`} htmlFor={id} className="block text-sm font-medium">{label}</label>
            {input}
          </Field>
        );
      }}
    />
  );
}

function FileInput({ id, value, onChange, disabled }: { id: string; value?: string; onChange: (v: string) => void; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <div className="space-y-1">
      <input id={id} type="file" disabled={disabled || busy} accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
        className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium"
        onChange={async (e) => {
          const f = e.target.files?.[0]; if (!f) return;
          setBusy(true); setErr("");
          try { onChange(await uploadFile(f, "/api/public/upload")); } catch (x) { setErr(x instanceof Error ? x.message : "Upload failed"); onChange(""); }
          finally { setBusy(false); }
        }} />
      {busy && <p className="flex items-center gap-1 text-xs text-slate-500"><Loader2 className="h-3 w-3 animate-spin" />Uploading…</p>}
      {value && !busy && <p className="text-xs text-emerald-700">File uploaded ✓</p>}
      {err && <p role="alert" className="text-xs text-red-600">{err}</p>}
    </div>
  );
}
