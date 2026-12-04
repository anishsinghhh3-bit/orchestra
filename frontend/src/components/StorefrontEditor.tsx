"use client";

import { FormEvent, useEffect, useState } from "react";
import { StorefrontProductEdit } from "@/lib/types";

interface ProductDraft {
  id: string;
  name: string;
  price: string;
  sizes: string;
}

function makeDraft(catalog: string): ProductDraft[] {
  const products: StorefrontProductEdit[] = JSON.parse(catalog);
  return products.map(({id, name, price, sizes}) => ({
    id, name, price: (price / 100).toFixed(2), sizes: sizes.join(", "),
  }));
}

interface StorefrontEditorProps {
  catalog: string;
  busy: boolean;
  onSave: (products: StorefrontProductEdit[]) => Promise<boolean>;
}

export function StorefrontEditor({catalog, busy, onSave}: StorefrontEditorProps) {
  const [draft, setDraft] = useState(() => makeDraft(catalog));
  const [notice, setNotice] = useState("");
  useEffect(() => { setDraft(makeDraft(catalog)); }, [catalog]);

  function update(id: string, field: Exclude<keyof ProductDraft, "id">, value: string) {
    setNotice("");
    setDraft(current => current.map(product => product.id === id ? {...product, [field]: value} : product));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const products = draft.map(({id, name, price, sizes}) => ({
      id, name: name.trim(), price: Math.round(Number(price) * 100),
      sizes: sizes.split(",").map(size => size.trim()).filter(Boolean),
    }));
    if (products.some(product => !product.name || !product.sizes.length)) {
      setNotice("Each product needs a name and at least one size.");
      return;
    }
    if (await onSave(products)) setNotice("Updated the storefront preview and ZIP export.");
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border bg-white p-4 sm:p-6">
      <div>
        <h3 className="text-lg font-semibold">Storefront products</h3>
        <p className="mt-1 text-sm text-neutral-600">Set the names, prices, and sizes shoppers see. Saving creates a new version.</p>
      </div>
      {draft.map((product, index) => (
        <fieldset key={product.id} disabled={busy} className="grid gap-3 rounded-lg border p-4 sm:grid-cols-[2fr_1fr_2fr]">
          <legend className="px-1 text-xs font-medium text-neutral-600">Product {index + 1}</legend>
          <label className="min-w-0 text-sm">
            Name
            <input required aria-label={`Product ${index + 1} name`} maxLength={80} value={product.name}
              onChange={event => update(product.id, "name", event.target.value)}
              className="mt-1 block w-full rounded-md border px-3 py-2" />
          </label>
          <label className="min-w-0 text-sm">
            Price (USD)
            <input required aria-label={`Product ${index + 1} price`} type="number" min="0.01" max="100000" step="0.01" value={product.price}
              onChange={event => update(product.id, "price", event.target.value)}
              className="mt-1 block w-full rounded-md border px-3 py-2" />
          </label>
          <label className="min-w-0 text-sm">
            Sizes, separated by commas
            <input required aria-label={`Product ${index + 1} sizes`} maxLength={165} value={product.sizes}
              onChange={event => update(product.id, "sizes", event.target.value)}
              className="mt-1 block w-full rounded-md border px-3 py-2" />
          </label>
        </fieldset>
      ))}
      <button type="submit" disabled={busy} className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
        {busy ? "Saving…" : "Save products"}
      </button>
      {notice && <p role="status" className="text-sm">{notice}</p>}
    </form>
  );
}
