import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createOrder, submitPaymentReference } from "@/lib/orders.functions";
import { hasBankDetails, PAYMENT_DETAILS, PAYMENT_REF_PATTERN, upiPayLink } from "@/lib/payment";
import { MAX_QUANTITY, type Product } from "@/lib/products";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function CheckoutDialog({ product }: { product: Product }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const placeOrder = useServerFn(createOrder);
  const [placed, setPlaced] = useState<{ orderId: string; amount: number } | null>(null);

  const total = product.price * quantity;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const result = await placeOrder({
        data: {
          product: product.name,
          quantity,
          customerName: name,
          customerEmail: email,
          phone,
          shippingAddress: address,
        },
      });
      if (result.ok) {
        setPlaced({ orderId: result.orderId, amount: result.amount });
      } else {
        toast.error(result.error);
      }
    } catch {
      toast.error("Please check the details and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next && placed) {
      setPlaced(null);
      setName("");
      setEmail("");
      setPhone("");
      setAddress("");
      setQuantity(1);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Button className="mt-4 rounded-full" onClick={() => setOpen(true)}>
        Buy Now
      </Button>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        {placed ? (
          <PaymentStep orderId={placed.orderId} amount={placed.amount} onDone={() => onOpenChange(false)} />
        ) : (
        <>
        <DialogHeader>
          <DialogTitle>{product.name}</DialogTitle>
          <DialogDescription>
            {inr(product.price)} each · free shipping across India. Pay by UPI or bank transfer on the next step.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="co-name">Full name</Label>
            <Input
              id="co-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="co-email">Email</Label>
              <Input
                id="co-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="co-phone">Phone</Label>
              <Input
                id="co-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="tel"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="co-address">Shipping address</Label>
            <Textarea
              id="co-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House / flat, street, city, state, PIN code"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="co-qty">Quantity</Label>
            <Input
              id="co-qty"
              type="number"
              min={1}
              max={MAX_QUANTITY}
              step={1}
              value={quantity}
              onChange={(e) => setQuantity(Math.floor(Number(e.target.value) || 1))}
              required
            />
          </div>

          <div className="flex items-baseline justify-between rounded-2xl bg-secondary px-4 py-3">
            <span className="text-sm text-muted-foreground">
              {quantity} × {inr(product.price)}
            </span>
            <span className="font-display text-2xl font-bold">{inr(total)}</span>
          </div>

          <DialogFooter>
            <Button type="submit" className="w-full rounded-full" disabled={submitting}>
              {submitting ? "Placing order…" : `Continue to payment · ${inr(total)}`}
            </Button>
          </DialogFooter>
        </form>
        </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function PaymentStep({ orderId, amount, onDone }: { orderId: string; amount: number; onDone: () => void }) {
  const [qr, setQr] = useState<string | null>(null);
  const [reference, setReference] = useState("");
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const submitRef = useServerFn(submitPaymentReference);
  const link = upiPayLink(amount, orderId);
  const orderCode = orderId.slice(0, 8).toUpperCase();

  useEffect(() => {
    QRCode.toDataURL(link, { width: 480, margin: 1 }).then(setQr).catch(() => setQr(null));
  }, [link]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!PAYMENT_REF_PATTERN.test(reference.trim())) {
      toast.error("Enter the 6–30 character transaction ID / UTR from your payment app.");
      return;
    }
    setSaving(true);
    try {
      const r = await submitRef({ data: { orderId, reference: reference.trim() } });
      if (r.ok) setSubmitted(true);
      else toast.error(r.error);
    } catch {
      toast.error("Couldn't save your payment. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (submitted) {
    return (
      <div className="space-y-4 py-4 text-center">
        <DialogHeader>
          <DialogTitle>Payment submitted</DialogTitle>
          <DialogDescription>
            Order {orderCode} · {inr(amount)}. We'll verify your payment and confirm the order shortly.
          </DialogDescription>
        </DialogHeader>
        <Button className="w-full rounded-full" onClick={onDone}>Done</Button>
      </div>
    );
  }

  const b = PAYMENT_DETAILS.bank;
  return (
    <div className="space-y-4">
      <DialogHeader>
        <DialogTitle>Pay {inr(amount)}</DialogTitle>
        <DialogDescription>
          Order {orderCode} is saved.
          {hasBankDetails()
            ? " Scan with any UPI app, or transfer to the bank account below."
            : " Scan the QR with any UPI app to pay."}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col items-center gap-2 rounded-2xl border bg-white p-4">
        {qr ? <img src={qr} alt="UPI payment QR code" className="h-52 w-52" /> : <div className="h-52 w-52 animate-pulse rounded-lg bg-muted" />}
        <p className="font-mono text-sm text-black">{PAYMENT_DETAILS.upiId}</p>
        <a href={link} className="text-sm font-medium text-primary underline sm:hidden">Open in UPI app</a>
      </div>

      {b && (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 rounded-2xl bg-secondary px-4 py-3 text-sm">
          <dt className="text-muted-foreground">Account name</dt><dd className="font-medium">{b.accountName}</dd>
          <dt className="text-muted-foreground">Account no.</dt><dd className="font-mono">{b.accountNumber}</dd>
          <dt className="text-muted-foreground">IFSC</dt><dd className="font-mono">{b.ifsc}</dd>
          <dt className="text-muted-foreground">Bank</dt><dd>{b.bankName}</dd>
        </dl>
      )}

      <form onSubmit={submit} className="space-y-2">
        <Label htmlFor="co-ref">Transaction ID / UTR</Label>
        <Input id="co-ref" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. 412345678901" required />
        <Button type="submit" className="w-full rounded-full" disabled={saving}>
          {saving ? "Submitting…" : "I've paid — submit for approval"}
        </Button>
      </form>
    </div>
  );
}
