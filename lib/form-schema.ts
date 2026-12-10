// Dynamic registration-form definition + the Zod schema generated from it.
// buildResponseSchema() runs in the browser (live validation) AND on the server
// (authoritative validation), so organiser rules are enforced identically in both.
import { z } from "zod";

export const FIELD_TYPES = [
  "short_text", "long_text", "email", "phone", "number", "dropdown", "radio", "checkbox", "date", "file",
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  short_text: "Short text", long_text: "Long text", email: "Email", phone: "Phone", number: "Number",
  dropdown: "Dropdown", radio: "Radio buttons", checkbox: "Checkboxes", date: "Date", file: "File upload",
};
export const CHOICE_TYPES: FieldType[] = ["dropdown", "radio", "checkbox"];
export const PHONE_RE = /^\+?[0-9\s\-()]{7,16}$/;

export const formFieldSchema = z.object({
  id: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{1,40}$/, "Invalid field id"),
  type: z.enum(FIELD_TYPES),
  label: z.string().trim().min(1, "Label is required").max(80),
  placeholder: z.string().max(100).optional(),
  required: z.boolean(),
  options: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  /** text: min length · number: min value */
  min: z.number().finite().optional(),
  /** text: max length · number: max value */
  max: z.number().finite().optional(),
  /** Core identity fields cannot be deleted. */
  locked: z.boolean().optional(),
});
export type FormField = z.infer<typeof formFieldSchema>;

export const DEFAULT_FORM_FIELDS: FormField[] = [
  { id: "full_name", type: "short_text", label: "Full name", placeholder: "Jane Doe", required: true, locked: true, min: 2, max: 100 },
  { id: "email", type: "email", label: "Email", placeholder: "you@example.com", required: true, locked: true },
  { id: "phone", type: "phone", label: "Phone", placeholder: "+91 98765 43210", required: true, locked: true },
];

export const formFieldsSchema = z
  .array(formFieldSchema)
  .min(3)
  .max(40)
  .superRefine((fields, ctx) => {
    const ids = new Set<string>();
    fields.forEach((f, i) => {
      if (ids.has(f.id)) ctx.addIssue({ code: "custom", path: [i, "id"], message: "Duplicate field id" });
      ids.add(f.id);
      if (CHOICE_TYPES.includes(f.type) && (f.options?.length ?? 0) < 1)
        ctx.addIssue({ code: "custom", path: [i, "options"], message: `"${f.label}" needs at least one option` });
      if (f.min !== undefined && f.max !== undefined && f.min > f.max)
        ctx.addIssue({ code: "custom", path: [i, "min"], message: `"${f.label}": minimum cannot exceed maximum` });
    });
    // full_name / email / phone must survive: registrations are indexed by them.
    const need: [string, FieldType][] = [["full_name", "short_text"], ["email", "email"], ["phone", "phone"]];
    for (const [id, type] of need) {
      const f = fields.find((x) => x.id === id);
      if (!f || f.type !== type) ctx.addIssue({ code: "custom", path: [], message: `The "${id}" field is required and cannot be removed.` });
      else if (id !== "phone" && !f.required) ctx.addIssue({ code: "custom", path: [], message: `The "${id}" field must stay mandatory.` });
    }
  });

export function parseFormFields(raw: unknown): FormField[] {
  const r = formFieldsSchema.safeParse(raw);
  return r.success ? r.data : DEFAULT_FORM_FIELDS;
}

/** One-click presets for common fields. Ids are fixed so a preset can only be added once. */
export const FIELD_PRESETS: { id: string; build: () => FormField }[] = [
  { id: "college", build: () => ({ id: "college", type: "short_text", label: "College / University", required: false, max: 120 }) },
  { id: "course", build: () => ({ id: "course", type: "short_text", label: "Course / Branch", required: false, max: 120 }) },
  { id: "year", build: () => ({ id: "year", type: "dropdown", label: "Year of study", required: false, options: ["1st year", "2nd year", "3rd year", "4th year", "Postgraduate", "Other"] }) },
  { id: "company", build: () => ({ id: "company", type: "short_text", label: "Company", required: false, max: 120 }) },
  { id: "designation", build: () => ({ id: "designation", type: "short_text", label: "Designation", required: false, max: 120 }) },
  { id: "age", build: () => ({ id: "age", type: "number", label: "Age", required: false, min: 5, max: 100 }) },
  { id: "gender", build: () => ({ id: "gender", type: "radio", label: "Gender", required: false, options: ["Female", "Male", "Non-binary", "Prefer not to say"] }) },
  { id: "address", build: () => ({ id: "address", type: "long_text", label: "Address", required: false, max: 500 }) },
];

const isStoredFileUrl = (v: string) => v.startsWith("/uploads/") || /^https:\/\/res\.cloudinary\.com\//.test(v);

function fieldValidator(f: FormField): z.ZodTypeAny {
  const req = `${f.label} is required`;
  const opts = f.options ?? [];
  let inner: z.ZodTypeAny;

  switch (f.type) {
    case "short_text":
    case "long_text": {
      let s = z.string({ required_error: req, invalid_type_error: `${f.label} must be text` }).trim();
      if (f.required) s = s.min(1, req);
      if (f.min) s = s.min(f.min, `${f.label} must be at least ${f.min} characters`);
      s = s.max(f.max ?? (f.type === "long_text" ? 2000 : 200), `${f.label} must be at most ${f.max ?? (f.type === "long_text" ? 2000 : 200)} characters`);
      inner = s;
      break;
    }
    case "email":
      inner = z.string({ required_error: req }).trim().toLowerCase().max(254).email("Enter a valid email address");
      break;
    case "phone":
      inner = z.string({ required_error: req }).trim().regex(PHONE_RE, "Enter a valid phone number (7–16 digits)");
      break;
    case "number": {
      let n = z.number({ required_error: req, invalid_type_error: `${f.label} must be a number` });
      if (f.min !== undefined) n = n.min(f.min, `${f.label} must be at least ${f.min}`);
      if (f.max !== undefined) n = n.max(f.max, `${f.label} must be at most ${f.max}`);
      inner = n;
      break;
    }
    case "dropdown":
    case "radio":
      inner = z.string({ required_error: req }).refine((v) => opts.includes(v), "Choose one of the listed options");
      break;
    case "checkbox":
      inner = z
        .array(z.string(), { required_error: req })
        .refine((arr) => arr.every((v) => opts.includes(v)), "Choose only the listed options");
      break;
    case "date":
      inner = z.string({ required_error: req }).regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date");
      break;
    case "file":
      inner = z.string({ required_error: req }).refine(isStoredFileUrl, "Upload a file first");
      break;
  }

  // Treat "", null and [] as "not provided" so optional fields can be left blank.
  const emptyToUndefined = (v: unknown) => {
    if (v === "" || v === null || (Array.isArray(v) && v.length === 0)) return undefined;
    if (f.type === "number" && typeof v === "string") return Number(v);
    return v;
  };
  return z.preprocess(emptyToUndefined, f.required ? inner : inner.optional());
}

/** Build the Zod object schema for a form definition, keyed by field id. */
export function buildResponseSchema(fields: FormField[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of fields) shape[f.id] = fieldValidator(f);
  return z.object(shape);
}
