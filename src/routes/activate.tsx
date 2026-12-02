import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { useSession } from "@/hooks/use-session";
import { signInGoogle } from "@/lib/auth";
import { myCardsOptions } from "@/lib/cards.queries";
import { ReadyCard } from "@/components/AccountCards";
import { activateCard, findLogin } from "@/lib/cards.functions";
import { LINK_TYPES, URL_HINTS, URL_PATTERN, type LinkType } from "@/lib/cards";
import { GoogleButton } from "@/components/GoogleButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/activate")({
  validateSearch: (s: Record<string, unknown>): { code?: string } =>
    typeof s["code"] === "string" ? { code: s["code"] } : {},
  head: () => ({
    meta: [
      { title: "Activate your card — TapLink" },
      { name: "description", content: "Sign in with Google and link your NFC card or QR standee in seconds." },
      { property: "og:title", content: "Activate your card — TapLink" },
      { property: "og:description", content: "Link your NFC card or QR standee in seconds." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Activate,
});

function Activate() {
  const { code } = Route.useSearch();
  const navigate = useNavigate();
  const { user, ready } = useSession();
  const qc = useQueryClient();
  const [loggingIn, setLoggingIn] = useState(false);
  const assigned = useQuery({ ...myCardsOptions(), enabled: ready && !!user });
  const [cardId, setCardId] = useState(code ?? "");
  const [linkType, setLinkType] = useState<LinkType>("Google Review");
  const [url, setUrl] = useState("");
  const activate = useServerFn(activateCard);

  const m = useMutation({
    mutationFn: () => activate({ data: { cardId, linkType, targetUrl: url } }),
    onSuccess: (r) => {
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Card activated! Tap it to try.");
      qc.invalidateQueries({ queryKey: ["my-cards"] });
      navigate({ to: "/dashboard" });
    },
    onError: () => toast.error("Something went wrong. Check your details."),
  });

  const signIn = async () => {
    setLoggingIn(true);
    try { await signInGoogle(); } catch { toast.error("Google sign-in failed. Please try again."); }
    finally { setLoggingIn(false); }
  };

  const valid = cardId.trim().length > 0 && URL_PATTERN.test(url.trim());

  return (
    <main className="mx-auto max-w-5xl px-4 py-12">
      {user && <section className="mb-10"><h2 className="mb-4 font-display text-2xl font-bold">Ready to Activate</h2><div className="space-y-4">{assigned.isPending ? <p className="text-sm text-muted-foreground">Loading your assigned cards…</p> : assigned.isError ? <p role="alert" className="text-sm text-destructive">Couldn't load your cards. <Button variant="outline" onClick={() => assigned.refetch()}>Try again</Button></p> : assigned.data?.filter((card) => !card.is_activated).length ? assigned.data.filter((card) => !card.is_activated).map((card) => <ReadyCard key={card.id} card={card} />) : <p className="text-sm text-muted-foreground">No assigned cards waiting for activation.</p>}</div></section>}
      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
      <section>
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">Activate</p>
        <h1 className="font-display text-4xl font-bold">Bring your card to life</h1>

        <Step n={1} title="Sign in with Google" done={!!user}>
          {!ready ? <p className="text-sm text-muted-foreground">Checking…</p> : user ? (
            <p className="text-sm">Signed in as <span className="font-semibold">{user.email}</span></p>
          ) : <GoogleButton onClick={signIn} disabled={loggingIn} />}
        </Step>

        <Step n={2} title="Have a gift card or different Card ID? Enter it manually" done={false}>
          <form className={`space-y-4 ${user ? "" : "pointer-events-none opacity-40"}`} onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
            <div className="space-y-1.5">
              <Label htmlFor="cardId">Card ID</Label>
              <Input id="cardId" placeholder="e.g. QB4098" value={cardId} onChange={(e) => setCardId(e.target.value.toUpperCase())} className="font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label>Link type</Label>
              <Select value={linkType} onValueChange={(v) => setLinkType(v as LinkType)}>
                <SelectTrigger aria-label="Link type"><SelectValue /></SelectTrigger>
                <SelectContent>{LINK_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="url">Destination link</Label>
              <Input id="url" placeholder={URL_HINTS[linkType]} value={url} onChange={(e) => setUrl(e.target.value)} />
            </div>
            <Button type="submit" size="lg" className="w-full rounded-full" disabled={!user || !valid || m.isPending}>
              {m.isPending ? "Activating…" : "Activate card"}
            </Button>
          </form>
        </Step>
      </section>
      <FindLogin initial={code ?? ""} />
      </div>
    </main>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <div className="mt-8 border-t pt-6">
      <div className="mb-4 flex items-center gap-3">
        <span className={`grid size-8 place-items-center rounded-full text-sm font-bold ${done ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>{done ? "✓" : n}</span>
        <h2 className="font-display text-xl font-semibold">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function FindLogin({ initial }: { initial: string }) {
  const [id, setId] = useState(initial);
  const find = useServerFn(findLogin);
  const m = useMutation({ mutationFn: () => find({ data: { cardId: id } }) });
  return (
    <aside className="h-fit rounded-3xl bg-secondary p-8">
      <h2 className="font-display text-2xl font-bold">Find my login</h2>
      <p className="mt-1 text-sm text-muted-foreground">Forgot which Google account you used? Enter your Card ID.</p>
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (id.trim()) m.mutate(); }}>
        <Input aria-label="Card ID to look up" placeholder="QB4098" value={id} onChange={(e) => setId(e.target.value.toUpperCase())} className="bg-background font-mono" />
        <Button type="submit" variant="outline" disabled={m.isPending}>Look up</Button>
      </form>
      {m.data && (
        <p className="mt-4 rounded-xl bg-background p-3 text-sm" role="status">
          {m.data.found ? <>Linked to <span className="font-mono font-semibold">{m.data.masked}</span></> : m.data.message}
        </p>
      )}
    </aside>
  );
}
