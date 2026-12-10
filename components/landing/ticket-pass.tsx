"use client";
import { Download, Printer } from "lucide-react";
import { QrImage } from "@/components/qr-image";
import { Button } from "@/components/ui";

export function TicketActions({ code }: { code: string }) {
  function downloadQr() {
    const img = document.querySelector<HTMLImageElement>("img[data-qr]");
    if (!img) return;
    const a = document.createElement("a");
    a.href = img.src; a.download = `${code}-qr.png`; a.click();
  }
  return (
    <div className="no-print flex flex-wrap justify-center gap-2">
      <Button onClick={() => window.print()}><Printer className="h-4 w-4" />Print / save pass as PDF</Button>
      <Button variant="outline" onClick={downloadQr}><Download className="h-4 w-4" />Download QR</Button>
    </div>
  );
}

export function TicketQr({ code }: { code: string }) {
  return <QrImage value={code} size={190} />;
}
