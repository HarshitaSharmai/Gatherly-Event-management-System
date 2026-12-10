import { randomInt } from "crypto";

// No 0/O/1/I so codes are easy to read out loud or type from a printed ticket.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** e.g. REG-2026-7KQ4XM */
export function generateRegistrationCode(date = new Date()) {
  let s = "";
  for (let i = 0; i < 6; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return `REG-${date.getUTCFullYear()}-${s}`;
}
