import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { URL_PATTERN } from "@/lib/cards";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "My cards — TapLink" }, { name: "description", content: "Manage your NFC cards and QR standees." }, { property: "og:title", content: "My cards — TapLink" }, { property: "og:description", content: "Manage your TapLink card destinations and active status." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Dashboard,
});

type Card = { id: string; card_id: string; is_activated: boolean; link_type: string | null; target_url: string | null };

function Dashboard() {
  const qc = useQueryClient();
  const { data: cards, isPending } = useQuery({
    queryKey: ["my-cards"],
    queryFn: async () => {
      const { data, error } = await supabase.from("cards").select("id, card_id, is_activated, link_type, target_url").order("created_at");
      if (error) throw error;
      return data as Card[];
    },
  });
  const update = useMutation({
    mutationFn: async (v: { id: string; patch: Partial<Pick<Card, "is_activated" | "target_url">> }) => {
      const { error } = await supabase.from("cards").update(v.patch).eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Saved"); qc.invalidateQueries({ queryKey: ["my-cards"] }); },
    onError: () => toast.error("Couldn't save. Try again."),
  });

  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">Dashboard</p>
          <h1 className="font-display text-4xl font-bold">My cards</h1>
        </div>
        <Button asChild className="rounded-full"><Link to="/activate">+ Activate another card</Link></Button>
      </div>
      <div className="mt-8 space-y-4">
        {isPending && <p className="text-muted-foreground">Loading your cards…</p>}
        {cards?.length === 0 && (
          <div className="rounded-3xl border border-dashed p-10 text-center text-muted-foreground">
            No cards yet. <Link to="/activate" className="font-semibold text-primary underline">Activate your first card</Link>.
          </div>
        )}
        {cards?.map((c) => <CardRow key={c.id} card={c} saving={update.isPending} onSave={(patch) => update.mutate({ id: c.id, patch })} />)}
      </div>
    </main>
  );
}

function CardRow({ card, onSave, saving }: { card: Card; saving: boolean; onSave: (p: Partial<Card>) => void }) {
  const [url, setUrl] = useState(card.target_url ?? "");
  const valid = URL_PATTERN.test(url.trim());
  return (
    <div className="rounded-3xl border bg-card p-6 shadow-sm" data-testid={`card-${card.card_id}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-lg font-bold">{card.card_id}</p>
          <p className="text-sm text-muted-foreground">{card.link_type ?? "—"}</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          {card.is_activated ? "Active" : "Paused"}
          <Switch aria-label={`Active status for ${card.card_id}`} checked={card.is_activated} onCheckedChange={(v) => onSave({ is_activated: v })} />
        </label>
      </div>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Input aria-label={`Destination link for ${card.card_id}`} value={url} onChange={(e) => setUrl(e.target.value)} />
        <Button disabled={!valid || saving || url.trim() === card.target_url} onClick={() => onSave({ target_url: url.trim() })}>Save link</Button>
      </div>
      {!valid && url && <p className="mt-1 text-xs text-destructive">Link must start with https:// or upi://</p>}
    </div>
  );
}
