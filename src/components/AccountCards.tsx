import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { activateCard } from "@/lib/cards.functions";
import { LINK_TYPES, URL_HINTS, URL_PATTERN, type LinkType } from "@/lib/cards";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type AccountCard = { id: string; card_id: string; is_activated: boolean; link_type: string | null; target_url: string | null };

export function ReadyCard({ card }: { card: AccountCard }) {
  const [linkType, setLinkType] = useState<LinkType>(LINK_TYPES.find((type) => type === card.link_type) ?? "Google Review");
  const [url, setUrl] = useState(card.target_url ?? "");
  const activate = useServerFn(activateCard);
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => activate({ data: { cardId: card.card_id, linkType, targetUrl: url.trim() } }),
    onSuccess: (result) => {
      if (!result.ok) { toast.error(result.error); return; }
      toast.success("Card activated!");
      qc.invalidateQueries({ queryKey: ["my-cards"] });
    },
    onError: () => toast.error("Couldn't activate the card. Please try again."),
  });
  return <article className="rounded-lg border bg-card p-5" data-testid={`card-${card.card_id}`}>
    <p className="font-mono text-lg font-bold">{card.card_id}</p>
    <form className="mt-4 grid gap-4 sm:grid-cols-[180px_minmax(0,1fr)_auto] sm:items-end" onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }}>
      <div className="space-y-2"><Label htmlFor={`type-${card.card_id}`}>Link Type</Label><Select value={linkType} onValueChange={(value) => { const type = LINK_TYPES.find((item) => item === value); if (type) setLinkType(type); }}><SelectTrigger id={`type-${card.card_id}`} aria-label={`Link type for ${card.card_id}`}><SelectValue /></SelectTrigger><SelectContent>{LINK_TYPES.map((type) => <SelectItem key={type} value={type}>{type === "Custom" ? "Custom URL" : type}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-2"><Label htmlFor={`destination-${card.card_id}`}>Destination link</Label><Input id={`destination-${card.card_id}`} value={url} placeholder={URL_HINTS[linkType]} onChange={(event) => setUrl(event.target.value)} required /></div>
      <Button type="submit" disabled={!URL_PATTERN.test(url.trim()) || mutation.isPending}>{mutation.isPending ? "Activating…" : "Activate Now"}</Button>
    </form>
  </article>;
}

export function ActiveCard({ card }: { card: AccountCard }) {
  const [editing, setEditing] = useState(false);
  const [url, setUrl] = useState(card.target_url ?? "");
  const qc = useQueryClient();
  const update = useMutation({
    mutationFn: async (patch: { target_url?: string; is_activated?: boolean }) => {
      const { data, error } = await supabase.from("cards").update(patch).eq("id", card.id).select("id");
      if (error || !data?.length) throw new Error("Couldn't save");
    },
    onSuccess: () => { setEditing(false); toast.success("Saved"); qc.invalidateQueries({ queryKey: ["my-cards"] }); },
    onError: () => toast.error("Couldn't save. Try again."),
  });
  return <article className="rounded-lg border bg-card p-5" data-testid={`card-${card.card_id}`}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><p className="font-mono text-lg font-bold">{card.card_id}</p><p className="text-sm text-muted-foreground">{card.link_type === "Custom" ? "Custom URL" : card.link_type}</p></div>
      <div className="flex items-center gap-4"><label className="flex items-center gap-2 text-sm">Active<Switch aria-label={`Active status for ${card.card_id}`} checked={card.is_activated} disabled={update.isPending} onCheckedChange={(value) => update.mutate({ is_activated: value })} /></label><Button variant="outline" onClick={() => setEditing((value) => !value)}>{editing ? "Cancel" : "Edit Link"}</Button></div>
    </div>
    {editing ? <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={(event) => { event.preventDefault(); update.mutate({ target_url: url.trim() }); }}><Input aria-label={`Destination link for ${card.card_id}`} value={url} onChange={(event) => setUrl(event.target.value)} required /><Button type="submit" disabled={!URL_PATTERN.test(url.trim()) || update.isPending || url.trim() === card.target_url}>Save link</Button></form> : <p className="mt-3 break-all text-sm text-muted-foreground">{card.target_url}</p>}
  </article>;
}