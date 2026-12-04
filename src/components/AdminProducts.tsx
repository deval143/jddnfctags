import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { deleteProduct, listAllProducts, saveProduct, uploadProductImage } from "@/lib/admin.functions";
import type { Product } from "@/lib/products";

type AdminProduct = Product & { previewUrl: string | null };
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const msg = (e: unknown, f: string) => (e instanceof Error && e.message ? e.message : f);

function refresh(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ["admin-products"] });
  qc.invalidateQueries({ queryKey: ["products"] });
}

export function ProductsTab() {
  const fetchAll = useServerFn(listAllProducts);
  const q = useQuery({ queryKey: ["admin-products"], queryFn: () => fetchAll() });
  const qc = useQueryClient();
  const del = useServerFn(deleteProduct);
  const rm = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => { toast.success("Product deleted"); refresh(qc); },
    onError: (e) => toast.error(msg(e, "Couldn't delete the product")),
  });
  return <section className="mt-6 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">Products shown on your shop. Prices here are what customers pay.</p>
      <ProductDialog />
    </div>
    {q.isLoading && <p className="text-sm text-muted-foreground">Loading products…</p>}
    {q.isError && <p className="text-sm text-destructive">Couldn't load products.</p>}
    {q.data?.length === 0 && <p className="text-sm text-muted-foreground">No products yet. Add your first one.</p>}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {q.data?.map((p) => <article key={p.id} className="flex flex-col rounded-2xl border bg-card p-4">
        {p.previewUrl ? <img src={p.previewUrl} alt={p.name} className="aspect-[4/3] w-full rounded-xl bg-secondary object-cover" /> : <div className="grid aspect-[4/3] place-items-center rounded-xl bg-secondary text-5xl text-primary">{p.glyph}</div>}
        <div className="mt-3 flex items-center gap-2">
          <h3 className="min-w-0 flex-1 truncate font-semibold">{p.name}</h3>
          <Badge variant={p.isActive ? "default" : "secondary"}>{p.isActive ? "Shown" : "Hidden"}</Badge>
        </div>
        <p className="text-sm">{inr(p.price)} {p.mrp ? <span className="text-muted-foreground line-through">{inr(p.mrp)}</span> : null}</p>
        <p className="mt-1 line-clamp-2 flex-1 text-xs text-muted-foreground">{p.desc}</p>
        <div className="mt-3 flex gap-2">
          <ProductDialog product={p} />
          <Button size="sm" variant="outline" className="text-destructive" disabled={rm.isPending} onClick={() => { if (confirm(`Delete "${p.name}"? Past orders keep their details.`)) rm.mutate(p.id); }}><Trash2 className="mr-1 size-4" />Delete</Button>
        </div>
      </article>)}
    </div>
  </section>;
}

function ProductDialog({ product }: { product?: AdminProduct }) {
  const [open, setOpen] = useState(false);
  const start = () => ({ name: product?.name ?? "", price: product ? String(product.price) : "", mrp: product?.mrp ? String(product.mrp) : "", tag: product?.tag ?? "", desc: product?.desc ?? "", glyph: product?.glyph ?? "★", imageUrl: product?.imageUrl ?? "", preview: product?.previewUrl ?? "", isActive: product?.isActive ?? true, sortOrder: String(product?.sortOrder ?? 0) });
  const [f, setF] = useState(start);
  const [uploading, setUploading] = useState(false);
  const qc = useQueryClient();
  const save = useServerFn(saveProduct);
  const upload = useServerFn(uploadProductImage);
  const m = useMutation({
    mutationFn: () => save({ data: { id: product?.id ?? null, name: f.name, price: Number(f.price), mrp: f.mrp ? Number(f.mrp) : null, tag: f.tag, desc: f.desc, glyph: f.glyph, imageUrl: f.imageUrl || null, isActive: f.isActive, sortOrder: Number(f.sortOrder) || 0 } }),
    onSuccess: () => { toast.success(product ? "Product updated" : "Product added"); refresh(qc); setOpen(false); },
    onError: (e) => toast.error(msg(e, "Couldn't save the product")),
  });
  const set = (k: "name" | "price" | "mrp" | "tag" | "desc" | "glyph" | "sortOrder") => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  async function pick(file: File | undefined) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { toast.error("Use a JPG, PNG or WebP image"); return; }
    if (file.size > 3 * 1024 * 1024) { toast.error("Image must be under 3 MB"); return; }
    setUploading(true);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      const r = await upload({ data: { contentType: file.type as "image/jpeg", base64: btoa(bin) } });
      setF((s) => ({ ...s, imageUrl: r.imageUrl, preview: URL.createObjectURL(file) }));
      toast.success("Image uploaded");
    } catch (e) { toast.error(msg(e, "Couldn't upload the image")); }
    finally { setUploading(false); }
  }
  return <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setF(start()); }}>
    {product
      ? <Button size="sm" variant="outline" onClick={() => setOpen(true)}><Pencil className="mr-1 size-4" />Edit</Button>
      : <Button onClick={() => setOpen(true)}><Plus className="mr-2 size-4" />Add Product</Button>}
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
      <DialogHeader><DialogTitle>{product ? "Edit product" : "Add product"}</DialogTitle><DialogDescription>Shown on your shop with this price and photo.</DialogDescription></DialogHeader>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
        <div className="space-y-1 sm:col-span-2"><Label htmlFor="p-name">Product name</Label><Input id="p-name" value={f.name} onChange={set("name")} required /></div>
        <div className="space-y-1"><Label htmlFor="p-price">Price ₹</Label><Input id="p-price" type="number" min={1} value={f.price} onChange={set("price")} required /></div>
        <div className="space-y-1"><Label htmlFor="p-mrp">MRP ₹ (crossed out, optional)</Label><Input id="p-mrp" type="number" min={1} value={f.mrp} onChange={set("mrp")} /></div>
        <div className="space-y-1"><Label htmlFor="p-tag">Badge (e.g. Bestseller)</Label><Input id="p-tag" value={f.tag} onChange={set("tag")} /></div>
        <div className="space-y-1"><Label htmlFor="p-order">Display order</Label><Input id="p-order" type="number" min={0} value={f.sortOrder} onChange={set("sortOrder")} /></div>
        <div className="space-y-1 sm:col-span-2"><Label htmlFor="p-desc">Description</Label><Textarea id="p-desc" value={f.desc} onChange={set("desc")} /></div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="p-image">Product photo</Label>
          {f.preview && <img src={f.preview} alt="Preview" className="aspect-[4/3] w-48 rounded-xl object-cover" />}
          <Input id="p-image" type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={(e) => pick(e.target.files?.[0])} />
          <div className="flex gap-2">
            <Input aria-label="Or paste image link" placeholder="…or paste an https:// image link" value={f.imageUrl.startsWith("storage:") ? "" : f.imageUrl} onChange={(e) => setF({ ...f, imageUrl: e.target.value, preview: e.target.value })} />
            {f.imageUrl && <Button type="button" variant="outline" onClick={() => setF({ ...f, imageUrl: "", preview: "" })}>Remove</Button>}
          </div>
          {uploading && <p className="text-xs text-muted-foreground">Uploading…</p>}
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><Checkbox checked={f.isActive} onCheckedChange={(v) => setF({ ...f, isActive: v === true })} />Show on shop</label>
        <Button type="submit" className="sm:col-span-2" disabled={m.isPending || uploading}>{m.isPending ? "Saving…" : "Save product"}</Button>
      </form>
    </DialogContent>
  </Dialog>;
}
