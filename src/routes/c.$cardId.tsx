import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { resolveCard } from "@/lib/cards.functions";

export const Route = createFileRoute("/c/$cardId")({
  loader: async ({ params }) => {
    const res = await resolveCard({ data: { cardId: params.cardId } });
    if (res.status === "active") throw redirect({ href: res.url });
    if (res.status === "inactive") throw redirect({ to: "/activate", search: { code: params.cardId.toUpperCase() } });
    return res;
  },
  head: () => ({ meta: [{ title: "Card not found — JDD NFC Tags" }, { name: "description", content: "Check your JDD NFC Tags NFC card or QR standee code." }, { property: "og:title", content: "Card lookup — JDD NFC Tags" }, { property: "og:description", content: "Check your JDD NFC Tags Card ID." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: InvalidCard,
  errorComponent: () => <Shell title="Something went wrong" text="We couldn't check this card right now. Please try again." />,
  notFoundComponent: InvalidCard,
});

function InvalidCard() {
  const { cardId } = Route.useParams();
  return <Shell title="Invalid Card ID" text={`We couldn't find a card with the ID “${cardId}”. Check the code printed on your card or standee.`} />;
}

function Shell({ title, text }: { title: string; text: string }) {
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="max-w-md rounded-3xl border bg-card p-10 text-center shadow-sm">
        <div className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-destructive/10 text-2xl text-destructive">!</div>
        <h1 className="font-display text-3xl font-bold">{title}</h1>
        <p className="mt-3 text-muted-foreground">{text}</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/activate" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">Activate a card</Link>
          <Link to="/" className="rounded-full border px-5 py-2.5 text-sm font-semibold">Home</Link>
        </div>
      </div>
    </main>
  );
}
