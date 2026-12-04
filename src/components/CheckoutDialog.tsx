import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createOrder } from "@/lib/orders.functions";
import { PAYMENT_DETAILS, upiPayLink } from "@/lib/payment";
import { orderSchema } from "@/lib/order-rules";
import { MAX_QUANTITY, type Product } from "@/lib/products";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const initial = { customerName: "", customerEmail: "", phone: "", shippingAddress: "", city: "", state: "", pincode: "", utrNumber: "" };
export function CheckoutDialog({ product }: { product: Product }) {
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState(initial);
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [placed, setPlaced] = useState<{ orderId: string; amount: number } | null>(null);
  const [qr, setQr] = useState("");
  const placeOrder = useServerFn(createOrder);
  const total = product.price * quantity;
  // Static payee QR: customers enter the displayed amount in their UPI app.
  useEffect(() => { QRCode.toDataURL(`upi://pay?${new URLSearchParams({ pa: PAYMENT_DETAILS.upiId, pn: PAYMENT_DETAILS.payeeName, cu: "INR" })}`, { width: 400, margin: 2 }).then(setQr).catch(() => setQr("")); }, []);
  function close(next: boolean) {
    setOpen(next);
    if (!next && placed) { setPlaced(null); setDetails(initial); setQuantity(1); }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault(); if (submitting) return;
    const parsed = orderSchema.safeParse({ ...details, quantity, product: product.name });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Check the order details."); return; }
    setSubmitting(true);
    try {
      const result = await placeOrder({ data: parsed.data });
      if (result.ok) setPlaced({ orderId: result.orderId, amount: result.amount });
      else toast.error(result.error);
    } catch { toast.error("Couldn't submit the order. Please try again."); }
    finally { setSubmitting(false); }
  }
  const field = (key: keyof typeof initial, label: string, type = "text", autoComplete = "off") => <div className="space-y-2"><Label htmlFor={`co-${key}`}>{label}</Label><Input id={`co-${key}`} type={type} value={details[key]} onChange={(e) => setDetails((d) => ({ ...d, [key]: e.target.value }))} autoComplete={autoComplete} required aria-describedby={key === "customerEmail" ? "checkout-email-reminder" : undefined} />{key === "customerEmail" && <p id="checkout-email-reminder" className="text-xs leading-relaxed text-muted-foreground">Use the same Gmail you will use to log in — your Card ID will automatically appear in your account once payment is approved.</p>}</div>;
  return <Dialog open={open} onOpenChange={close}>
    <Button className="mt-4 rounded-full" onClick={() => setOpen(true)}>Buy Now</Button>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
      {placed ? <div className="space-y-5 py-4">
        <CheckCircle2 className="mx-auto size-12 text-primary" />
        <DialogHeader><DialogTitle>Order submitted!</DialogTitle><DialogDescription>Order submitted! Once we verify your payment, your Card ID will be assigned and ready to activate.</DialogDescription></DialogHeader>
        <p className="text-center text-sm">Order ID: <span className="font-mono font-semibold">#{placed.orderId.slice(0, 8).toUpperCase()}</span> · {inr(placed.amount)} · Pending approval</p>
        <Button className="w-full" onClick={() => close(false)}>Done</Button>
      </div> : <>
        <DialogHeader><DialogTitle>{product.name}</DialogTitle><DialogDescription>{inr(product.price)} each · Free shipping across India</DialogDescription></DialogHeader>
        <form onSubmit={submit} className="grid gap-6 md:grid-cols-[minmax(0,1fr)_260px]">
          <div className="space-y-4">
            {field("customerName", "Name", "text", "name")}
            <div className="grid gap-4 sm:grid-cols-2">{field("phone", "Phone", "tel", "tel")}{field("customerEmail", "Email", "email", "email")}</div>
            <div className="space-y-2"><Label htmlFor="co-address">Full Address</Label><Textarea id="co-address" value={details.shippingAddress} onChange={(e) => setDetails((d) => ({ ...d, shippingAddress: e.target.value }))} autoComplete="street-address" required /></div>
            <div className="grid grid-cols-2 gap-4">{field("city", "City", "text", "address-level2")}{field("state", "State", "text", "address-level1")}</div>
            <div className="grid grid-cols-2 gap-4">{field("pincode", "Pincode", "text", "postal-code")}<div className="space-y-2"><Label htmlFor="co-qty">Quantity</Label><Input id="co-qty" type="number" min={1} max={MAX_QUANTITY} step={1} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} required /></div></div>
          </div>
          <div className="space-y-4 border-t pt-4 md:border-t-0 md:border-l md:pl-6 md:pt-0">
            <div className="flex items-baseline justify-between gap-2"><span className="text-sm">Total to pay</span><strong className="font-display text-2xl">{inr(total)}</strong></div>
            <div className="mx-auto max-w-56">{qr ? <img src={qr} alt="UPI payment QR code" className="aspect-square w-full rounded-lg" /> : <div className="aspect-square animate-pulse bg-muted" />}</div>
            <div className="flex items-center justify-between gap-1"><span className="break-all font-mono text-xs">{PAYMENT_DETAILS.upiId}</span><Button type="button" variant="ghost" size="icon" aria-label="Copy UPI ID" title="Copy UPI ID" onClick={async () => { try { await navigator.clipboard.writeText(PAYMENT_DETAILS.upiId); toast.success("UPI ID copied"); } catch { toast.error("Couldn't copy UPI ID"); } }}><Copy className="size-4" /></Button></div>
            <p className="text-xs text-muted-foreground">Scan and pay {inr(total)}, then enter your payment reference.</p>
            <Button asChild variant="outline" className="w-full"><a href={upiPayLink(total)}>Open UPI app</a></Button>
            {PAYMENT_DETAILS.bank && <dl className="space-y-1 break-all text-sm"><dt>Bank account</dt><dd>{PAYMENT_DETAILS.bank.accountName}</dd><dd>{PAYMENT_DETAILS.bank.accountNumber}</dd><dd>{PAYMENT_DETAILS.bank.ifsc} · {PAYMENT_DETAILS.bank.bankName}</dd></dl>}
            {field("utrNumber", "UPI Transaction ID / UTR Number")}
            <Button type="submit" className="w-full" disabled={submitting || quantity < 1 || quantity > MAX_QUANTITY}>{submitting ? "Submitting…" : "Submit order"}</Button>
          </div>
        </form>
      </>}
    </DialogContent>
  </Dialog>;
}
