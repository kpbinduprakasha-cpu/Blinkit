import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { CartDrawer } from "@/components/cart-drawer";
import { ShoppingAssistant } from "@/components/chat";
import { Header } from "@/components/header";
import { LocationPicker } from "@/components/location-picker";
import { Providers } from "@/components/providers";
import { aiEnabled } from "@/lib/ai/model";
import { getLocation } from "@/lib/catalog";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";
import { currentUser } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: `${APP_NAME} — ${APP_TAGLINE}`,
  description: "Groceries and essentials delivered in minutes, with an AI shopping assistant.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0f9d76" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [location, user] = await Promise.all([getLocation(), currentUser().catch(() => null)]);
  const demoMode = !isSupabaseConfigured();
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen font-sans antialiased">
        {demoMode && (
          <div className="bg-amber-100 px-4 py-2 text-center text-xs font-medium text-amber-950">
            Local demo mode: sample locations, products and cart pricing are enabled. Sign-in and checkout need Supabase.
          </div>
        )}
        <Providers initialLocation={location} aiEnabled={aiEnabled()} userEmail={user?.email ?? null} demoMode={demoMode}>
          <Header />
          <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
          <footer className="mx-auto max-w-7xl px-4 pb-24 pt-10 text-xs text-zinc-500">
            {APP_NAME} is a personal learning project. Prices, stores and deliveries are simulated.{" "}
            <a className="underline" href="/products/image-credits.json">Product photo credits</a>
          </footer>
          <CartDrawer />
          <LocationPicker />
          <ShoppingAssistant />
        </Providers>
      </body>
    </html>
  );
}
