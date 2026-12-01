import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { PackageSearch, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trackOrder } from "@/lib/orders.functions";
import { PAYMENT_STATUS_LABEL } from "@/lib/payment";

export function TrackOrderDialog() {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<"phone" | "utr">("phone");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Awaited<ReturnType<typeof trackOrder>> | null>(null);
  const track = useServerFn(trackOrder);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setResult(null);
    try { setResult(await track({ data: { type, value } })); }
    catch { setError("Couldn't check your order. Check the number and try again."); }
    finally { setBusy(false); }
  }
  return <Dialog open={open} onOpenChange={setOpen}>
    <Button variant="outline" size="lg" className="rounded-full" onClick={() => setOpen(true)}><PackageSearch className="mr-2 size-4" />Track Order / Check Approval</Button>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader><DialogTitle>Track your order</DialogTitle><DialogDescription>Check your payment approval and assigned Card IDs.</DialogDescription></DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <Label>Look up using</Label>
        <Select value={type} onValueChange={(v) => { if (v === "phone" || v === "utr") { setType(v); setResult(null); } }}><SelectTrigger aria-label="Look up using"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="phone">Phone Number</SelectItem><SelectItem value="utr">UTR Number</SelectItem></SelectContent></Select>
        <div className="space-y-2"><Label htmlFor="track-value">{type === "phone" ? "Phone Number" : "UTR Number"}</Label><Input id="track-value" value={value} onChange={(e) => setValue(e.target.value)} required autoComplete="off" /></div>
        <Button type="submit" disabled={busy} className="w-full"><RefreshCw className="mr-2 size-4" />{busy ? "Checking…" : "Check Approval"}</Button>
      </form>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {result && result.orders.length === 0 && <p className="text-sm text-muted-foreground">No matching orders found. Use the phone number or UTR entered at checkout.</p>}
      {result?.orders.map((order) => <article key={order.id} className="space-y-3 border-t pt-4">
        <div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{order.product} × {order.quantity}</h3><span className="text-sm font-medium text-primary">{PAYMENT_STATUS_LABEL[order.payment_status] ?? order.payment_status}</span></div>
        <p className="text-xs text-muted-foreground">Order {order.id.slice(0, 8).toUpperCase()} · {new Date(order.created_at).toLocaleDateString()}</p>
        {order.payment_status === "pending_approval" && <p className="text-sm">Your payment is waiting for verification. Card IDs will appear after approval.</p>}
        {order.payment_status === "rejected" && <p className="text-sm text-destructive">Payment rejected. Contact us with your payment receipt before placing another order.</p>}
        {order.payment_status === "approved" && order.assigned_card_ids?.map((id) => <div key={id} className="flex items-center justify-between gap-3"><span className="font-mono font-bold">{id}</span><Button asChild size="sm"><Link to="/activate" search={{ code: id }}>Activate Now</Link></Button></div>)}
        {order.payment_status === "approved" && !!order.assigned_card_ids?.length && <p className="text-xs text-muted-foreground">Sign in using your checkout email to activate your cards.</p>}
        {order.payment_status === "approved" && !order.assigned_card_ids?.length && <p className="text-sm">Payment approved. Contact us for your Card IDs.</p>}
      </article>)}
    </DialogContent>
  </Dialog>;
}
