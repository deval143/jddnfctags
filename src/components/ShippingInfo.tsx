import { Truck } from "lucide-react";

type Shipping = { courier_name: string | null; tracking_number: string | null; shipping_date: string | null; tracking_link: string | null; delivered_at?: string | null };

export function ShippingInfo({ order }: { order: Shipping }) {
  if (order.delivered_at) return <p className="flex items-center gap-2 rounded-md bg-muted/50 p-3 text-sm font-medium"><Truck className="size-4 shrink-0" />Delivered on {new Date(order.delivered_at).toLocaleDateString()}</p>;
  if (!order.tracking_number && !order.shipping_date && !order.tracking_link && !order.courier_name) {
    return <p className="text-sm text-muted-foreground">Not shipped yet.</p>;
  }
  return <div className="space-y-1 rounded-md bg-muted/50 p-3 text-sm">
    <p className="flex items-center gap-2 font-medium"><Truck className="size-4 shrink-0" />Shipped{order.courier_name ? ` via ${order.courier_name}` : ""}</p>
    {order.shipping_date && <p>Shipping date: {new Date(order.shipping_date + "T00:00:00").toLocaleDateString()}</p>}
    {order.tracking_number && <p className="break-all">Tracking no: <span className="font-mono font-semibold">{order.tracking_number}</span></p>}
    {order.tracking_link && /^https:\/\//i.test(order.tracking_link) && <a href={order.tracking_link} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline">Track package</a>}
  </div>;
}
