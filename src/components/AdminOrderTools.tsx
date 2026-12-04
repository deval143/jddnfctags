import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus, Truck, Tags, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { assignCards, createManualOrder, listAvailableCards, listAllCards, updateShipping, unassignCard } from "@/lib/admin.functions";
import { assignmentTotal } from "@/lib/card-assignment";
import { MAX_QUANTITY, orderAmount } from "@/lib/products";
import { listAllProducts } from "@/lib/admin.functions";

const sel = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
const refresh = (qc: ReturnType<typeof useQueryClient>) => { qc.invalidateQueries({ queryKey: ["admin-orders"] }); qc.invalidateQueries({ queryKey: ["admin-cards"] }); qc.invalidateQueries({ queryKey: ["admin-available-cards"] }); };
const msg = (e: unknown, f: string) => (e instanceof Error && e.message && !e.message.startsWith("[") ? e.message : f);

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return <div className="space-y-1"><Label htmlFor={id}>{label}</Label>{children}</div>;
}

export function ManualOrderDialog() {
  const [open, setOpen] = useState(false);
  const fetchProducts = useServerFn(listAllProducts);
  const products = useQuery({ queryKey: ["admin-products"], queryFn: () => fetchProducts(), enabled: open }).data ?? [];
  const empty = { customerName: "", customerEmail: "", phone: "", shippingAddress: "", city: "", state: "", pincode: "", product: "", quantity: 1, utrNumber: "", paymentMethod: "manual_upi", paymentStatus: "approved", amount: "", autoAssign: true };
  const [f, setF] = useState(empty);
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: k === "quantity" ? Number(e.target.value) : e.target.value });
  const qc = useQueryClient();
  const create = useServerFn(createManualOrder);
  const m = useMutation({
    mutationFn: () => create({ data: { ...f, product: f.product || products[0]?.name || "", paymentMethod: f.paymentMethod as "manual_upi", paymentStatus: f.paymentStatus as "approved", amount: f.amount === "" ? null : Number(f.amount) } }),
    onSuccess: (r) => { toast.success(r.assignedCardIds.length ? `Order added · Cards ${r.assignedCardIds.join(", ")}` : "Order added"); refresh(qc); setF(empty); setOpen(false); },
    onError: (e) => toast.error(msg(e, "Couldn't add the order. Check the details.")),
  });
  const catalog = orderAmount(products.map((p) => ({ ...p, isActive: true })), f.product || products[0]?.name || "", f.quantity);
  return <Dialog open={open} onOpenChange={setOpen}>
    <Button onClick={() => setOpen(true)}><Plus className="mr-2 size-4" />Add Manual Order</Button>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader><DialogTitle>Add manual order</DialogTitle><DialogDescription>Enter the customer, product and payment details.</DialogDescription></DialogHeader>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
        <Field id="mo-name" label="Customer name"><Input id="mo-name" value={f.customerName} onChange={set("customerName")} required /></Field>
        <Field id="mo-email" label="Email (customer's Gmail)"><Input id="mo-email" type="email" value={f.customerEmail} onChange={set("customerEmail")} required /></Field>
        <Field id="mo-phone" label="Phone"><Input id="mo-phone" value={f.phone} onChange={set("phone")} required /></Field>
        <Field id="mo-pin" label="Pincode"><Input id="mo-pin" value={f.pincode} onChange={set("pincode")} required /></Field>
        <div className="sm:col-span-2"><Field id="mo-addr" label="Full address"><Textarea id="mo-addr" value={f.shippingAddress} onChange={set("shippingAddress")} required /></Field></div>
        <Field id="mo-city" label="City"><Input id="mo-city" value={f.city} onChange={set("city")} required /></Field>
        <Field id="mo-state" label="State"><Input id="mo-state" value={f.state} onChange={set("state")} required /></Field>
        <Field id="mo-product" label="Product"><select id="mo-product" className={sel} value={f.product || products[0]?.name || ""} onChange={set("product")}>{products.map((p) => <option key={p.id}>{p.name}</option>)}</select></Field>
        <Field id="mo-qty" label="Quantity"><Input id="mo-qty" type="number" min={1} max={MAX_QUANTITY} value={f.quantity} onChange={set("quantity")} required /></Field>
        <Field id="mo-amount" label={`Amount ₹ (blank = ₹${catalog ?? "—"})`}><Input id="mo-amount" type="number" min={0} value={f.amount} onChange={set("amount")} /></Field>
        <Field id="mo-method" label="Payment method"><select id="mo-method" className={sel} value={f.paymentMethod} onChange={set("paymentMethod")}><option value="manual_upi">UPI</option><option value="bank_transfer">Bank transfer</option><option value="cash">Cash</option><option value="other">Other</option></select></Field>
        <Field id="mo-utr" label="UTR / payment reference (optional)"><Input id="mo-utr" value={f.utrNumber} onChange={set("utrNumber")} /></Field>
        <Field id="mo-status" label="Payment status"><select id="mo-status" className={sel} value={f.paymentStatus} onChange={set("paymentStatus")}><option value="approved">Approved</option><option value="pending_approval">Pending approval</option></select></Field>
        {f.paymentStatus === "approved" && <label className="flex items-center gap-2 text-sm sm:col-span-2"><Checkbox checked={f.autoAssign} onCheckedChange={(v) => setF({ ...f, autoAssign: v === true })} />Auto-assign available Card IDs now (untick to pick them yourself)</label>}
        <Button type="submit" className="sm:col-span-2" disabled={m.isPending}>{m.isPending ? "Saving…" : "Save Order"}</Button>
      </form>
    </DialogContent>
  </Dialog>;
}

export function AssignCardsDialog({ orderId, name, quantity, assignedIds }: { orderId: string; name: string; quantity: number; assignedIds: string[] }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const qc = useQueryClient();
  const listFn = useServerFn(listAvailableCards);
  const { data: available } = useQuery({ queryKey: ["admin-available-cards"], queryFn: () => listFn(), enabled: open });
  const assign = useServerFn(assignCards);
  const ids = [...new Set(text.split(/[\s,]+/).map((s) => s.trim().toUpperCase()).filter(Boolean))];
  const remaining = Math.max(0, quantity - assignedIds.length);
  const total = assignmentTotal(assignedIds, ids);
  const overLimit = total > quantity;
  const m = useMutation({
    mutationFn: () => assign({ data: { orderId, cardIds: ids } }),
    onSuccess: () => { toast.success("Cards assigned"); refresh(qc); setText(""); setOpen(false); },
    onError: (e) => toast.error(msg(e, "Couldn't assign the cards")),
  });
  const toggle = (id: string) => setText(ids.includes(id) ? ids.filter((x) => x !== id).join(", ") : [...ids, id].join(", "));
  return <Dialog open={open} onOpenChange={setOpen}>
    <Button size="sm" variant="outline" disabled={remaining === 0} onClick={() => setOpen(true)} aria-label={`Assign cards for ${name}`}><Tags className="mr-1 size-4" />Assign Cards</Button>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader><DialogTitle>Assign cards to {name}</DialogTitle><DialogDescription>{assignedIds.length} / {quantity} assigned · {remaining} remaining</DialogDescription></DialogHeader>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!overLimit && ids.length) m.mutate(); }}>
        <Field id={`ac-${orderId}`} label="Card IDs"><Input id={`ac-${orderId}`} value={text} onChange={(e) => setText(e.target.value)} placeholder="TD84K2, TD9XQ3" required /></Field>
        <div><p className="mb-2 text-sm font-medium">Available cards ({available?.length ?? 0})</p><div className="flex max-h-48 flex-wrap gap-1 overflow-y-auto">{available?.map((id) => <Button key={id} type="button" size="sm" disabled={!ids.includes(id) && total >= quantity} variant={ids.includes(id) ? "default" : "outline"} className="font-mono" onClick={() => toggle(id)}>{id}</Button>)}</div></div>
        {overLimit && <p role="alert" className="text-sm text-destructive">This order allows {quantity} cards in total. Remove {total - quantity} Card ID{total - quantity === 1 ? "" : "s"}.</p>}
        <Button type="submit" className="w-full" disabled={m.isPending || !ids.length || overLimit}>{m.isPending ? "Assigning…" : `Assign ${ids.length} card${ids.length === 1 ? "" : "s"}`}</Button>
      </form>
    </DialogContent>
  </Dialog>;
}

export function UnassignCardsDialog({ orderId, name, ids }: { orderId: string; name: string; ids: string[] }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState("");
  const qc = useQueryClient();
  const unassign = useServerFn(unassignCard);
  const fetchCards = useServerFn(listAllCards);
  const { data: cards } = useQuery({ queryKey: ["admin-cards"], queryFn: () => fetchCards(), enabled: open });
  const eligible = ids.filter((id) => cards?.some((card) => card.card_id === id && card.can_unassign));
  const m = useMutation({
    mutationFn: () => unassign({ data: { orderId, cardId: selected } }),
    onSuccess: () => { toast.success("Card unassigned and returned to stock"); refresh(qc); qc.invalidateQueries({ queryKey: ["my-orders"] }); qc.invalidateQueries({ queryKey: ["my-cards"] }); setSelected(""); setOpen(false); },
    onError: (e) => toast.error(msg(e, "Couldn't unassign the card")),
  });
  return <Dialog open={open} onOpenChange={(value) => { if (!m.isPending) setOpen(value); }}>
    <Button size="sm" variant="outline" onClick={() => setOpen(true)} aria-label={`Unassign cards for ${name}`}><Unlink className="mr-1 size-4" />Unassign Card</Button>
    <DialogContent className="sm:max-w-md">
      <DialogHeader><DialogTitle>Unassign a card from {name}?</DialogTitle><DialogDescription>The unused card returns to available stock. Activated or account-owned cards cannot be unassigned.</DialogDescription></DialogHeader>
      <Field id={`uc-${orderId}`} label="Assigned Card ID"><select id={`uc-${orderId}`} className={sel} value={selected} onChange={(e) => setSelected(e.target.value)}><option value="">Select a card</option>{ids.map((id) => <option key={id} value={id} disabled={!eligible.includes(id)}>{id}{cards && !eligible.includes(id) ? " (account-owned or activated)" : ""}</option>)}</select></Field>
      <div className="flex justify-end gap-2"><Button variant="outline" disabled={m.isPending} onClick={() => setOpen(false)}>Cancel</Button><Button variant="destructive" disabled={m.isPending || !eligible.includes(selected)} onClick={() => m.mutate()}>{m.isPending ? "Unassigning…" : "Unassign Card"}</Button></div>
    </DialogContent>
  </Dialog>;
}

type ShipOrder = { id: string; customer_name: string; courier_name: string | null; tracking_number: string | null; shipping_date: string | null; tracking_link: string | null };
export function ShippingDialog({ order }: { order: ShipOrder }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ courierName: order.courier_name ?? "", trackingNumber: order.tracking_number ?? "", shippingDate: order.shipping_date ?? "", trackingLink: order.tracking_link ?? "" });
  const qc = useQueryClient();
  const save = useServerFn(updateShipping);
  const m = useMutation({
    mutationFn: () => save({ data: { orderId: order.id, ...f } }),
    onSuccess: () => { toast.success("Shipping details saved"); refresh(qc); setOpen(false); },
    onError: () => toast.error("Couldn't save. Tracking link must start with https://"),
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return <Dialog open={open} onOpenChange={setOpen}>
    <Button size="sm" variant="outline" onClick={() => setOpen(true)} aria-label={`Shipping for ${order.customer_name}`}><Truck className="mr-1 size-4" />Shipping</Button>
    <DialogContent className="sm:max-w-md">
      <DialogHeader><DialogTitle>Shipping details</DialogTitle><DialogDescription>Customers see these when they track their order.</DialogDescription></DialogHeader>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
        <Field id={`sc-${order.id}`} label="Courier name"><Input id={`sc-${order.id}`} value={f.courierName} onChange={set("courierName")} placeholder="Delhivery" /></Field>
        <Field id={`st-${order.id}`} label="Tracking number"><Input id={`st-${order.id}`} value={f.trackingNumber} onChange={set("trackingNumber")} /></Field>
        <Field id={`sd-${order.id}`} label="Shipping date"><Input id={`sd-${order.id}`} type="date" value={f.shippingDate} onChange={set("shippingDate")} /></Field>
        <Field id={`sl-${order.id}`} label="Tracking link"><Input id={`sl-${order.id}`} type="url" value={f.trackingLink} onChange={set("trackingLink")} placeholder="https://…" /></Field>
        <Button type="submit" className="w-full" disabled={m.isPending}>{m.isPending ? "Saving…" : "Save Shipping"}</Button>
      </form>
    </DialogContent>
  </Dialog>;
}
