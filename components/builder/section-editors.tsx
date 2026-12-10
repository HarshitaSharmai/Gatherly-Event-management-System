"use client";
// Per-section content editors used inside the builder's Sections manager.
import { Plus, Trash2 } from "lucide-react";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { ImageUpload } from "@/components/image-upload";
import { uid, type Section } from "@/lib/landing";

function ItemList<T extends { id: string }>({ items, onChange, make, addLabel, render }: {
  items: T[]; onChange: (items: T[]) => void; make: () => T; addLabel: string;
  render: (item: T, patch: (p: Partial<T>) => void) => React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={it.id} className="relative space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
          <button type="button" aria-label={`Remove item ${i + 1}`} onClick={() => onChange(items.filter((x) => x.id !== it.id))}
            className="absolute right-2 top-2 rounded p-1 text-slate-400 hover:bg-white hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
          {render(it, (p) => onChange(items.map((x) => (x.id === it.id ? { ...x, ...p } : x))))}
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...items, make()])}><Plus className="h-4 w-4" />{addLabel}</Button>
    </div>
  );
}

export function SectionEditor({ section: s, onChange }: { section: Section; onChange: (s: Section) => void }) {
  const titleField = (
    <Field label="Section title"><Input value={s.title} maxLength={80} onChange={(e) => onChange({ ...s, title: e.target.value })} /></Field>
  );

  switch (s.type) {
    case "about":
      return (
        <div className="space-y-3">
          {titleField}
          <Field label="Description" hint="Separate paragraphs with a blank line.">
            <Textarea rows={6} value={s.content.body} maxLength={5000} onChange={(e) => onChange({ ...s, content: { ...s.content, body: e.target.value } })} />
          </Field>
          <Field label="Highlights">
            <div className="space-y-2">
              {s.content.highlights.map((h, i) => (
                <div key={i} className="flex gap-2">
                  <Input value={h} maxLength={200} aria-label={`Highlight ${i + 1}`} onChange={(e) => onChange({ ...s, content: { ...s.content, highlights: s.content.highlights.map((x, j) => (j === i ? e.target.value : x)) } })} />
                  <Button type="button" variant="ghost" size="icon" aria-label={`Remove highlight ${i + 1}`} onClick={() => onChange({ ...s, content: { ...s.content, highlights: s.content.highlights.filter((_, j) => j !== i) } })}><Trash2 className="h-4 w-4" /></Button>
                </div>
              ))}
              {s.content.highlights.length < 12 && <Button type="button" variant="outline" size="sm" onClick={() => onChange({ ...s, content: { ...s.content, highlights: [...s.content.highlights, ""] } })}><Plus className="h-4 w-4" />Add highlight</Button>}
            </div>
          </Field>
        </div>
      );
    case "schedule":
      return (
        <div className="space-y-3">{titleField}
          <ItemList items={s.content.items} onChange={(items) => onChange({ ...s, content: { items } })} addLabel="Add session"
            make={() => ({ id: uid(), time: "", title: "", description: "" })}
            render={(it, p) => (
              <>
                <Input placeholder="Time, e.g. 10:30 AM" aria-label="Time" value={it.time} maxLength={40} onChange={(e) => p({ time: e.target.value })} className="pr-8" />
                <Input placeholder="Session title" aria-label="Title" value={it.title} maxLength={120} onChange={(e) => p({ title: e.target.value })} />
                <Input placeholder="Speaker or description" aria-label="Description" value={it.description} maxLength={300} onChange={(e) => p({ description: e.target.value })} />
              </>
            )} />
        </div>
      );
    case "speakers":
      return (
        <div className="space-y-3">{titleField}
          <ItemList items={s.content.items} onChange={(items) => onChange({ ...s, content: { items } })} addLabel="Add speaker"
            make={() => ({ id: uid(), name: "", role: "", bio: "", photoUrl: "" })}
            render={(it, p) => (
              <div className="flex gap-3 pr-6">
                <ImageUpload label="Photo" value={it.photoUrl} onChange={(photoUrl) => p({ photoUrl })} aspect="aspect-square" className="w-16 shrink-0" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Input placeholder="Name" aria-label="Name" value={it.name} maxLength={80} onChange={(e) => p({ name: e.target.value })} />
                  <Input placeholder="Role / company" aria-label="Role" value={it.role} maxLength={120} onChange={(e) => p({ role: e.target.value })} />
                  <Textarea rows={2} placeholder="Short bio" aria-label="Bio" value={it.bio} maxLength={400} onChange={(e) => p({ bio: e.target.value })} />
                </div>
              </div>
            )} />
        </div>
      );
    case "sponsors":
      return (
        <div className="space-y-3">{titleField}
          <ItemList items={s.content.items} onChange={(items) => onChange({ ...s, content: { items } })} addLabel="Add sponsor"
            make={() => ({ id: uid(), tier: "Gold", name: "", logoUrl: "" })}
            render={(it, p) => (
              <div className="flex gap-3 pr-6">
                <ImageUpload label="Logo" value={it.logoUrl} onChange={(logoUrl) => p({ logoUrl })} aspect="aspect-square" className="w-16 shrink-0" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Input placeholder="Tier, e.g. Gold" aria-label="Tier" value={it.tier} maxLength={60} onChange={(e) => p({ tier: e.target.value })} />
                  <Input placeholder="Sponsor name" aria-label="Name" value={it.name} maxLength={80} onChange={(e) => p({ name: e.target.value })} />
                </div>
              </div>
            )} />
        </div>
      );
    case "venue":
      return (
        <div className="space-y-3">{titleField}
          <Field label="Address or access details"><Input value={s.content.address} maxLength={300} onChange={(e) => onChange({ ...s, content: { ...s.content, address: e.target.value } })} /></Field>
          <Field label="Directions / notes"><Textarea rows={3} value={s.content.notes} maxLength={1000} onChange={(e) => onChange({ ...s, content: { ...s.content, notes: e.target.value } })} /></Field>
          <Field label="Map embed URL (optional)" hint="In Google Maps: Share → Embed a map → copy the src URL of the iframe.">
            <Input value={s.content.mapEmbedUrl} placeholder="https://www.google.com/maps/embed?pb=…" maxLength={1000} onChange={(e) => onChange({ ...s, content: { ...s.content, mapEmbedUrl: e.target.value } })}
              aria-invalid={!!s.content.mapEmbedUrl && !/^https:\/\/(www\.google\.com\/maps\/embed|www\.openstreetmap\.org\/export\/embed)/.test(s.content.mapEmbedUrl)} />
          </Field>
        </div>
      );
    case "faqs":
      return (
        <div className="space-y-3">{titleField}
          <ItemList items={s.content.items} onChange={(items) => onChange({ ...s, content: { items } })} addLabel="Add question"
            make={() => ({ id: uid(), question: "", answer: "" })}
            render={(it, p) => (
              <div className="space-y-2 pr-6">
                <Input placeholder="Question" aria-label="Question" value={it.question} maxLength={200} onChange={(e) => p({ question: e.target.value })} />
                <Textarea rows={2} placeholder="Answer" aria-label="Answer" value={it.answer} maxLength={1000} onChange={(e) => p({ answer: e.target.value })} />
              </div>
            )} />
        </div>
      );
    case "contact":
      return (
        <div className="space-y-3">{titleField}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Organizer email"><Input type="email" value={s.content.email} maxLength={200} onChange={(e) => onChange({ ...s, content: { ...s.content, email: e.target.value } })} /></Field>
            <Field label="Phone"><Input type="tel" value={s.content.phone} maxLength={40} onChange={(e) => onChange({ ...s, content: { ...s.content, phone: e.target.value } })} /></Field>
          </div>
          <Field label="Social links">
            <ItemList items={s.content.socials} onChange={(socials) => onChange({ ...s, content: { ...s.content, socials } })} addLabel="Add link"
              make={() => ({ id: uid(), label: "", url: "" })}
              render={(it, p) => (
                <div className="space-y-2 pr-6">
                  <Input placeholder="Label, e.g. Instagram" aria-label="Label" value={it.label} maxLength={40} onChange={(e) => p({ label: e.target.value })} />
                  <Input placeholder="https://…" aria-label="URL" value={it.url} maxLength={600} onChange={(e) => p({ url: e.target.value })} />
                </div>
              )} />
          </Field>
        </div>
      );
  }
}
