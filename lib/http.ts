import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";

/** Error that carries an HTTP status and optional per-field messages. */
export class HttpError extends Error {
  constructor(public status: number, message: string, public fieldErrors?: Record<string, string>) {
    super(message);
  }
}

export function zodFieldErrors(err: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export function toErrorResponse(e: unknown) {
  if (e instanceof HttpError) {
    return NextResponse.json({ error: e.message, fieldErrors: e.fieldErrors }, { status: e.status });
  }
  if (e instanceof ZodError) {
    return NextResponse.json(
      { error: "Please fix the highlighted fields.", fieldErrors: zodFieldErrors(e) },
      { status: 400 }
    );
  }
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    return NextResponse.json({ error: "That value is already in use." }, { status: 409 });
  }
  if (e instanceof SyntaxError) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  console.error("[api] unhandled error", e);
  return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
}

/** Wrap a route handler so every thrown HttpError/ZodError becomes a clean JSON response. */
export function api<C = unknown>(handler: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    try {
      return await handler(req, ctx);
    } catch (e) {
      return toErrorResponse(e);
    }
  };
}

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
