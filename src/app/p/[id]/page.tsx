import Link from "next/link";
import { notFound } from "next/navigation";
import { AddButton, ProductRail } from "@/components/product";
import { ProductArtwork } from "@/components/product-artwork";
import { getCategories, getLocation, getProduct, similarProducts } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const loc = await getLocation();
  const data = await getProduct(loc?.storeId ?? null, id);
  if (!data) notFound();
  const { product, variants, category } = data;
  const { top } = await getCategories();
  const parent = top.find((t) => t.id === category?.parent_id);
  const similar = loc?.storeId ? await similarProducts(loc.storeId, product.category_id, product.id) : [];
  const attrs = Object.entries((product.attributes ?? {}) as Record<string, string>);

  return (
    <div className="space-y-10">
      <div className="grid gap-8 md:grid-cols-2">
        <ProductArtwork
          name={product.name}
          brand={product.brand}
          emoji={product.emoji}
          imageUrl={product.imageUrl}
          imageCredit={product.imageCredit}
          creditLinks
          className="aspect-square rounded-2xl border border-zinc-200"
        />
        <div>
          <nav className="mb-3 text-sm text-zinc-500">
            <Link href="/">Home</Link> / {parent && <Link href={`/cn/${parent.slug}/${category?.id}`}>{category?.name}</Link>} / {product.name}
          </nav>
          <h1 className="text-2xl font-bold">{product.name}</h1>
          <p className="mt-1 text-sm text-brand-700">{product.brand}</p>

          {!loc?.storeId ? (
            <p className="mt-6 rounded-lg bg-amber-50 p-3 text-sm">Set your delivery location to see price and availability.</p>
          ) : variants.length === 0 ? (
            <p className="mt-6 rounded-lg bg-zinc-100 p-3 text-sm">Not sold at your nearest store.</p>
          ) : (
            <div className="mt-6 space-y-3">
              <p className="text-sm font-semibold">Select unit</p>
              {variants.map((v) => (
                <div key={v.variantId} className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white p-3">
                  <div>
                    <p className="font-medium">{v.unit}</p>
                    <p className="text-sm">
                      <b>₹{v.price}</b> {v.mrp > v.price && <span className="text-zinc-400 line-through">MRP ₹{v.mrp}</span>}
                      {v.mrp > v.price && <span className="ml-2 text-xs font-semibold text-accent">{Math.round(((v.mrp - v.price) / v.mrp) * 100)}% OFF</span>}
                    </p>
                    <p className="text-xs text-zinc-500">(Inclusive of all taxes)</p>
                  </div>
                  <AddButton card={v} size="lg" />
                </div>
              ))}
            </div>
          )}

          <div className="mt-8 space-y-2 text-sm">
            <h2 className="font-semibold">Product details</h2>
            <p className="text-zinc-700">{product.description}</p>
            {attrs.length > 0 && (
              <dl className="grid grid-cols-2 gap-2 pt-2">
                {attrs.map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs capitalize text-zinc-500">{k.replace(/_/g, " ")}</dt>
                    <dd>{String(v)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </div>
      {similar.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Similar products</h2>
          <ProductRail products={similar} />
        </section>
      )}
    </div>
  );
}
