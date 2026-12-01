import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TapLink — Smart NFC cards & QR standees" },
      { name: "description", content: "Google Review cards, digital business cards and QR standees. One tap, more reviews and connections." },
      { property: "og:title", content: "TapLink — Smart NFC cards & QR standees" },
      { property: "og:description", content: "One tap to reviews, WhatsApp, UPI and Instagram." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const PRODUCTS = [
  { name: "Google Review Card", price: 499, mrp: 999, tag: "Bestseller", desc: "Customers tap and land straight on your review page. More 5★ reviews, zero friction.", glyph: "★" },
  { name: "Digital Business Card", price: 799, mrp: 1499, tag: "New", desc: "Share your WhatsApp, Instagram or website with a single tap on any phone.", glyph: "◎" },
  { name: "QR Standee", price: 649, mrp: 1199, tag: "For counters", desc: "Acrylic counter standee with NFC + QR. Perfect for UPI payments and reviews.", glyph: "▦" },
];

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function Index() {
  return (
    <main>
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 lg:grid-cols-2">
          <div>
            <p className="inline-block rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">Made in India · Works on every phone</p>
            <h1 className="mt-5 font-display text-5xl font-bold leading-[1.05] md:text-6xl">One tap.<br />More reviews.<br /><span className="text-primary">More business.</span></h1>
            <p className="mt-5 max-w-md text-lg text-muted-foreground">Smart NFC cards and QR standees that send customers to your Google reviews, WhatsApp, UPI or Instagram — instantly.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-full px-7"><a href="#shop">Shop now</a></Button>
              <Button asChild size="lg" variant="outline" className="rounded-full px-7"><Link to="/activate">Activate card</Link></Button>
            </div>
          </div>
          <div className="relative mx-auto aspect-[1.6] w-full max-w-md">
            <div className="absolute inset-0 rotate-[-6deg] rounded-3xl bg-gradient-hero shadow-elegant" />
            <div className="absolute inset-0 flex rotate-[4deg] flex-col justify-between rounded-3xl bg-foreground p-8 text-background shadow-elegant">
              <div className="flex justify-between"><span className="font-display text-xl font-bold">TapLink</span><span className="text-2xl">)))</span></div>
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
          {PRODUCTS.map((p) => (
            <article key={p.name} className="flex flex-col rounded-3xl border bg-card p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-elegant">
              <div className="grid aspect-[4/3] place-items-center rounded-2xl bg-secondary text-6xl text-primary">{p.glyph}</div>
              <span className="mt-5 w-fit rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">{p.tag}</span>
              <h3 className="mt-2 font-display text-xl font-bold">{p.name}</h3>
              <p className="mt-1 flex-1 text-sm text-muted-foreground">{p.desc}</p>
              <div className="mt-5 flex items-baseline gap-2">
                <span className="font-display text-3xl font-bold">{inr(p.price)}</span>
                <span className="text-sm text-muted-foreground line-through">{inr(p.mrp)}</span>
              </div>
              <Button className="mt-4 rounded-full" onClick={() => toast.success(`${p.name} — checkout coming soon!`)}>Buy Now</Button>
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
