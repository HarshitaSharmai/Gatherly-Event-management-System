"use client";
// Split-screen studio. Left: template / theme / sections controls. Right: live preview (iframe).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, Eye, EyeOff, GripVertical, Monitor, Plus, Save, Smartphone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, Field, Input, Select } from "@/components/ui";
import { SectionEditor } from "./section-editors";
import { apiFetch, ApiError } from "@/lib/client-api";
import { SECTION_META, SECTION_TYPES, newSection, type LandingConfig, type Section, type SectionType } from "@/lib/landing";
import { cn } from "@/lib/utils";

const SWATCHES = ["#0f766e", "#2563eb", "#7c3aed", "#db2777", "#dc2626", "#ea580c", "#16a34a", "#111827"];

export function BuilderStudio({ eventId, slug, initial }: { eventId: string; slug: string; initial: LandingConfig }) {
  const [config, setConfig] = useState(initial);
  const [savedJson, setSavedJson] = useState(JSON.stringify(initial));
  const [saving, setSaving] = useState(false);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [panel, setPanel] = useState<"template" | "theme" | "sections">("sections");
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [open, setOpen] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const iframe = useRef<HTMLIFrameElement>(null);

  const dirty = useMemo(() => JSON.stringify(config) !== savedJson, [config, savedJson]);

  // Frame handshake + push every change to the preview.
  useEffect(() => {
    const onMsg = (e: MessageEvent) => { if (e.origin === window.location.origin && e.data?.type === "preview-ready") setReady(true); };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);
  useEffect(() => {
    if (ready) iframe.current?.contentWindow?.postMessage({ type: "landing-config", config }, window.location.origin);
  }, [config, ready]);

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const patch = useCallback((p: Partial<LandingConfig>) => setConfig((c) => ({ ...c, ...p })), []);
  const setSections = (fn: (s: Section[]) => Section[]) => setConfig((c) => ({ ...c, sections: fn(c.sections) }));
  const move = (i: number, dir: -1 | 1) => setSections((s) => (i + dir < 0 || i + dir >= s.length ? s : arrayMove(s, i, i + dir)));

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    setSections((s) => arrayMove(s, s.findIndex((x) => x.id === e.active.id), s.findIndex((x) => x.id === e.over!.id)));
  }

  async function save() {
    setSaving(true);
    try {
      await apiFetch(`/api/events/${eventId}/landing`, { method: "PUT", body: config });
      setSavedJson(JSON.stringify(config));
      toast.success("Landing page saved");
    } catch (e) {
      const detail = e instanceof ApiError && e.fieldErrors ? ` (${Object.values(e.fieldErrors)[0]})` : "";
      toast.error((e instanceof ApiError ? e.message : "Couldn't save") + detail);
    } finally { setSaving(false); }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-md bg-slate-200/70 p-0.5 text-sm lg:hidden" role="tablist">
          {(["edit", "preview"] as const).map((v) => <button key={v} role="tab" aria-selected={mobileView === v} onClick={() => setMobileView(v)} className={cn("rounded px-3 py-1 font-medium capitalize", mobileView === v ? "bg-white shadow-sm" : "text-slate-600")}>{v}</button>)}
        </div>
        <p className="hidden text-sm text-slate-500 lg:block">{dirty ? "You have unsaved changes." : "All changes saved."}</p>
        <div className="flex items-center gap-2">
          <a href={`/event/${slug}?preview=true`} target="_blank" rel="noreferrer" title="Opens the last saved version"
            className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium hover:bg-slate-50"><ExternalLink className="h-4 w-4" />Preview full page</a>
          <Button onClick={save} loading={saving} disabled={!dirty}><Save className="h-4 w-4" />Save changes</Button>
        </div>
      </div>

      <div className="grid gap-4 lg:h-[calc(100vh-17rem)] lg:min-h-[560px] lg:grid-cols-[400px_1fr]">
        {/* ---------- Controls ---------- */}
        <div className={cn("flex min-h-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white", mobileView === "preview" && "hidden lg:flex")}>
          <div role="tablist" className="grid shrink-0 grid-cols-3 border-b border-slate-200 text-sm">
            {(["template", "theme", "sections"] as const).map((p) => (
              <button key={p} role="tab" aria-selected={panel === p} onClick={() => setPanel(p)}
                className={cn("border-b-2 py-2.5 font-medium capitalize", panel === p ? "border-accent text-accent" : "border-transparent text-slate-600 hover:text-ink")}>{p}</button>
            ))}
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            {panel === "template" && (
              <div className="space-y-3">
                {([
                  { id: "modern", name: "Modern Hero", desc: "Bold brand gradient over your banner." },
                  { id: "classic", name: "Classic Conference", desc: "Quiet editorial layout with rules." },
                ] as const).map((t) => (
                  <button key={t.id} type="button" onClick={() => patch({ templateId: t.id })} aria-pressed={config.templateId === t.id}
                    className={cn("w-full rounded-lg border p-3 text-left", config.templateId === t.id ? "border-accent ring-2 ring-accent/30" : "border-slate-200 hover:border-slate-300")}>
                    <div className="mb-2 h-16 overflow-hidden rounded bg-slate-100">
                      {t.id === "modern" ? <div className="h-full" style={{ background: `linear-gradient(135deg, ${config.themeColor}, #0b3b37)` }}><div className="space-y-1 p-2"><div className="h-2 w-2/3 rounded bg-white/90" /><div className="h-1.5 w-1/3 rounded bg-white/60" /></div></div>
                        : <div className="space-y-1.5 bg-white p-2"><div className="h-0.5 bg-slate-800" /><div className="h-2.5 w-3/4 rounded-sm bg-slate-800" /><div className="h-6 rounded-sm bg-slate-200" /></div>}
                    </div>
                    <p className="text-sm font-semibold">{t.name}</p><p className="text-xs text-slate-500">{t.desc}</p>
                  </button>
                ))}
                <Field label="Page heading" hint="Shown large at the top of the page."><Input value={config.heroHeading} maxLength={120} onChange={(e) => patch({ heroHeading: e.target.value })} /></Field>
                <Field label="Subheading"><Input value={config.heroSubheading} maxLength={300} placeholder="One line that sells the event" onChange={(e) => patch({ heroSubheading: e.target.value })} /></Field>
              </div>
            )}

            {panel === "theme" && (
              <div className="space-y-5">
                <Field label="Brand colour">
                  <div className="flex flex-wrap items-center gap-2">
                    {SWATCHES.map((c) => <button key={c} type="button" aria-label={`Use ${c}`} onClick={() => patch({ themeColor: c })} className={cn("h-8 w-8 rounded-full border-2", config.themeColor.toLowerCase() === c ? "border-ink" : "border-white ring-1 ring-slate-300")} style={{ background: c }} />)}
                    <input type="color" aria-label="Custom colour" value={config.themeColor} onChange={(e) => patch({ themeColor: e.target.value })} className="h-8 w-10 cursor-pointer rounded border border-slate-300" />
                  </div>
                </Field>
                <Field label="Background">
                  <Select value={config.background} onChange={(e) => patch({ background: e.target.value as LandingConfig["background"] })}>
                    <option value="light">Light</option><option value="dark">Dark</option><option value="tint">Soft tint of brand colour</option>
                  </Select>
                </Field>
                <Field label="Font">
                  <Select value={config.fontFamily} onChange={(e) => patch({ fontFamily: e.target.value as LandingConfig["fontFamily"] })}>
                    <option value="sans">Sans-serif</option><option value="serif">Serif</option><option value="mono">Monospace</option>
                  </Select>
                </Field>
              </div>
            )}

            {panel === "sections" && (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">Drag the handle or use the arrows to reorder. Hidden and empty sections don&apos;t appear to visitors.</p>
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                  <SortableContext items={config.sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                    <ul className="space-y-2">
                      {config.sections.map((s, i) => (
                        <SortableRow key={s.id} section={s} index={i} total={config.sections.length} expanded={open === s.id}
                          onToggleOpen={() => setOpen(open === s.id ? null : s.id)}
                          onChange={(next) => setSections((all) => all.map((x) => (x.id === s.id ? next : x)))}
                          onMove={(d) => move(i, d)}
                          onRemove={() => setSections((all) => all.filter((x) => x.id !== s.id))} />
                      ))}
                    </ul>
                  </SortableContext>
                </DndContext>
                {config.sections.length === 0 && <p className="rounded-md border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">No sections yet. Add one below.</p>}
                <Field label="Add a section">
                  <div className="flex gap-2">
                    <Select id="add-section" defaultValue="" onChange={(e) => {
                      const t = e.target.value as SectionType; if (!t) return;
                      const s = newSection(t); setSections((all) => [...all, s]); setOpen(s.id); e.target.value = "";
                    }}>
                      <option value="">Choose a section type…</option>
                      {SECTION_TYPES.map((t) => <option key={t} value={t}>{SECTION_META[t].label}</option>)}
                    </Select>
                    <span className="flex h-10 w-10 items-center justify-center text-slate-400"><Plus className="h-4 w-4" /></span>
                  </div>
                </Field>
              </div>
            )}
          </div>
        </div>

        {/* ---------- Live preview ---------- */}
        <div className={cn("flex min-h-[520px] min-w-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-slate-200/60", mobileView === "edit" && "hidden lg:flex")}>
          <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-3 py-2">
            <span className="text-sm font-medium">Live preview</span>
            <div className="inline-flex rounded-md bg-slate-100 p-0.5" role="group" aria-label="Preview size">
              {([["desktop", Monitor, "Desktop"], ["mobile", Smartphone, "Mobile"]] as const).map(([d, Icon, label]) => (
                <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)}
                  className={cn("flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium", device === d ? "bg-white shadow-sm" : "text-slate-600")}><Icon className="h-3.5 w-3.5" />{label}</button>
              ))}
            </div>
          </div>
          <div className="flex min-h-0 flex-1 justify-center overflow-auto p-3">
            <iframe ref={iframe} src={`/preview-frame/${eventId}`} title="Landing page preview"
              className={cn("h-full min-h-[480px] rounded-md border border-slate-300 bg-white shadow-sm transition-[width]", device === "mobile" ? "w-[390px] max-w-full" : "w-full")} />
          </div>
        </div>
      </div>
    </div>
  );
}

function SortableRow({ section: s, index, total, expanded, onToggleOpen, onChange, onMove, onRemove }: {
  section: Section; index: number; total: number; expanded: boolean; onToggleOpen: () => void;
  onChange: (s: Section) => void; onMove: (d: -1 | 1) => void; onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: s.id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("rounded-md border bg-white", isDragging ? "z-10 border-accent shadow-lg" : "border-slate-200")}>
      <div className="flex items-center gap-1 p-1.5">
        <button type="button" aria-label={`Drag to reorder ${s.title}`} className="cursor-grab touch-none rounded p-1.5 text-slate-400 hover:bg-slate-100 active:cursor-grabbing" {...attributes} {...listeners}><GripVertical className="h-4 w-4" /></button>
        <button type="button" onClick={onToggleOpen} aria-expanded={expanded} className="flex min-w-0 flex-1 items-center gap-1 rounded px-1 py-1 text-left hover:bg-slate-50">
          <span className={cn("truncate text-sm font-medium", !s.visible && "text-slate-400 line-through")}>{s.title || SECTION_META[s.type].label}</span>
          <ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-400 transition-transform", expanded && "rotate-180")} />
        </button>
        <Button type="button" variant="ghost" size="icon" aria-label={`Move ${s.title} up`} disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp className="h-4 w-4" /></Button>
        <Button type="button" variant="ghost" size="icon" aria-label={`Move ${s.title} down`} disabled={index === total - 1} onClick={() => onMove(1)}><ArrowDown className="h-4 w-4" /></Button>
        <Button type="button" variant="ghost" size="icon" aria-label={s.visible ? `Hide ${s.title}` : `Show ${s.title}`} aria-pressed={s.visible} onClick={() => onChange({ ...s, visible: !s.visible })}>
          {s.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
        </Button>
        <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${s.title}`} className="hover:text-red-600" onClick={onRemove}><Trash2 className="h-4 w-4" /></Button>
      </div>
      {expanded && <div className="border-t border-slate-100 p-3"><SectionEditor section={s} onChange={onChange} /></div>}
    </li>
  );
}
