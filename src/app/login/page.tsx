"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useApp } from "@/components/providers";
import { supabaseBrowser } from "@/lib/supabase/browser";

export default function LoginPage() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}

function Login() {
  const router = useRouter();
  const { demoMode } = useApp();
  const next = useSearchParams().get("next") ?? "/";
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabaseBrowser().auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) return setError(error.message);
    setStep("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabaseBrowser().auth.verifyOtp({ email, token: code.trim(), type: "email" });
    setBusy(false);
    if (error) return setError(error.message);
    router.replace(next);
    router.refresh();
  }

  if (demoMode) {
    return (
      <div className="mx-auto max-w-sm py-12">
        <h1 className="mb-2 text-2xl font-bold">Sign-in unavailable in local demo</h1>
        <p className="mb-6 text-sm text-zinc-600">
          Add your Supabase URL and public key to <code>.env.local</code>, then restart the app to enable email sign-in.
        </p>
        <Link href="/" className="inline-flex h-12 items-center rounded-lg bg-brand px-5 font-semibold text-white">
          Back to shop
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-sm py-12">
      <h1 className="mb-1 text-2xl font-bold">Log in or sign up</h1>
      <p className="mb-6 text-sm text-zinc-600">We&apos;ll email you a one-time code.</p>
      {step === "email" ? (
        <form onSubmit={sendCode} className="space-y-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-12 w-full rounded-lg border border-zinc-300 px-3"
            aria-label="Email"
          />
          <button disabled={busy} className="h-12 w-full rounded-lg bg-brand font-semibold text-white disabled:opacity-60">
            {busy ? "Sending…" : "Continue"}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-3">
          <p className="text-sm">
            Code sent to <b>{email}</b>.{" "}
            <button type="button" className="text-brand-700 underline" onClick={() => setStep("email")}>
              Change
            </button>
          </p>
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="6-digit code"
            className="h-12 w-full rounded-lg border border-zinc-300 px-3 tracking-widest"
            aria-label="Code"
          />
          <button disabled={busy} className="h-12 w-full rounded-lg bg-brand font-semibold text-white disabled:opacity-60">
            {busy ? "Checking…" : "Verify"}
          </button>
        </form>
      )}
      {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </div>
  );
}
