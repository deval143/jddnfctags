// Manual payment details shown to customers at checkout.
// SAMPLE VALUES — replace with the business's real UPI ID and bank account.
export const PAYMENT_DETAILS = {
  upiId: "taplink@okaxis",
  payeeName: "TapLink",
  bank: {
    accountName: "TapLink",
    accountNumber: "000000000000",
    ifsc: "XXXX0000000",
    bankName: "Your Bank",
  },
};

export const PAYMENT_STATUSES = ["pending", "awaiting_approval", "paid", "rejected"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: "Not paid yet",
  awaiting_approval: "Awaiting approval",
  paid: "Paid",
  rejected: "Rejected",
};

/** Statuses where the customer may (re)submit a transaction reference. */
export function canSubmitPayment(status: string): boolean {
  return status === "pending" || status === "rejected";
}

/** UTR / transaction reference: 6–30 letters or digits. */
export const PAYMENT_REF_PATTERN = /^[A-Za-z0-9]{6,30}$/;

export function upiPayLink(amount: number, orderId: string): string {
  const p = new URLSearchParams({
    pa: PAYMENT_DETAILS.upiId,
    pn: PAYMENT_DETAILS.payeeName,
    am: amount.toFixed(2),
    cu: "INR",
    tn: `Order ${orderId.slice(0, 8).toUpperCase()}`,
  });
  return `upi://pay?${p.toString()}`;
}
