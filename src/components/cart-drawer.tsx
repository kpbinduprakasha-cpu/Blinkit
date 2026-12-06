"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { PricedCart, ProductCard } from "@/lib/types";
import { rupees, useApp, useCart } from "./providers";
import { Sheet } from "./sheet";

interface Substitute {
  card: ProductCard;
  reason: string;
}

export function CartDrawer() {
  const { panel, openPanel, location, demoMode } = useApp();
  const cart = useCart();
  const router = useRouter();
  const [priced, setPriced] = useState<PricedCart | null>(null);
  const [loading, setLoading] = useState(false);
  const [tip, setTip] = useState(0);
  const [donate, setDonate] = useState(false);
  const [subs, setSubs] = useState<Record<number, Substitute[]>>({});
  const open = panel === "cart";
  const lines = cart.items.map(({ variantId, qty }) => ({ variantId, qty }));
  const linesKey = JSON.stringify(lines);

  const price = useCallback(async () => {
    if (!location?.storeId || cart.items.length === 0) return setPriced(null);
    setLoading(true);
    const res = await fetch("/api/cart/price", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lines, tip, donate }) });
    setLoading(false);
    if (res.ok) setPriced(await res.json());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linesKey, tip, donate, location?.storeId]);

  useEffect(() => {
    if (open) price();
  }, [open, price]);

  // If the server capped a quantity (stock or per-order limit), adopt it so the cart matches the bill.
  useEffect(() => {
    if (!priced) return;
    for (const o of priced.outcomes) {
      if (o.status !== "capped") continue;
      const item = cart.items.find((i) => i.variantId === o.variantId);
      if (item && item.qty !== o.grantedQty) cart.setQty(item, o.grantedQty);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priced]);

  useEffect(() => {
    if (!priced) return;
    for (const id of priced.dropped) {
      if (subs[id]) continue;
      fetch("/api/ai/substitutes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ variantId: id }) })
        .then((r) => (r.ok ? r.json() : { substitutes: [] }))
        .then((d) => setSubs((s) => ({ ...s, [id]: d.substitutes })));
    }
  }, [priced, subs]);

  const bill = priced?.bill;
  const dropped = cart.items.filter((i) => priced?.dropped.includes(i.variantId));

  return (
    <Sheet
      open={open}
      onClose={() => openPanel(null)}
      title="My Cart"
      footer={
        bill && bill.lines.length > 0 && !demoMode ? (
          <button
            onClick={() => {
              openPanel(null);
              router.push("/checkout");
            }}
            className="flex w-full items-center justify-between rounded-lg bg-brand px-4 py-3 font-semibold text-white"
          >
            <span className="flex flex-col items-start leading-tight">
              <span>{rupees(bill.grandTotal)}</span>
              <span className="text-xs font-normal opacity-90">TOTAL</span>
            </span>
            <span>Proceed ›</span>
          </button>
        ) : null
      }
    >
      {!location?.storeId ? (
        <Empty text="Set your delivery location to see prices." action={{ label: "Set location", onClick: () => openPanel("location") }} />
      ) : cart.items.length === 0 ? (
        <Empty text="Your cart is empty." action={{ label: "Start shopping", onClick: () => openPanel(null) }} />
      ) : (
        <div className="space-y-3 p-3">
          {demoMode && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Cart pricing works in local demo mode. Configure Supabase to continue to checkout.</p>}
          <section className="rounded-xl bg-white p-4">
            <p className="font-bold">⏱ Delivery in {location.etaMinutes ?? "—"} minutes</p>
            <p className="mb-3 text-sm text-zinc-500">Shipment of {cart.count} item{cart.count > 1 ? "s" : ""}</p>
            <ul className="divide-y divide-zinc-100">
              {(bill?.lines ?? []).map((l) => (
                <li key={l.variantId} className="flex items-center gap-3 py-2">
                  <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-zinc-50 text-2xl">{l.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{l.name}</p>
                    <p className="text-xs text-zinc-500">{l.unit}</p>
                    <p className="text-sm font-semibold">
                      {rupees(l.unitPrice)} {l.mrp > l.unitPrice && <span className="text-xs font-normal text-zinc-400 line-through">{rupees(l.mrp)}</span>}
                    </p>
                  </div>
                  <Stepper
                    qty={cart.qtyOf(l.variantId)}
                    onChange={(q) => cart.setQty({ variantId: l.variantId, name: l.name, price: l.unitPrice, emoji: l.emoji, unit: l.unit }, q)}
                  />
                </li>
              ))}
            </ul>
            {priced?.outcomes.some((o) => o.status === "capped") && (
              <p className="mt-2 text-xs text-amber-700">Some quantities were reduced to what this store has in stock.</p>
            )}
          </section>

          {dropped.length > 0 && (
            <section className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="mb-2 font-semibold text-amber-900">Not available at this store</p>
              {dropped.map((d) => (
                <div key={d.variantId} className="mb-3">
                  <div className="flex items-center justify-between text-sm">
                    <span>
                      {d.emoji} {d.name} <span className="text-zinc-500">{d.unit}</span>
                    </span>
                    <button className="text-xs font-semibold text-red-700" onClick={() => cart.setQty(d, 0)}>
                      Remove
                    </button>
                  </div>
                  {(subs[d.variantId] ?? []).length > 0 && (
                    <div className="mt-2 space-y-1">
                      <p className="text-xs text-zinc-600">Try instead:</p>
                      {subs[d.variantId].map((s) => (
                        <button
                          key={s.card.variantId}
                          onClick={() => {
                            cart.setQty(d, 0);
                            cart.setQty(s.card, d.qty);
                          }}
                          className="flex w-full items-center justify-between rounded-lg bg-white p-2 text-left text-sm hover:ring-1 hover:ring-brand"
                        >
                          <span>
                            {s.card.emoji} {s.card.name} · {s.card.unit}
                            <span className="block text-xs text-zinc-500">{s.reason}</span>
                          </span>
                          <span className="font-semibold">{rupees(s.card.price)} ⇄</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </section>
          )}

          {bill && (
            <section className="rounded-xl bg-white p-4 text-sm">
              <h3 className="mb-2 font-bold">Bill details {loading && <span className="text-xs font-normal text-zinc-400">updating…</span>}</h3>
              <Row label="Items total" value={bill.itemsTotal} strike={bill.mrpTotal > bill.itemsTotal ? bill.mrpTotal : undefined} />
              <Row label="Delivery charge" value={bill.deliveryFee} note={bill.deliveryFeeWaived ? "FREE" : undefined} hint="Free above ₹149" />
              <Row label="Handling charge" value={bill.handlingFee} />
              {bill.smallCartFee > 0 && <Row label="Small cart charge" value={bill.smallCartFee} hint="Add items worth ₹99+ to remove" />}
              {bill.surgeFee > 0 && <Row label="High demand surge" value={bill.surgeFee} hint="Waived above ₹499" />}
              {bill.tip > 0 && <Row label="Delivery partner tip" value={bill.tip} />}
              {bill.donation > 0 && <Row label="Feeding donation" value={bill.donation} />}
              <div className="mt-2 flex justify-between border-t border-zinc-100 pt-2 text-base font-bold">
                <span>Grand total</span>
                <span>{rupees(bill.grandTotal)}</span>
              </div>
              {bill.savings > 0 && <p className="mt-2 rounded-md bg-sky-50 p-2 text-center text-xs font-semibold text-sky-800">You save {rupees(bill.savings)} on this order</p>}
            </section>
          )}

          <section className="rounded-xl bg-white p-4 text-sm">
            <h3 className="font-bold">Tip your delivery partner</h3>
            <p className="mb-2 text-xs text-zinc-500">100% of the tip goes to your delivery partner.</p>
            <div className="flex gap-2">
              {[20, 30, 50].map((t) => (
                <button key={t} onClick={() => setTip(tip === t ? 0 : t)} className={`rounded-full border px-3 py-1 ${tip === t ? "border-brand bg-brand-50 font-semibold" : "border-zinc-200"}`}>
                  ₹{t}
                </button>
              ))}
            </div>
            <label className="mt-3 flex items-center justify-between">
              <span>Donate ₹1 to a meals-for-children charity</span>
              <input type="checkbox" checked={donate} onChange={(e) => setDonate(e.target.checked)} className="h-4 w-4 accent-brand" />
            </label>
          </section>
          <p className="px-1 text-xs text-zinc-500">Orders can be cancelled until they are packed.</p>
        </div>
      )}
    </Sheet>
  );
}

function Row({ label, value, note, hint, strike }: { label: string; value: number; note?: string; hint?: string; strike?: number }) {
  return (
    <div className="flex justify-between py-1" title={hint}>
      <span className="text-zinc-700">{label}</span>
      <span>
        {strike != null && <span className="mr-1 text-zinc-400 line-through">{rupees(strike)}</span>}
        {note ? <span className="font-semibold text-brand-700">{note}</span> : rupees(value)}
      </span>
    </div>
  );
}

function Stepper({ qty, onChange }: { qty: number; onChange: (q: number) => void }) {
  return (
    <div className="flex h-9 items-center rounded-lg bg-brand px-1 font-semibold text-white">
      <button className="px-2" onClick={() => onChange(qty - 1)} aria-label="Remove one">
        −
      </button>
      <span className="w-5 text-center">{qty}</span>
      <button className="px-2" onClick={() => onChange(qty + 1)} aria-label="Add one">
        +
      </button>
    </div>
  );
}

function Empty({ text, action }: { text: string; action: { label: string; onClick: () => void } }) {
  return (
    <div className="flex flex-col items-center gap-3 p-10 text-center">
      <span className="text-5xl">🛒</span>
      <p className="text-zinc-600">{text}</p>
      <button onClick={action.onClick} className="rounded-lg bg-brand px-4 py-2 font-semibold text-white">
        {action.label}
      </button>
    </div>
  );
}
