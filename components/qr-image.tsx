"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";

/** Renders a QR code (PNG data URL) for the given text, entirely in the browser. */
export function QrImage({ value, size = 180, className }: { value: string; size?: number; className?: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(value, { width: size * 2, margin: 1, errorCorrectionLevel: "M" }).then((u) => live && setSrc(u));
    return () => { live = false; };
  }, [value, size]);
  if (!src) return <div style={{ width: size, height: size }} className="animate-pulse rounded bg-slate-200" aria-hidden />;
  return <img src={src} width={size} height={size} alt={`QR code for ${value}`} className={className} data-qr />;
}
