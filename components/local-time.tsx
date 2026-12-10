"use client";
import { useEffect, useState } from "react";

/** Shows an ISO instant in the visitor's own timezone (rendered after mount to avoid hydration mismatch). */
export function LocalTime({ iso }: { iso: string }) {
  const [text, setText] = useState("");
  useEffect(() => setText(new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })), [iso]);
  return <time dateTime={iso} suppressHydrationWarning>{text || iso.slice(0, 10)}</time>;
}
