import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { CheckoutDialog } from "@/components/CheckoutDialog";
import { useSuspenseQuery } from "@tanstack/react-query";
import { productsOptions } from "@/lib/products.queries";
import { TrackOrderDialog } from "@/components/TrackOrderDialog";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JDD NFC Tags — Smart NFC cards & QR standees" },
      { name: "description", content: "Google Review cards, digital business cards and QR standees. One tap, more reviews and connections." },
      { property: "og:title", content: "JDD NFC Tags — Smart NFC cards & QR standees" },
      { property: "og:description", content: "One tap to reviews, WhatsApp, UPI and Instagram." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsOptions()),
  errorComponent: () => <p className="p-10 text-center">Couldn't load products. Please refresh.</p>,
  notFoundComponent: () => <p className="p-10 text-center">Not found.</p>,
  component: Index,
});

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function Index() {
  const { data: products } = useSuspenseQuery(productsOptions());
  return (
    <main>
      <div className="border-b bg-secondary px-4 py-3 text-center text-sm text-secondary-foreground">Already ordered? Log in with the same Gmail used at checkout to activate your assigned card.</div>
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 lg:grid-cols-2">
          <div>
            <p className="inline-block rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">Made in India · Works on every phone</p>
            <h1 className="mt-5 font-display text-5xl font-bold leading-[1.05] md:text-6xl">One tap.<br />More reviews.<br /><span className="text-primary">More business.</span></h1>
            <p className="mt-5 max-w-md text-lg text-muted-foreground">Smart NFC cards and QR standees that send customers to your Google reviews, WhatsApp, UPI or Instagram — instantly.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-full px-7"><a href="#shop">Shop now</a></Button>
              <Button asChild size="lg" variant="outline" className="rounded-full px-7"><Link to="/activate">Activate card</Link></Button>
              <TrackOrderDialog />
            </div>
          </div>
          <div className="relative mx-auto aspect-[1.6] w-full max-w-md">
            <div className="absolute inset-0 rotate-[-6deg] rounded-3xl bg-gradient-hero shadow-elegant" />
            <div className="absolute inset-0 flex rotate-[4deg] flex-col justify-between rounded-3xl bg-foreground p-8 text-background shadow-elegant">
              <div className="flex justify-between"><span className="font-display text-xl font-bold">JDD NFC Tags</span><span className="text-2xl">)))</span></div>
              <div>
                <p className="text-sm opacity-70">Tap to review us on Google</p>
                <p className="font-display text-3xl font-bold text-primary">★★★★★</p>
                <p className="mt-2 font-mono text-xs opacity-60">QB4098</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="shop" className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="font-display text-4xl font-bold">Pick your card</h2>
        <p className="mt-2 text-muted-foreground">Free shipping across India. Re-link anytime from your dashboard.</p>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {products.length === 0 && <p className="text-muted-foreground md:col-span-3">New products coming soon.</p>}
          {products.map((p) => (
            <article key={p.id} className="flex flex-col rounded-3xl border bg-card p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-elegant">
              {p.imageUrl
                ? <img src={p.imageUrl} alt={p.name} width={400} height={300} loading="lazy" className="aspect-[4/3] w-full rounded-2xl bg-secondary object-cover" />
                : <div className="grid aspect-[4/3] place-items-center rounded-2xl bg-secondary text-6xl text-primary">{p.glyph}</div>}
              {p.tag ? <span className="mt-5 w-fit rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">{p.tag}</span> : <span className="mt-5" />}
              <h3 className="mt-2 font-display text-xl font-bold">{p.name}</h3>
              <p className="mt-1 flex-1 text-sm text-muted-foreground">{p.desc}</p>
              <div className="mt-5 flex items-baseline gap-2">
                <span className="font-display text-3xl font-bold">{inr(p.price)}</span>
                {p.mrp && p.mrp > p.price ? <span className="text-sm text-muted-foreground line-through">{inr(p.mrp)}</span> : null}
              </div>
              <CheckoutDialog product={p} />
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <div className="grid gap-6 rounded-3xl bg-foreground p-10 text-background md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <h2 className="font-display text-3xl font-bold">Already have a card?</h2>
            <p className="mt-2 opacity-70">Tap it on your phone or enter the code printed on the back to set it up in under a minute.</p>
          </div>
          <Button asChild size="lg" className="rounded-full px-8"><Link to="/activate">Activate Card</Link></Button>
        </div>
      </section>
    </main>
  );
}
