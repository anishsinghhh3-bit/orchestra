"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Minus, Plus, ShoppingBag } from "lucide-react";
import { decodeDemo, DemoProduct, SAMPLE_DEMO, StorefrontDemo } from "@/lib/storefront-demo";

const dollars = new Intl.NumberFormat("en-US", {style: "currency", currency: "USD"});
const money = (cents: number) => dollars.format(cents / 100);

type BagLine = { productId: string; size: string; quantity: number };

function ProductCard({product, add}: {product: DemoProduct; add: (id: string, size: string) => void}) {
  const [size, setSize] = useState(product.sizes[0]);
  return (
    <article className="min-w-0">
      <img className="aspect-[4/5] w-full rounded-2xl bg-stone-200 object-cover" src={product.image}
        alt={product.name} referrerPolicy="no-referrer" loading="lazy" />
      <div className="mt-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words text-xl font-semibold">{product.name}</h2>
          <p className="text-sm text-stone-600">{product.colour}</p>
        </div>
        <p className="font-medium tabular-nums">{money(product.price)}</p>
      </div>
      <div className="mt-3 flex gap-2">
        <select aria-label={`Size for ${product.name}`} value={size} onChange={event => setSize(event.target.value)}
          className="min-h-11 rounded-lg border border-stone-300 bg-white px-3 text-sm">
          {product.sizes.map(value => <option key={value}>{value}</option>)}
        </select>
        <button type="button" onClick={() => add(product.id, size)} aria-label={`Add ${product.name} to bag`}
          className="min-h-11 flex-1 rounded-lg bg-stone-900 px-3 text-sm font-semibold text-white hover:bg-stone-700">
          Add to bag
        </button>
      </div>
    </article>
  );
}

function Shop({demo}: {demo: StorefrontDemo}) {
  const [bag, setBag] = useState<BagLine[]>([]);
  const [notice, setNotice] = useState("");
  const [checkout, setCheckout] = useState(false);
  const [receipt, setReceipt] = useState<string | null>(null);
  const products = new Map(demo.products.map(product => [product.id, product]));
  const total = bag.reduce((sum, line) => sum + (products.get(line.productId)?.price ?? 0) * line.quantity, 0);
  const count = bag.reduce((sum, line) => sum + line.quantity, 0);

  function change(productId: string, size: string, delta: number) {
    const product = products.get(productId);
    if (!product?.sizes.includes(size)) return;
    setReceipt(null);
    if (count === 1 && delta < 0) setCheckout(false);
    setBag(current => {
      const entry = current.find(line => line.productId === productId && line.size === size);
      if (!entry) return delta > 0 ? [...current, {productId, size, quantity: 1}] : current;
      const quantity = Math.max(0, Math.min(20, entry.quantity + delta));
      return current.map(line => line === entry ? {...line, quantity} : line).filter(line => line.quantity > 0);
    });
    if (delta > 0) setNotice(`${product.name} · ${size} added to your bag`);
  }

  function placeOrder() {
    if (!bag.length) return;
    setReceipt("DEMO-" + crypto.randomUUID().slice(0, 8).toUpperCase());
    setBag([]);
    setNotice("");
    setCheckout(false);
  }

  return (
    <div className="min-h-screen" style={{backgroundColor: demo.theme.background, color: demo.theme.foreground}}>
      <div className="border-b border-stone-300 bg-[#e8e5db]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-xs text-stone-700">
          <span>Orchestra storefront demo · No payment or shipment</span>
          <a href="/" className="inline-flex items-center gap-1 font-semibold text-stone-900">Build in Orchestra <ArrowRight className="size-3" /></a>
        </div>
      </div>
      <header className="sticky top-0 z-10 mx-auto flex max-w-6xl items-center justify-between gap-3 border-b px-5 py-4" style={{backgroundColor: demo.theme.background, borderColor: demo.theme.border}}>
        <strong className="min-w-0 break-words text-2xl tracking-tight">{demo.title}</strong>
        <button type="button" onClick={() => document.getElementById("bag")?.scrollIntoView({block: "start"})} className="inline-flex shrink-0 items-center gap-2 rounded-md px-2 py-1 text-sm font-semibold">
          <ShoppingBag className="size-4" /> Bag ({count})
        </button>
      </header>
      <main className="mx-auto max-w-6xl px-5 pb-16">
        <h1 className="py-7 font-serif text-5xl tracking-tight sm:py-10 sm:text-7xl">The collection</h1>
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{demo.products.map(product =>
          <ProductCard key={product.id} product={product} add={(id, size) => change(id, size, 1)} />
        )}</div>
        <p role="status" className="mt-4 min-h-6 text-sm font-medium">{notice}</p>
        <section id="bag" className="mt-7 max-w-2xl scroll-mt-24 rounded-2xl border px-5 py-6 sm:px-8" style={{borderColor: demo.theme.border, backgroundColor: demo.theme.surface}}>
          <h2 className="text-2xl font-semibold">Shopping bag</h2>
          {bag.length ? (
            <div className="mt-3">
              <ul className="divide-y divide-stone-200">
                {bag.map(line => {
                  const product = products.get(line.productId)!;
                  return (
                    <li key={JSON.stringify([line.productId, line.size])} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <span className="min-w-0 break-words text-sm font-medium">{product.name} · {line.size}</span>
                      <div className="flex items-center gap-2">
                        <button type="button" aria-label={`Decrease ${product.name} · ${line.size}`}
                          className="rounded-md border p-2" onClick={() => change(product.id, line.size, -1)}><Minus className="size-4" /></button>
                        <span className="min-w-5 text-center tabular-nums">{line.quantity}</span>
                        <button type="button" aria-label={`Increase ${product.name} · ${line.size}`} disabled={line.quantity >= 20}
                          className="rounded-md border p-2 disabled:opacity-50" onClick={() => change(product.id, line.size, 1)}><Plus className="size-4" /></button>
                        <span className="min-w-[5rem] text-right text-sm tabular-nums">{money(product.price * line.quantity)}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-4 border-t border-stone-200 pt-4 font-semibold">Total {money(total)}</p>
              {checkout ? (
                <div className="mt-4 rounded-lg bg-stone-100 p-4">
                  <p className="text-sm text-stone-700">You’re trying a demo checkout. No payment or address is needed.</p>
                  <button type="button" onClick={placeOrder} className="mt-3 rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white">Place demo order</button>
                </div>
              ) : (
                <button type="button" onClick={() => setCheckout(true)} className="mt-4 rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white">Checkout</button>
              )}
            </div>
          ) : <p className="mt-3 text-sm text-stone-600">Your bag is empty.</p>}
          {receipt && <p role="status" className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">
            <CheckCircle2 className="size-4 shrink-0" /> Demo order confirmed: {receipt}
          </p>}
        </section>
      </main>
    </div>
  );
}

export default function DemoPage() {
  const [current, setCurrent] = useState<{fragment: string; demo: StorefrontDemo | null} | null>(null);
  useEffect(() => {
    function load() {
      const fragment = location.hash.slice(1);
      try { setCurrent({fragment, demo: fragment ? decodeDemo(fragment) : SAMPLE_DEMO}); }
      catch { setCurrent({fragment, demo: null}); }
    }
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);
  if (!current) return <main className="p-6 text-sm">Opening storefront…</main>;
  if (!current.demo) return (
    <main className="mx-auto max-w-lg space-y-3 p-6 pt-20">
      <h1 className="text-3xl font-semibold">This demo link is incomplete</h1>
      <p className="text-neutral-600">Ask the sender to copy the full link, or try the sample storefront.</p>
      <a href="/demo" className="inline-flex items-center gap-2 font-semibold"><ArrowLeft className="size-4" /> Open the sample</a>
    </main>
  );
  return <Shop key={current.fragment} demo={current.demo} />;
}
