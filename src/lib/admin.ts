/** Emails allowed into /admin. Checked on the server for every admin action. */
export const ADMIN_EMAILS = ["devalgupta7840@gmail.com"];

export function isAdminEmail(email: string | null | undefined): boolean {
  return !!email && ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I to avoid misreads

/** Card IDs are 6 characters total: prefix + random characters (at least 3 random). */
export function generateCardId(prefix: string, rand: () => number = Math.random): string {
  const p = prefix.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const n = Math.max(6 - p.length, 3);
  let s = "";
  for (let i = 0; i < n; i++) s += ALPHABET[Math.floor(rand() * ALPHABET.length)] ?? "X";
  return p + s;
}

/** Published customer-facing site. Printed codes must never carry an editor-preview URL. */
export const QR_BASE_URL = "https://jddnfctags.lovable.app";

export function cardQrUrl(baseDomain: string, cardId: string): string {
  return `${baseDomain.replace(/\/+$/, "")}/c/${cardId}`;
}
