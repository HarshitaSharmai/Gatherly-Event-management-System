"use client";
// Registration form builder: default fields, presets, custom fields, per-field rules, reorder, save.
import { useState } from "react";
import { ArrowDown, ArrowUp, Lock, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, Field, Input, Select, Switch } from "@/components/ui";
import { apiFetch, ApiError } from "@/lib/client-api";
import { CHOICE_TYPES, FIELD_PRESETS, FIELD_TYPES, FIELD_TYPE_LABELS, formFieldsSchema, type FieldType, type FormField } from "@/lib/form-schema";
import { uid } from "@/lib/landing";

const numOrUndef = (v: string) => (v === "" || Number.isNaN(Number(v)) ? undefined : Number(v));

export function FormBuilder({ eventId, initial, hasRegistrations }: { eventId: string; initial: FormField[]; hasRegistrations: boolean }) {
  const [fields, setFields] = useState(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [saving, setSaving] = useState(false);
  const [newType, setNewType] = useState<FieldType>("short_text");
  const dirty = JSON.stringify(fields) !== saved;

  const update = (id: string, p: Partial<FormField>) => setFields((f) => f.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const move = (i: number, d: -1 | 1) => setFields((f) => { const n = [...f]; const j = i + d; if (j < 0 || j >= n.length) return f; [n[i], n[j]] = [n[j], n[i]]; return n; });

  function addCustom() {
    const f: FormField = { id: uid("f"), type: newType, label: FIELD_TYPE_LABELS[newType], required: false, ...(CHOICE_TYPES.includes(newType) ? { options: ["Option 1", "Option 2"] } : {}) };
    setFields((x) => [...x, f]);
  }

  async function save() {
    // Clean up before validating: blank options removed, empty min/max dropped.
    const cleaned = fields.map((f) => ({ ...f, options: f.options?.map((o) => o.trim()).filter(Boolean) }));
    const check = formFieldsSchema.safeParse(cleaned);
    if (!check.success) return toast.error(check.error.issues[0].message);
    setSaving(true);
    try {
      await apiFetch(`/api/events/${eventId}/form`, { method: "PUT", body: cleaned });
      setFields(cleaned); setSaved(JSON.stringify(cleaned));
      toast.success("Registration form saved");
    } catch (e) { toast.error(e instanceof ApiError ? e.message : "Couldn't save the form"); }
    finally { setSaving(false); }
  }

  const textual = (t: FieldType) => t === "short_text" || t === "long_text";

  return (
    <section className="space-y-4" aria-labelledby="form-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="form-heading" className="text-lg font-semibold">Registration form</h2>
          <p className="text-sm text-slate-600">Choose what to ask. This form appears on your public event page automatically.</p>
        </div>
        <Button onClick={save} loading={saving} disabled={!dirty}><Save className="h-4 w-4" />Save form</Button>
      </div>
      {hasRegistrations && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">Some people have already registered. Removing a field hides it from new registrations; earlier answers are kept.</p>}

      <Card className="p-4">
        <p className="mb-2 text-sm font-medium">Quick add</p>
        <div className="flex flex-wrap gap-2">
          {FIELD_PRESETS.map((p) => {
            const label = p.build().label; const used = fields.some((f) => f.id === p.id);
            return <Button key={p.id} type="button" size="sm" variant="outline" disabled={used} onClick={() => setFields((f) => [...f, p.build()])}><Plus className="h-3.5 w-3.5" />{label}</Button>;
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4">
          <Field label="Custom field type" className="w-48">
            <Select value={newType} onChange={(e) => setNewType(e.target.value as FieldType)}>{FIELD_TYPES.map((t) => <option key={t} value={t}>{FIELD_TYPE_LABELS[t]}</option>)}</Select>
          </Field>
          <Button type="button" onClick={addCustom} disabled={fields.length >= 40}><Plus className="h-4 w-4" />Add custom field</Button>
        </div>
      </Card>

      <ul className="space-y-3">
        {fields.map((f, i) => (
          <li key={f.id}>
            <Card className="space-y-3 p-4">
              <div className="flex items-center gap-2">
                {f.locked && <Lock className="h-4 w-4 shrink-0 text-slate-400" aria-label="Core field" />}
                <Input value={f.label} maxLength={80} aria-label="Field label" onChange={(e) => update(f.id, { label: e.target.value })} aria-invalid={!f.label.trim()} />
                <Button type="button" variant="ghost" size="icon" aria-label={`Move ${f.label} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
                <Button type="button" variant="ghost" size="icon" aria-label={`Move ${f.label} down`} disabled={i === fields.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button>
                {!f.locked && <Button type="button" variant="ghost" size="icon" aria-label={`Delete ${f.label}`} className="hover:text-red-600" onClick={() => setFields((x) => x.filter((y) => y.id !== f.id))}><Trash2 className="h-4 w-4" /></Button>}
              </div>

              <div className="grid gap-3 sm:grid-cols-[170px_1fr_auto]">
                <Field label="Type">
                  <Select value={f.type} disabled={f.locked} onChange={(e) => {
                    const type = e.target.value as FieldType;
                    update(f.id, { type, min: undefined, max: undefined, options: CHOICE_TYPES.includes(type) ? (f.options?.length ? f.options : ["Option 1", "Option 2"]) : undefined });
                  }}>{FIELD_TYPES.map((t) => <option key={t} value={t}>{FIELD_TYPE_LABELS[t]}</option>)}</Select>
                </Field>
                <Field label="Placeholder">
                  <Input value={f.placeholder ?? ""} maxLength={100} disabled={CHOICE_TYPES.includes(f.type) || f.type === "date" || f.type === "file"} onChange={(e) => update(f.id, { placeholder: e.target.value })} />
                </Field>
                <Field label="Mandatory">
                  <div className="flex h-10 items-center gap-2">
                    <Switch label={`${f.label} is mandatory`} checked={f.required} disabled={f.locked && f.id !== "phone"} onChange={(v) => update(f.id, { required: v })} />
                    <span className="text-xs text-slate-500">{f.required ? "Required" : "Optional"}</span>
                  </div>
                </Field>
              </div>

              {(textual(f.type) || f.type === "number") && (
                <div className="grid max-w-md grid-cols-2 gap-3">
                  <Field label={f.type === "number" ? "Minimum value" : "Minimum length"}><Input type="number" value={f.min ?? ""} onChange={(e) => update(f.id, { min: numOrUndef(e.target.value) })} /></Field>
                  <Field label={f.type === "number" ? "Maximum value" : "Maximum length"}><Input type="number" value={f.max ?? ""} onChange={(e) => update(f.id, { max: numOrUndef(e.target.value) })} /></Field>
                </div>
              )}

              {CHOICE_TYPES.includes(f.type) && (
                <Field label="Options">
                  <div className="space-y-2">
                    {(f.options ?? []).map((o, j) => (
                      <div key={j} className="flex gap-2">
                        <Input value={o} maxLength={80} aria-label={`Option ${j + 1}`} onChange={(e) => update(f.id, { options: f.options!.map((x, k) => (k === j ? e.target.value : x)) })} />
                        <Button type="button" variant="ghost" size="icon" aria-label={`Remove option ${j + 1}`} disabled={(f.options?.length ?? 0) <= 1} onClick={() => update(f.id, { options: f.options!.filter((_, k) => k !== j) })}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    ))}
                    <Button type="button" variant="outline" size="sm" onClick={() => update(f.id, { options: [...(f.options ?? []), `Option ${(f.options?.length ?? 0) + 1}`] })}><Plus className="h-4 w-4" />Add option</Button>
                  </div>
                </Field>
              )}
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
