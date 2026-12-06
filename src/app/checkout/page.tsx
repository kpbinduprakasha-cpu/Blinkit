"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { rupees, useApp, useCart } from "@/components/providers";
import { PRESET_LOCATIONS } from "@/lib/config";
import type { Bill, PricedCart } from "@/lib/types";

interface Address {
  id: number;
  label: string;
  line1: string;
  area: string;
  lat: number;
  lng: number;
}

type Step = "address" | "pay";
const METHODS = ["UPI", "Card", "Netbanking", "Cash"] as const;

export default function CheckoutPage() {
  const router = useRouter();
  const { userEmail, setLocation, demoMode } = useApp();
  const cart = useCart();
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [addressId, setAddressId] = useState<number | null>(null);
  const [step, setStep] = useState<Step>("address");
  const [session, setSession] = useState<{ sessionId: string; amount: number; bill: Bill; etaMinutes: number } | null>(null);
  const [method, setMethod] = useState<(typeof METHODS)[number] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [changed, setChanged] = useState<PricedCart | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userEmail) return;
    fetch("/api/addresses")
      .then((r) => r.json())
      .then((d) => setAddresses(d.addresses ?? []));
  }, [userEmail]);

  if (demoMode)
    return (
      <Centered>
        <p>Checkout requires a Supabase project. Your local demo cart is still available.</p>
        <Link href="/" className="rounded-lg bg-brand px-5 py-3 font-semibold text-white">
          Continue shopping
        </Link>
      </Centered>
    );
  if (!userEmail)
    return (
      <Centered>
        <p>Please log in to place your order.</p>
        <Link href="/login?next=/checkout" className="rounded-lg bg-brand px-5 py-3 font-semibold text-white">
          Log in
        </Link>
      </Centered>
    );
  if (cart.items.length === 0 && !session)
    return (
      <Centered>
        <p>Your cart is empty.</p>
        <Link href="/" className="rounded-lg bg-brand px-5 py-3 font-semibold text-white">
          Shop now
        </Link>
      </Centered>
    );

  async function openSession(id: number) {
    setBusy(true);
    setError(null);
    setChanged(null);
    const addr = addresses?.find((a) => a.id === id);
    if (addr) await setLocation({ lat: addr.lat, lng: addr.lng, label: `${addr.label} - ${addr.line1}`, addressId: addr.id }).catch(() => {});
    const res = await fetch("/api/checkout/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ addressId: id, lines: cart.items.map(({ variantId, qty }) => ({ variantId, qty })) }),
    });
    const data = await res.json();
    setBusy(false);
    if (res.ok) {
      setSession(data);
      setStep("pay");
    } else if (data.code === "cart_changed") {
      setChanged(data.priced);
    } else setError(data.error);
  }

  function acceptChanges() {
    if (!changed) return;
    cart.replaceLines(changed.bill.lines.map((l) => ({ variantId: l.variantId, qty: l.qty })));
    setChanged(null);
  }

  async function pay(outcome: "success" | "fail") {
    if (!session || !method) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/checkout/pay", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sessionId: session.sessionId, method, outcome }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error);
    cart.clear();
    router.push(`/orders/${data.orderId}`);
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        {step === "address" ? (
          <section className="rounded-2xl bg-white p-5">
            <h1 className="mb-4 text-xl font-bold">Select delivery address</h1>
            {addresses === null ? (
              <p className="text-zinc-500">Loading…</p>
            ) : (
              <ul className="space-y-2">
                {addresses.map((a) => (
                  <li key={a.id}>
                    <label className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${addressId === a.id ? "border-brand bg-brand-50" : "border-zinc-200"}`}>
                      <input type="radio" name="addr" className="mt-1 accent-brand" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                      <span>
                        <b>{a.label}</b>
                        <span className="block text-sm text-zinc-600">
                          {a.line1}
                          {a.area ? `, ${a.area}` : ""}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <NewAddress
              onSaved={(a) => {
                setAddresses((prev) => [a, ...(prev ?? [])]);
                setAddressId(a.id);
              }}
            />
            {changed && (
              <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
                <p className="font-semibold">The store for this address has different stock.</p>
                <p className="mb-2">
                  {changed.bill.lines.length} item(s) are available there, total {rupees(changed.bill.grandTotal)}.
                </p>
                <button onClick={acceptChanges} className="rounded-lg bg-amber-500 px-3 py-1.5 font-semibold text-white">
                  Accept updated cart
                </button>
              </div>
            )}
            <button
              disabled={!addressId || busy}
              onClick={() => addressId && openSession(addressId)}
              className="mt-4 h-12 w-full rounded-lg bg-brand font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Checking your cart…" : "Continue to payment"}
            </button>
          </section>
        ) : (
          <section className="rounded-2xl bg-white p-5">
            <button onClick={() => setStep("address")} className="mb-2 text-sm text-zinc-500">
              ← Change address
            </button>
            <h1 className="mb-4 text-xl font-bold">Select payment method</h1>
            <div className="space-y-2">
              {METHODS.map((m) => (
                <label key={m} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${method === m ? "border-brand bg-brand-50" : "border-zinc-200"}`}>
                  <input type="radio" name="pm" className="accent-brand" checked={method === m} onChange={() => setMethod(m)} />
                  <span className="font-medium">{m === "Cash" ? "Cash on delivery" : m}</span>
                </label>
              ))}
            </div>
            <p className="mt-3 text-xs text-zinc-500">This is a demo: no real payment is taken.</p>
            <button disabled={!method || busy} onClick={() => pay("success")} className="mt-4 h-12 w-full rounded-lg bg-brand font-semibold text-white disabled:opacity-50">
              {busy ? "Processing…" : `Pay ${rupees(session?.amount ?? 0)}`}
            </button>
            <button disabled={!method || busy} onClick={() => pay("fail")} className="mt-2 w-full text-xs text-zinc-500 underline disabled:opacity-50">
              Simulate a failed payment
            </button>
          </section>
        )}
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      </div>

      <aside className="h-fit rounded-2xl bg-white p-5 text-sm">
        <h2 className="mb-3 font-bold">Order summary</h2>
        {session ? (
          <>
            {session.bill.lines.map((l) => (
              <div key={l.variantId} className="flex justify-between py-1">
                <span>
                  {l.emoji} {l.qty} × {l.name} <span className="text-zinc-500">{l.unit}</span>
                </span>
                <span>{rupees(l.lineTotal)}</span>
              </div>
            ))}
            <div className="mt-2 space-y-1 border-t border-zinc-100 pt-2 text-zinc-600">
              <Line k="Items" v={session.bill.itemsTotal} />
              <Line k="Delivery" v={session.bill.deliveryFee} />
              <Line k="Handling" v={session.bill.handlingFee} />
              {session.bill.smallCartFee > 0 && <Line k="Small cart" v={session.bill.smallCartFee} />}
              {session.bill.surgeFee > 0 && <Line k="Surge" v={session.bill.surgeFee} />}
            </div>
            <div className="mt-2 flex justify-between border-t border-zinc-100 pt-2 text-base font-bold">
              <span>To pay</span>
              <span>{rupees(session.amount)}</span>
            </div>
            <p className="mt-2 text-xs text-zinc-500">Arriving in about {session.etaMinutes} minutes.</p>
          </>
        ) : (
          <>
            {cart.items.map((i) => (
              <div key={i.variantId} className="flex justify-between py-1">
                <span>
                  {i.emoji} {i.qty} × {i.name}
                </span>
                <span>{rupees(i.qty * i.price)}</span>
              </div>
            ))}
            <p className="mt-2 text-xs text-zinc-500">The final price is confirmed once you pick an address.</p>
          </>
        )}
      </aside>
    </div>
  );
}

function NewAddress({ onSaved }: { onSaved: (a: Address) => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ label: "Home", line1: "", area: PRESET_LOCATIONS[0].label as string });
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const preset = PRESET_LOCATIONS.find((p) => p.label === form.area) ?? PRESET_LOCATIONS[0];
    // Small random offset so addresses aren't all on exactly the same point.
    const jitter = () => (Math.random() - 0.5) * 0.004;
    const res = await fetch("/api/addresses", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...form, lat: preset.lat + jitter(), lng: preset.lng + jitter() }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error);
    onSaved(data.address);
    setOpen(false);
  }

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="mt-3 text-sm font-semibold text-brand-700">
        + Add a new address
      </button>
    );
  return (
    <form onSubmit={save} className="mt-3 space-y-2 rounded-xl border border-zinc-200 p-3 text-sm">
      <div className="flex gap-2">
        {["Home", "Work", "Other"].map((l) => (
          <button type="button" key={l} onClick={() => setForm({ ...form, label: l })} className={`rounded-full border px-3 py-1 ${form.label === l ? "border-brand bg-brand-50" : "border-zinc-200"}`}>
            {l}
          </button>
        ))}
      </div>
      <input
        required
        minLength={3}
        value={form.line1}
        onChange={(e) => setForm({ ...form, line1: e.target.value })}
        placeholder="Flat / house no., building, street"
        className="h-10 w-full rounded-lg border border-zinc-300 px-3"
      />
      <select value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className="h-10 w-full rounded-lg border border-zinc-300 px-3" aria-label="Area">
        {PRESET_LOCATIONS.map((p) => (
          <option key={p.label}>{p.label}</option>
        ))}
      </select>
      {error && <p className="text-red-700">{error}</p>}
      <button className="h-10 w-full rounded-lg bg-zinc-900 font-semibold text-white">Save address</button>
    </form>
  );
}

const Line = ({ k, v }: { k: string; v: number }) => (
  <div className="flex justify-between">
    <span>{k}</span>
    <span>{v === 0 ? "FREE" : rupees(v)}</span>
  </div>
);

const Centered = ({ children }: { children: React.ReactNode }) => <div className="flex flex-col items-center gap-4 py-20 text-center">{children}</div>;
