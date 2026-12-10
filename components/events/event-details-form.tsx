"use client";
// Used twice: as a 2-step wizard on /dashboard/events/new, and as a single-page editor on .../edit.
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { ImageUpload } from "@/components/image-upload";
import { EVENT_CATEGORIES, eventDetailsSchema, type EventDetailsInput } from "@/lib/validators";
import { apiFetch, ApiError, applyFieldErrors, uploadFile } from "@/lib/client-api";
import { cn, slugify } from "@/lib/utils";

const STEP_FIELDS: (keyof EventDetailsInput)[][] = [
  ["title", "slug", "description", "category", "date", "startTime", "endTime", "mode", "venue", "organizerName", "contactEmail", "contactPhone"],
  ["bannerUrl", "logoUrl", "galleryUrls", "promoVideoUrl"],
];

const EMPTY: EventDetailsInput = {
  title: "", slug: "", description: "", category: "Conference", date: "", startTime: "10:00", endTime: "17:00",
  mode: "OFFLINE", venue: "", organizerName: "", contactEmail: "", contactPhone: "",
  bannerUrl: "", logoUrl: "", galleryUrls: [], promoVideoUrl: "",
};

export function EventDetailsForm({ mode, eventId, defaults, orgDefaults }: {
  mode: "create" | "edit"; eventId?: string; defaults?: EventDetailsInput; orgDefaults?: Partial<EventDetailsInput>;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const slugTouched = useRef(mode === "edit");
  const [formError, setFormError] = useState("");
  const [galleryBusy, setGalleryBusy] = useState(false);
  const [galleryUrlInput, setGalleryUrlInput] = useState("");
  const form = useForm<EventDetailsInput>({
    resolver: zodResolver(eventDetailsSchema),
    defaultValues: defaults ?? { ...EMPTY, ...orgDefaults },
    mode: "onTouched",
  });
  const { register, handleSubmit, watch, setValue, trigger, setError, formState: { errors, isSubmitting } } = form;
  const eventMode = watch("mode");
  const gallery = watch("galleryUrls") ?? [];
  const wizard = mode === "create";
  const showStep = (n: number) => !wizard || step === n;

  async function next() {
    if (await trigger(STEP_FIELDS[0])) setStep(1);
    else toast.error("Fix the highlighted fields to continue.");
  }

  async function onSubmit(values: EventDetailsInput) {
    setFormError("");
    try {
      if (wizard) {
        const { id } = await apiFetch<{ id: string }>("/api/events", { body: values });
        toast.success("Event created as a draft");
        router.replace(`/dashboard/events/${id}`);
      } else {
        await apiFetch(`/api/events/${eventId}`, { method: "PATCH", body: values });
        toast.success("Event details saved");
        router.refresh();
      }
    } catch (e) {
      applyFieldErrors(e, setError);
      setFormError(e instanceof ApiError ? e.message : "Something went wrong.");
      if (e instanceof ApiError && e.fieldErrors && Object.keys(e.fieldErrors).some((k) => STEP_FIELDS[0].includes(k as never))) setStep(0);
    }
  }

  async function addGallery(files: FileList | null) {
    if (!files?.length) return;
    setGalleryBusy(true);
    try {
      const urls: string[] = [];
      for (const f of Array.from(files).slice(0, 8 - gallery.length)) urls.push(await uploadFile(f));
      setValue("galleryUrls", [...gallery, ...urls], { shouldDirty: true });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Upload failed"); }
    finally { setGalleryBusy(false); }
  }

  const err = (k: keyof EventDetailsInput) => (errors[k] as { message?: string } | undefined)?.message;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      {wizard && (
        <ol className="flex items-center gap-3 text-sm" aria-label="Progress">
          {["Basic details", "Media"].map((label, i) => (
            <li key={label} className="flex items-center gap-2">
              <span className={cn("flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold", i <= step ? "bg-accent text-white" : "bg-slate-200 text-slate-600")}>{i + 1}</span>
              <span className={i === step ? "font-medium" : "text-slate-500"}>{label}</span>
              {i === 0 && <span className="mx-1 h-px w-8 bg-slate-300" />}
            </li>
          ))}
        </ol>
      )}
      {formError && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}

      {showStep(0) && (
        <Card className="space-y-5 p-5 sm:p-6">
          <h2 className="font-semibold">Basic details</h2>
          <Field label="Event name" htmlFor="title" error={err("title")}>
            <Input id="title" aria-invalid={!!errors.title} {...register("title", {
              onChange: (e) => { if (!slugTouched.current) setValue("slug", slugify(e.target.value), { shouldValidate: false }); },
            })} />
          </Field>
          <Field label="Public URL" htmlFor="slug" hint="Visitors open your event at this address." error={err("slug")}>
            <div className="flex items-center rounded-md border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-accent">
              <span className="hidden shrink-0 pl-3 text-sm text-slate-400 sm:block">/event/</span>
              <input id="slug" aria-invalid={!!errors.slug} className="h-10 w-full rounded-md bg-transparent px-2 text-sm focus:outline-none sm:pl-1"
                {...register("slug", { onChange: () => { slugTouched.current = true; } })} />
            </div>
          </Field>
          <Field label="Description" htmlFor="description" error={err("description")}>
            <Textarea id="description" rows={5} aria-invalid={!!errors.description} {...register("description")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="category" error={err("category")}>
              <Select id="category" {...register("category")}>{EVENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>
            </Field>
            <Field label="Format" htmlFor="mode" error={err("mode")}>
              <Select id="mode" {...register("mode")}><option value="OFFLINE">Offline (in person)</option><option value="ONLINE">Online</option></Select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Date" htmlFor="date" error={err("date")}><Input id="date" type="date" aria-invalid={!!errors.date} {...register("date")} /></Field>
            <Field label="Start time" htmlFor="startTime" error={err("startTime")}><Input id="startTime" type="time" {...register("startTime")} /></Field>
            <Field label="End time" htmlFor="endTime" error={err("endTime")}><Input id="endTime" type="time" aria-invalid={!!errors.endTime} {...register("endTime")} /></Field>
          </div>
          <Field label={eventMode === "ONLINE" ? "Meeting link" : "Venue / location"} htmlFor="venue" error={err("venue")}
            hint={eventMode === "ONLINE" ? "Shared with registered attendees, e.g. a Zoom or Meet link." : undefined}>
            <Input id="venue" placeholder={eventMode === "ONLINE" ? "https://meet.google.com/…" : "Hall name, street, city"} aria-invalid={!!errors.venue} {...register("venue")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Organizer name" htmlFor="organizerName" error={err("organizerName")}><Input id="organizerName" {...register("organizerName")} /></Field>
            <Field label="Contact email" htmlFor="contactEmail" error={err("contactEmail")}><Input id="contactEmail" type="email" {...register("contactEmail")} /></Field>
            <Field label="Contact phone" htmlFor="contactPhone" error={err("contactPhone")}><Input id="contactPhone" type="tel" {...register("contactPhone")} /></Field>
          </div>
        </Card>
      )}

      {showStep(1) && (
        <Card className="space-y-5 p-5 sm:p-6">
          <h2 className="font-semibold">Media</h2>
          <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
            <Field label="Event banner" hint="Wide image, ideally 1600×600." error={err("bannerUrl")}>
              <ImageUpload label="Upload banner" value={watch("bannerUrl")} onChange={(u) => setValue("bannerUrl", u, { shouldDirty: true })} aspect="aspect-[8/3]" />
            </Field>
            <Field label="Event logo" error={err("logoUrl")}>
              <ImageUpload label="Upload logo" value={watch("logoUrl")} onChange={(u) => setValue("logoUrl", u, { shouldDirty: true })} aspect="aspect-square" className="max-w-[140px]" />
            </Field>
          </div>
          <Field label="Gallery images (optional)" hint={`${gallery.length}/8 images`} error={err("galleryUrls")}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {gallery.map((u, i) => (
                <div key={u + i} className="relative aspect-video overflow-hidden rounded-md border">
                  <img src={u} alt={`Gallery image ${i + 1}`} className="h-full w-full object-cover" />
                  <button type="button" aria-label={`Remove gallery image ${i + 1}`} onClick={() => setValue("galleryUrls", gallery.filter((_, j) => j !== i), { shouldDirty: true })}
                    className="absolute right-1 top-1 rounded-full bg-white/90 px-2 text-xs shadow">Remove</button>
                </div>
              ))}
              {gallery.length < 8 && (
                <label className="flex aspect-video cursor-pointer items-center justify-center gap-1 rounded-md border border-dashed border-slate-300 text-sm text-slate-500 hover:border-accent hover:text-accent">
                  <Plus className="h-4 w-4" />{galleryBusy ? "Uploading…" : "Add images"}
                  <input type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" disabled={galleryBusy} onChange={(e) => addGallery(e.target.files)} />
                </label>
              )}
            </div>
            <div className="mt-2 flex gap-2">
              <Input value={galleryUrlInput} onChange={(e) => setGalleryUrlInput(e.target.value)} placeholder="…or paste an image URL" aria-label="Gallery image URL" />
              <Button type="button" variant="outline" onClick={() => {
                if (!/^https?:\/\//i.test(galleryUrlInput) || gallery.length >= 8) return toast.error("Enter a valid http(s) image URL");
                setValue("galleryUrls", [...gallery, galleryUrlInput], { shouldDirty: true }); setGalleryUrlInput("");
              }}>Add</Button>
            </div>
          </Field>
          <Field label="Promotional video (optional)" hint="YouTube or Vimeo link; embedded on your event page." error={err("promoVideoUrl")}>
            <Input placeholder="https://www.youtube.com/watch?v=…" {...register("promoVideoUrl")} />
          </Field>
        </Card>
      )}

      <div className="flex items-center justify-between">
        {wizard && step === 1 ? <Button type="button" variant="outline" onClick={() => setStep(0)}><ArrowLeft className="h-4 w-4" />Back</Button> : <span />}
        {wizard && step === 0 ? (
          <Button type="button" onClick={next}>Next: media<ArrowRight className="h-4 w-4" /></Button>
        ) : (
          <Button type="submit" loading={isSubmitting}>{wizard ? "Create event (saved as draft)" : "Save changes"}</Button>
        )}
      </div>
    </form>
  );
}
