import { createFileRoute, redirect } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { Copy, QrCode, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { checkAdmin, generateBatch, listAllCards, listOrders, reviewPayment } from "@/lib/admin.functions";
import { PAYMENT_STATUS_LABEL } from "@/lib/payment";
import { cardQrUrl } from "@/lib/admin";
import { ProductsTab } from "@/components/AdminProducts";
import { AssignCardsDialog, ManualOrderDialog, ShippingDialog } from "@/components/AdminOrderTools";
import { DeleteCardButton, DeleteOrderButton, DeliveredButton } from "@/components/AdminDeleteButtons";
import { buildCsv, buildPdf, buildPng, downloadBlob, qrDataUrl } from "@/lib/qr-export";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin — JDD NFC Tags" }, { name: "description", content: "Approve payments, assign Card IDs and manage JDD NFC Tags orders." }, { property: "og:title", content: "Admin — JDD NFC Tags" }, { property: "og:description", content: "Manage payments and card inventory." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: async () => {
    const r = await checkAdmin();
    if (!r.admin) throw redirect({ to: "/" });
  },
  component: Admin,
});

function Admin() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-sm font-semibold uppercase tracking-widest text-primary">Admin</p>
      <h1 className="font-display text-4xl font-bold">Control room</h1>
      <Tabs defaultValue="generate" className="mt-8">
        <TabsList className="grid h-auto w-full max-w-lg grid-cols-2 sm:grid-cols-4">
          <TabsTrigger value="generate" className="min-w-0 whitespace-normal text-xs sm:text-sm">Batch Generator</TabsTrigger>
          <TabsTrigger value="cards" className="min-w-0 whitespace-normal text-xs sm:text-sm">Manage Cards</TabsTrigger>
          <TabsTrigger value="orders" className="min-w-0 whitespace-normal text-xs sm:text-sm">Customer Orders</TabsTrigger>
          <TabsTrigger value="products" className="min-w-0 whitespace-normal text-xs sm:text-sm">Manage Products</TabsTrigger>
        </TabsList>
        <TabsContent value="generate"><Generator /></TabsContent>
        <TabsContent value="cards"><CardsTab /></TabsContent>
        <TabsContent value="orders"><OrdersTab /></TabsContent>
        <TabsContent value="products"><ProductsTab /></TabsContent>
      </Tabs>
    </main>
  );
}

function Generator() {
  const gen = useServerFn(generateBatch);
  const [prefix, setPrefix] = useState("TD");
  const [qty, setQty] = useState(50);
  const [base, setBase] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => setBase(window.location.origin), []);
  const m = useMutation({
    mutationFn: gen,
    onSuccess: (r) => { setIds(r.cardIds); toast.success(`${r.cardIds.length} cards created`); },
    onError: () => toast.error("Couldn't generate the batch."),
  });
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } finally { setBusy(false); } };
  return (
    <div className="mt-6 space-y-6">
      <div className="grid gap-4 rounded-3xl border bg-card p-6 sm:grid-cols-4 sm:items-end">
        <div><Label htmlFor="prefix">Prefix</Label><Input id="prefix" value={prefix} maxLength={4} onChange={(e) => setPrefix(e.target.value.toUpperCase())} /></div>
        <div><Label htmlFor="qty">Quantity</Label><Input id="qty" type="number" min={1} max={500} value={qty} onChange={(e) => setQty(Number(e.target.value))} /></div>
        <div><Label htmlFor="base">Base Domain</Label><Input id="base" value={base} onChange={(e) => setBase(e.target.value)} /></div>
        <Button disabled={m.isPending || qty < 1 || qty > 500} onClick={() => m.mutate({ data: { prefix, quantity: qty } })}>
          {m.isPending ? "Generating…" : "Generate Batch"}
        </Button>
      </div>
      {ids.length > 0 && (
        <>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => downloadBlob(buildCsv(ids, base), `cards-${prefix}.csv`)}>Download CSV</Button>
            <Button variant="outline" disabled={busy} onClick={() => run(async () => downloadBlob(await buildPdf(ids, base), `qr-sheet-${prefix}.pdf`))}>Download Printable QR Sheet (PDF)</Button>
            <Button variant="outline" disabled={busy} onClick={() => run(async () => downloadBlob(await buildPng(ids, base), `qr-sheet-${prefix}.png`))}>Download QR Sheet (PNG)</Button>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {ids.map((id) => <QrTile key={id} id={id} base={base} />)}
          </div>
        </>
      )}
    </div>
  );
}

function QrTile({ id, base }: { id: string; base: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => { qrDataUrl(cardQrUrl(base, id)).then(setSrc); }, [id, base]);
  return (
    <div className="rounded-2xl border bg-card p-3 text-center">
      {src ? <img src={src} alt={`QR code for ${id}`} className="mx-auto aspect-square w-full" /> : <div className="aspect-square w-full" />}
      <p className="mt-2 font-mono font-bold">{id}</p>
    </div>
  );
}

function CardsTab() {
  const fn = useServerFn(listAllCards);
  const { data, isPending, error } = useQuery({ queryKey: ["admin-cards"], queryFn: () => fn() });
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data ?? []).filter((c) => !s || [c.card_id, c.owner_email, c.link_type ?? "", c.target_url ?? ""].some((v) => v.toLowerCase().includes(s)));
  }, [data, q]);
  return (
    <div className="mt-6 space-y-4">
      <Input placeholder="Search card ID, email, link…" aria-label="Search cards" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-sm" />
      {isPending && <p className="text-muted-foreground">Loading…</p>}
      {error && <p className="text-destructive">Couldn't load cards.</p>}
      <div className="rounded-3xl border bg-card">
        <Table>
          <TableHeader><TableRow><TableHead>Card ID</TableHead><TableHead>Status</TableHead><TableHead>Owner</TableHead><TableHead>Link type</TableHead><TableHead>Target URL</TableHead><TableHead>Action</TableHead></TableRow></TableHeader>
          <TableBody>
            {rows.map((c) => (
              <TableRow key={c.card_id}>
                <TableCell className="font-mono font-bold">{c.card_id}</TableCell>
                <TableCell><Badge variant={c.is_activated ? "default" : "secondary"}>{c.is_activated ? "Activated" : c.status === "assigned" ? "Assigned" : "Available"}</Badge></TableCell>
                <TableCell>{c.owner_email || "—"}</TableCell>
                <TableCell>{c.link_type ?? "—"}</TableCell>
                <TableCell className="max-w-xs truncate">{c.target_url ?? "—"}</TableCell>
                <TableCell><DeleteCardButton cardId={c.card_id} activated={c.is_activated} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-sm text-muted-foreground">{rows.length} of {data?.length ?? 0} cards</p>
    </div>
  );
}

function OrdersTab() {
  const [qrIds, setQrIds] = useState<string[]>([]);
  // Shipping labels must use the customer-facing site, never an editor preview address.
  const base = "https://jddnfctags.lovable.app";
  const fn = useServerFn(listOrders);
  const { data, isPending, error } = useQuery({ queryKey: ["admin-orders"], queryFn: () => fn() });
  const qc = useQueryClient();
  const review = useServerFn(reviewPayment);
  const mutation = useMutation({
    mutationFn: (v: { orderId: string; decision: "approve" | "reject" }) => review({ data: v }),
    onSuccess: (_r, v) => {
      toast.success(v.decision === "approve" ? "Payment approved" : "Payment rejected");
      qc.invalidateQueries({ queryKey: ["admin-orders"] });
      qc.invalidateQueries({ queryKey: ["admin-cards"] });
    },
    onError: () => toast.error("Couldn't update the order"),
  });
  return (
    <>
    <div className="mt-6 flex justify-end"><ManualOrderDialog /></div>
    <div className="mt-4 overflow-hidden rounded-lg border bg-card">
      {isPending && <p className="p-6 text-muted-foreground">Loading…</p>}
      {error && <p className="p-6 text-destructive">Couldn't load orders.</p>}
      {data?.length === 0 && <p className="p-6 text-muted-foreground">No orders yet.</p>}
      {!!data?.length && (
        <Table>
          <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Customer</TableHead><TableHead>Phone</TableHead><TableHead>Shipping address</TableHead><TableHead>Product</TableHead><TableHead>Amount</TableHead><TableHead>Payment</TableHead><TableHead>UTR Number</TableHead><TableHead>Assigned Card IDs</TableHead><TableHead>Shipping</TableHead><TableHead>Action</TableHead></TableRow></TableHeader>
          <TableBody>
            {data.map((o) => (
              <TableRow key={o.id}>
                <TableCell>{new Date(o.created_at).toLocaleDateString()}<div className="font-mono text-xs text-muted-foreground">#{o.id.slice(0, 8).toUpperCase()}</div></TableCell>
                <TableCell>{o.customer_name}<div className="text-xs text-muted-foreground">{o.customer_email}</div></TableCell>
                <TableCell>{o.phone ?? "—"}</TableCell>
                <TableCell className="min-w-48 max-w-xs whitespace-pre-line">{[o.shipping_address, o.city, o.state, o.pincode].filter(Boolean).join(", ") || "—"}</TableCell>
                <TableCell>{o.product} × {o.quantity}</TableCell>
                <TableCell>{o.amount === null ? "—" : `₹${o.amount}`}</TableCell>
                <TableCell><Badge variant={o.payment_status === "approved" ? "default" : o.payment_status === "rejected" ? "destructive" : "secondary"}>{PAYMENT_STATUS_LABEL[o.payment_status] ?? o.payment_status}</Badge></TableCell>
                <TableCell className="font-mono text-xs">{o.utr_number ?? "—"}</TableCell>
                <TableCell className="min-w-40">{o.assigned_card_ids?.length ? <div className="space-y-2"><p className="max-w-52 break-words font-mono text-xs font-semibold">{o.assigned_card_ids.join(", ")}</p><div className="flex gap-1"><Button size="icon" variant="outline" title="Copy Card IDs" aria-label={`Copy Card IDs for ${o.customer_name}`} onClick={async () => { try { await navigator.clipboard.writeText((o.assigned_card_ids ?? []).join("\n")); toast.success("Card IDs copied"); } catch { toast.error("Couldn't copy Card IDs"); } }}><Copy className="size-4" /></Button><Button size="sm" variant="outline" onClick={() => setQrIds(o.assigned_card_ids ?? [])}><QrCode className="mr-1 size-4" />View QR</Button></div></div> : "Not assigned"}<div className="mt-2"><AssignCardsDialog orderId={o.id} name={o.customer_name} /></div></TableCell>
                <TableCell className="min-w-40 text-xs">{o.tracking_number || o.shipping_date ? <div className="mb-2 space-y-0.5">{o.courier_name && <p>{o.courier_name}</p>}{o.tracking_number && <p className="font-mono">{o.tracking_number}</p>}{o.shipping_date && <p>{new Date(o.shipping_date + "T00:00:00").toLocaleDateString()}</p>}{o.tracking_link && <a className="text-primary underline" href={o.tracking_link} target="_blank" rel="noopener noreferrer">Link</a>}</div> : <p className="mb-2 text-muted-foreground">Not shipped</p>}{o.delivered_at && <p className="mb-2 font-semibold text-primary">Delivered {new Date(o.delivered_at).toLocaleDateString()}</p>}<div className="flex flex-col gap-1"><ShippingDialog key={`${o.id}-${o.tracking_number}-${o.shipping_date}`} order={o} /><DeliveredButton orderId={o.id} deliveredAt={o.delivered_at} /></div></TableCell>
                <TableCell>
                  {o.payment_status === "pending_approval" ? (
                    <div className="flex gap-2">
                      <Button size="sm" disabled={mutation.isPending} onClick={() => mutation.mutate({ orderId: o.id, decision: "approve" })}>Approve Payment</Button>
                      <Button size="sm" variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate({ orderId: o.id, decision: "reject" })}>Reject</Button>
                    </div>
                  ) : null}
                  <div className="mt-2"><DeleteOrderButton orderId={o.id} name={o.customer_name} /></div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Dialog open={qrIds.length > 0} onOpenChange={(open) => { if (!open) setQrIds([]); }}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl"><DialogHeader><DialogTitle>Assigned cards</DialogTitle><DialogDescription>QR codes for this order, ready for shipping.</DialogDescription></DialogHeader><div className="grid grid-cols-2 gap-4">{qrIds.map((id) => <QrTile key={id} id={id} base={base} />)}</div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={async () => { try { downloadBlob(await buildPdf(qrIds, base), "assigned-cards.pdf"); } catch { toast.error("Couldn't download QR sheet"); } }}><Download className="mr-2 size-4" />PDF</Button><Button variant="outline" onClick={async () => { try { downloadBlob(await buildPng(qrIds, base), "assigned-cards.png"); } catch { toast.error("Couldn't download QR sheet"); } }}><Download className="mr-2 size-4" />PNG</Button><Button variant="outline" onClick={() => downloadBlob(buildCsv(qrIds, base), "assigned-cards.csv")}>CSV</Button></div></DialogContent></Dialog>
    </div>
    </>
  );
}
