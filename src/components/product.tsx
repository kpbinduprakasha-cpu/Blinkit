"use client";
import Link from "next/link";
import type { ProductCard as Card } from "@/lib/types";
import { rupees, useCart } from "./providers";
import { ProductArtwork } from "./product-artwork";

export function AddButton({ card, size = "md" }: { card: Card; size?: "md" | "lg" }) {
  const { qtyOf, setQty } = useCart();
  const qty = qtyOf(card.variantId);
  const limit = Math.min(card.stock, card.maxPerOrder);
  const base = size === "lg" ? "h-11 min-w-28 text-base" : "h-9 min-w-20 text-sm";

  if (card.stock <= 0) return <span className={`${base} inline-flex items-center justify-center rounded-lg bg-zinc-100 px-2 text-xs font-medium text-zinc-500`}>Out of stock</span>;
  if (qty === 0)
    return (
      <button
        onClick={(e) => {
          e.preventDefault();
          setQty(card, 1);
        }}
        className={`${base} rounded-lg border border-brand bg-brand-50 px-3 font-semibold text-brand-700 transition hover:bg-brand hover:text-white`}
      >
        ADD
      </button>
    );
  return (
    <div className={`${base} inline-flex items-center justify-between rounded-lg bg-brand px-1 font-semibold text-white`} onClick={(e) => e.preventDefault()}>
      <button aria-label="Remove one" className="h-full px-2 text-lg leading-none" onClick={() => setQty(card, qty - 1)}>
        −
      </button>
      <span aria-live="polite">{qty}</span>
      <button aria-label="Add one" className="h-full px-2 text-lg leading-none disabled:opacity-40" disabled={qty >= limit} onClick={() => setQty(card, qty + 1)}>
        +
      </button>
    </div>
  );
}

export function ProductTile({ card }: { card: Card }) {
  const off = card.mrp > card.price ? Math.round(((card.mrp - card.price) / card.mrp) * 100) : 0;
  return (
    <Link href={`/p/${card.productId}`} className="group relative flex flex-col rounded-xl border border-zinc-200 bg-white p-3 transition hover:shadow-md">
      {off > 0 && <span className="absolute left-2 top-2 rounded-md bg-accent px-1.5 py-0.5 text-[10px] font-bold text-white">{off}% OFF</span>}
      <ProductArtwork
        name={card.name}
        brand={card.brand}
        emoji={card.emoji}
        imageUrl={card.imageUrl}
        imageCredit={card.imageCredit}
        className={`mb-2 aspect-square rounded-lg ${card.stock <= 0 ? "opacity-40 grayscale" : ""}`}
      />
      <p className="text-[11px] text-zinc-500">{card.brand}</p>
      <p className="line-clamp-2 min-h-10 text-sm font-medium leading-5 text-zinc-900">{card.name}</p>
      <p className="mb-2 text-xs text-zinc-500">{card.unit}</p>
      <div className="mt-auto flex items-end justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">{rupees(card.price)}</p>
          {off > 0 && <p className="text-xs text-zinc-400 line-through">{rupees(card.mrp)}</p>}
        </div>
        <AddButton card={card} />
      </div>
    </Link>
  );
}

export function ProductGrid({ products }: { products: Card[] }) {
  if (products.length === 0) return <p className="py-10 text-center text-zinc-500">No products here yet.</p>;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {products.map((p) => (
        <ProductTile key={p.variantId} card={p} />
      ))}
    </div>
  );
}

export function ProductRail({ products }: { products: Card[] }) {
  return (
    <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
      {products.map((p) => (
        <div key={p.variantId} className="w-40 shrink-0 snap-start sm:w-44">
          <ProductTile card={p} />
        </div>
      ))}
    </div>
  );
}
