import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { buildCsv, buildPdf, buildPng, downloadBlob, qrDataUrl } from "@/lib/qr-export";
import { cardQrUrl } from "@/lib/admin";

const QR_BASE = "https://jddnfctags.lovable.app";
function Preview({ id }: { id: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    qrDataUrl(cardQrUrl(QR_BASE, id)).then((value) => { if (live) setSrc(value); }).catch(() => toast.error("Couldn't load QR code"));
    return () => { live = false; };
  }, [id]);
  return <div className="min-w-0 text-center">
    {src ? <img src={src} alt={`QR code for ${id}`} className="mx-auto aspect-square w-full max-w-64" /> : <div className="mx-auto aspect-square w-full max-w-64 bg-muted" />}
    <p className="mt-2 break-all font-mono text-sm font-bold">{id}</p>
  </div>;
}

export function CardQrDialog({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const download = async (kind: "pdf" | "png") => {
    setBusy(true);
    try {
      const blob = kind === "pdf" ? await buildPdf(ids, QR_BASE) : await buildPng(ids, QR_BASE);
      downloadBlob(blob, `${ids.length === 1 ? ids[0] : "assigned-cards"}.${kind}`);
    } catch { toast.error("Couldn't download QR codes"); }
    finally { setBusy(false); }
  };
  return <Dialog open={ids.length > 0} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
      <DialogHeader><DialogTitle>Card QR downloads</DialogTitle><DialogDescription>{ids.length} card{ids.length === 1 ? "" : "s"}</DialogDescription></DialogHeader>
      <div className={ids.length === 1 ? "mx-auto w-full max-w-64" : ids.length === 2 ? "grid grid-cols-2 gap-4" : "grid grid-cols-2 gap-4 sm:grid-cols-3"}>{ids.map((id) => <Preview key={id} id={id} />)}</div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={busy} onClick={() => download("pdf")}><Download className="mr-2 size-4" />PDF</Button>
        <Button variant="outline" disabled={busy} onClick={() => download("png")}><Download className="mr-2 size-4" />PNG</Button>
        <Button variant="outline" disabled={busy} onClick={() => downloadBlob(buildCsv(ids, QR_BASE), "assigned-cards.csv")}>CSV</Button>
      </div>
    </DialogContent>
  </Dialog>;
}