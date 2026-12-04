import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ActiveCard, ReadyCard } from "@/components/AccountCards";
import { myCardsOptions, myOrdersOptions } from "@/lib/cards.queries";
import { MyOrders } from "@/components/MyOrders";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "My cards — JDD NFC Tags" }, { name: "description", content: "Activate your approved NFC cards and manage your live card links." }, { property: "og:title", content: "My cards — JDD NFC Tags" }, { property: "og:description", content: "Your assigned JDD NFC Tags cards, ready to activate and manage." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(myCardsOptions()), context.queryClient.ensureQueryData(myOrdersOptions())]),
  component: Dashboard,
});

function Dashboard() {
  const { data: cards } = useSuspenseQuery(myCardsOptions());
  const ready = cards.filter((card) => !card.is_activated);
  const active = cards.filter((card) => card.is_activated);
  return <main className="mx-auto max-w-5xl px-4 py-12">
    <div className="flex flex-wrap items-end justify-between gap-4"><h1 className="font-display text-4xl font-bold">My cards</h1><Button asChild variant="outline"><Link to="/activate">Activate another card</Link></Button></div>
    <section className="mt-10"><h2 className="mb-4 font-display text-2xl font-bold">Ready to Activate <span className="text-muted-foreground">({ready.length})</span></h2><div className="space-y-4">{ready.length ? ready.map((card) => <ReadyCard key={card.id} card={card} />) : <p className="border-y py-6 text-sm text-muted-foreground">No cards waiting for activation. Approved orders will appear here.</p>}</div></section>
    <section className="mt-10"><h2 className="mb-4 font-display text-2xl font-bold">Active Cards <span className="text-muted-foreground">({active.length})</span></h2><div className="space-y-4">{active.length ? active.map((card) => <ActiveCard key={card.id} card={card} />) : <p className="border-y py-6 text-sm text-muted-foreground">No active cards yet.</p>}</div></section>
    <MyOrders />
  </main>;
}