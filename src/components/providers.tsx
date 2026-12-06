"use client";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { CartLine, DeliveryLocation, ProductCard } from "@/lib/types";


interface CartItem extends CartLine {
  name: string;
  price: number;
  emoji: string;
  unit: string;
}

interface CartCtx {
  items: CartItem[];
  count: number;
  approxTotal: number;
  qtyOf: (variantId: number) => number;
  setQty: (card: Pick<ProductCard, "variantId" | "name" | "price" | "emoji" | "unit">, qty: number) => void;
  replaceLines: (lines: CartLine[], known?: Map<number, Omit<CartItem, "variantId" | "qty">>) => void;
  clear: () => void;
}

const CART_KEY = "tz_cart_v1";
const CartContext = createContext<CartCtx | null>(null);

function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      if (raw) setItems(JSON.parse(raw));
    } catch {}
  }, []);

  const persist = useCallback((next: CartItem[]) => {
    setItems(next);
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const value = useMemo<CartCtx>(
    () => ({
      items,
      count: items.reduce((a, i) => a + i.qty, 0),
      approxTotal: items.reduce((a, i) => a + i.qty * i.price, 0),
      qtyOf: (id) => items.find((i) => i.variantId === id)?.qty ?? 0,
      setQty: (card, qty) => {
        const rest = items.filter((i) => i.variantId !== card.variantId);
        const existing = items.find((i) => i.variantId === card.variantId);
        if (qty <= 0) return persist(rest);
        const item = { variantId: card.variantId, qty, name: card.name, price: card.price, emoji: card.emoji, unit: card.unit };
        // Keep position of existing lines stable.
        persist(existing ? items.map((i) => (i.variantId === card.variantId ? item : i)) : [...items, item]);
      },
      replaceLines: (lines, known) => {
        const old = new Map(items.map((i) => [i.variantId, i]));
        persist(
          lines
            .filter((l) => l.qty > 0)
            .map((l) => {
              const snap = known?.get(l.variantId) ?? old.get(l.variantId);
              return { variantId: l.variantId, qty: l.qty, name: snap?.name ?? "Item", price: snap?.price ?? 0, emoji: snap?.emoji ?? "🛒", unit: snap?.unit ?? "" };
            }),
        );
      },
      clear: () => persist([]),
    }),
    [items, persist],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart outside provider");
  return c;
}


interface AppCtx {
  location: DeliveryLocation | null;
  setLocation: (input: { lat: number; lng: number; label: string; addressId?: number | null }) => Promise<{ serviceable: boolean }>;
  aiEnabled: boolean;
  userEmail: string | null;
  demoMode: boolean;
  panel: "cart" | "chat" | "location" | null;
  openPanel: (p: AppCtx["panel"]) => void;
}

const AppContext = createContext<AppCtx | null>(null);

export function Providers({
  children,
  initialLocation,
  aiEnabled,
  userEmail,
  demoMode,
}: {
  children: ReactNode;
  initialLocation: DeliveryLocation | null;
  aiEnabled: boolean;
  userEmail: string | null;
  demoMode: boolean;
}) {
  const router = useRouter();
  const [location, setLoc] = useState(initialLocation);
  const [panel, setPanel] = useState<AppCtx["panel"]>(null);

  useEffect(() => setLoc(initialLocation), [initialLocation]);

  const setLocation = useCallback<AppCtx["setLocation"]>(
    async (input) => {
      const res = await fetch("/api/location", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not set location");
      setLoc(data.location);
      router.refresh(); // server pages re-render for the new store
      return { serviceable: data.serviceable };
    },
    [router],
  );

  return (
    <AppContext.Provider value={{ location, setLocation, aiEnabled, userEmail, demoMode, panel, openPanel: setPanel }}>
      <CartProvider>{children}</CartProvider>
    </AppContext.Provider>
  );
}

export function useApp() {
  const c = useContext(AppContext);
  if (!c) throw new Error("useApp outside provider");
  return c;
}

export const rupees = (n: number) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;
