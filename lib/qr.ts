import QRCode from "qrcode";
/** PNG data URL encoding the registration code (client + server safe). */
export const qrDataUrl = (value: string, width = 240) => QRCode.toDataURL(value, { width, margin: 1, errorCorrectionLevel: "M" });
export const qrBuffer = (value: string, width = 240) => QRCode.toBuffer(value, { width, margin: 1, errorCorrectionLevel: "M" });
