export const LINK_TYPES = ["Google Review", "WhatsApp", "UPI", "Instagram", "Custom"] as const;
export type LinkType = (typeof LINK_TYPES)[number];

export const URL_PATTERN = /^(https?:\/\/|upi:\/\/)\S+$/i;

export function normalizeCardId(raw: string): string {
  return raw.trim().toUpperCase();
}

/** "deval.gupta@gmail.com" -> "de*******a@gmail.com" */
export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "****";
  if (local.length <= 2) return `${local[0] ?? ""}*@${domain}`;
  return `${local.slice(0, 2)}${"*".repeat(Math.max(local.length - 3, 1))}${local.slice(-1)}@${domain}`;
}

export const URL_HINTS: Record<LinkType, string> = {
  "Google Review": "https://g.page/r/your-business/review",
  WhatsApp: "https://wa.me/919876543210",
  UPI: "upi://pay?pa=yourname@upi&pn=Your%20Name",
  Instagram: "https://instagram.com/yourhandle",
  Custom: "https://your-website.com",
};
