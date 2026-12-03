import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ShippingInfo } from "@/components/ShippingInfo";
import { editMyPayment } from "@/lib/orders.functions";
import { myOrdersOptions } from "@/lib/cards.queries";
import { canEditPayment } from "@/lib/order-rules";
import { PAYMENT_STATUS_LABEL } from "@/lib/payment";

type Order = ReturnType<typeof useMyOrders>[number];
const useMyOrders = () => useSuspenseQuery(myOrdersOptions()).data;

export function MyOrders() {
  const orders = useMyOrders();
  return <section className="mt-10">
    <h2 className="mb-4 font-display text-2xl font-bold">My Orders <span className="text-muted-foreground">({orders.length})</span></h2>
    <div className="space-y-4">{orders.length ? orders.map((o) => <OrderRow key={o.id} order={o} />) : <p className="border-y py-6 text-sm text-muted-foreground">No orders found for this email.</p>}</div>
  </section>;
}

function OrderRow({ order }: { order: Order }) {
  const [editing, setEditing] = useState(false);
  const [utr, setUtr] = useState(order.utr_number ?? "");
  const qc = useQueryClient();
  const save = useServerFn(editMyPayment);
  const m = useMutation({
    mutationFn: () => save({ data: { orderId: order.id, utrNumber: utr } }),
    onSuccess: () => { toast.success("Payment details updated — we'll verify again"); setEditing(false); qc.invalidateQueries({ queryKey: ["my-orders"] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't update payment details"),
  });
  return <article className="space-y-3 rounded-lg border bg-card p-4">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><h3 className="min-w-0 truncate font-semibold">{order.product} × {order.quantity}</h3><Badge variant={order.payment_status === "approved" ? "default" : order.payment_status === "rejected" ? "destructive" : "secondary"}>{PAYMENT_STATUS_LABEL[order.payment_status] ?? order.payment_status}</Badge></div>
    <p className="text-xs text-muted-foreground">Order {order.id.slice(0, 8).toUpperCase()} · {new Date(order.created_at).toLocaleDateString()}{order.amount !== null ? ` · ₹${order.amount}` : ""}</p>
    <p className="text-sm">UTR: <span className="font-mono">{order.utr_number ?? "—"}</span></p>
    {canEditPayment(order.payment_status) && (editing
      ? <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
          <div className="min-w-0 flex-1 space-y-1"><Label htmlFor={`utr-${order.id}`}>UPI Transaction ID / UTR</Label><Input id={`utr-${order.id}`} value={utr} onChange={(e) => setUtr(e.target.value)} required /></div>
          <Button type="submit" disabled={m.isPending}>{m.isPending ? "Saving…" : "Save"}</Button>
          <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
        </form>
      : <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Edit Payment Details</Button>)}
    {order.payment_status === "approved" && !!order.assigned_card_ids?.length && <div className="flex flex-wrap gap-2">{order.assigned_card_ids.map((id) => <Button key={id} asChild size="sm" variant="secondary"><Link to="/activate" search={{ code: id }}><span className="font-mono">{id}</span></Link></Button>)}</div>}
    {order.payment_status === "approved" && <ShippingInfo order={order} />}
  </article>;
}
