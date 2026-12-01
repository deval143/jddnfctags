import { useState } from "react";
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
import { createOrder } from "@/lib/orders.functions";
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
        setOpen(false);
        setName("");
        setEmail("");
        setPhone("");
        setAddress("");
        setQuantity(1);
        toast.success(`Order placed — ${inr(result.amount)}. We'll email you when it ships.`);
      } else {
        toast.error(result.error);
      }
    } catch {
      toast.error("Please check the details and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button className="mt-4 rounded-full" onClick={() => setOpen(true)}>
        Buy Now
      </Button>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{product.name}</DialogTitle>
          <DialogDescription>
            {inr(product.price)} each · free shipping across India. Payment is collected after we confirm your order.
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
              {submitting ? "Placing order…" : `Place order · ${inr(total)}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
