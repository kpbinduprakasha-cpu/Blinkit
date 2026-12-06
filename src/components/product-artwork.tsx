"use client";
import Image from "next/image";
import { useState } from "react";
import type { ProductCard } from "@/lib/types";
import type { ProductImageCredit } from "@/lib/product-images";

type ArtworkKind = "bottle" | "carton" | "pouch" | "produce" | "bread" | "eggs" | "box";

const palettes = [
  { background: "#eef8f3", main: "#169b72", accent: "#f5c451" },
  { background: "#fff5e9", main: "#e7853d", accent: "#f6d46b" },
  { background: "#eef5ff", main: "#5379c7", accent: "#f2cb70" },
  { background: "#f9eff5", main: "#be6799", accent: "#f0ca6c" },
  { background: "#f1f3eb", main: "#7b9847", accent: "#e4bd5c" },
  { background: "#f2efff", main: "#7964bc", accent: "#f3ca69" },
  { background: "#fff0ed", main: "#d45d52", accent: "#f4ce69" },
  { background: "#edf7fa", main: "#4b9db2", accent: "#f1c95d" },
] as const;

function hash(value: string) {
  let result = 0;
  for (const char of value.toLowerCase()) result = (result * 31 + char.charCodeAt(0)) >>> 0;
  return result;
}

function artworkKind(name: string): ArtworkKind {
  const value = name.toLowerCase();
  if (/egg/.test(value)) return "eggs";
  if (/protein|lactose free|buffalo|a2 cow/.test(value)) return "bottle";
  if (/bread|bun|pav|toast|loaf/.test(value)) return "bread";
  if (/fruit|apple|banana|tomato|onion|potato|grape|orange|papaya|lemon|carrot|spinach|mango|avocado|cucumber|chilli|capsicum/.test(value)) return "produce";
  if (/chips|biscuit|cookie|snack|popcorn|namkeen|bhujia|nachos|khakhra/.test(value)) return "pouch";
  if (/milk|curd|yogurt|lassi|butter|paneer|cheese|cream|ghee/.test(value)) return "carton";
  if (/oil|juice|water|drink|soda|coffee|shampoo|cleaner|wash|sauce|honey|lotion|liquid|soap/.test(value)) return "bottle";
  if (/rice|atta|flour|dal|pasta|noodle|sugar|salt|powder|cereal|oats/.test(value)) return "pouch";
  return "box";
}

function PackageShape({ kind, main, accent }: { kind: ArtworkKind; main: string; accent: string }) {
  switch (kind) {
    case "bottle":
      return (
        <g>
          <path d="M78 32h24v18l12 13v73a8 8 0 0 1-8 8H74a8 8 0 0 1-8-8V63l12-13z" fill={main} />
          <path d="M78 32h24v8H78z" fill={accent} />
          <path d="M72 75h36v43H72z" fill="#fff" opacity=".92" />
        </g>
      );
    case "carton":
      return (
        <g>
          <path d="M60 55 73 38h34l13 17v87H60z" fill={main} />
          <path d="M73 38h34l-8 17H65z" fill={accent} />
          <path d="M67 77h46v39H67z" fill="#fff" opacity=".94" />
          <path d="M94 38h13l13 17h-9z" fill={main} />
        </g>
      );
    case "pouch":
      return (
        <g>
          <path d="m66 46 48 0 8 91H58z" fill={main} />
          <path d="M66 46h48l3 13H63z" fill={accent} />
          <path d="M66 78h48v37H66z" fill="#fff" opacity=".94" />
        </g>
      );
    case "produce":
      return (
        <g>
          <path d="M89 59c-8-18 7-25 16-25-1 12-6 21-16 25Z" fill="#51884c" />
          <circle cx="87" cy="93" r="37" fill={main} />
          <circle cx="76" cy="82" r="8" fill="#fff" opacity=".16" />
          <path d="M64 113c14 13 34 15 49 1-7 19-36 24-49-1Z" fill={accent} opacity=".9" />
        </g>
      );
    case "bread":
      return (
        <g>
          <path d="M57 83c0-22 14-38 33-38s33 16 33 38v48H57z" fill={accent} />
          <path d="M64 82c0-18 11-29 26-29s26 11 26 29v11H64z" fill={main} />
          <path d="M70 101h40v25H70z" fill="#fff" opacity=".92" />
        </g>
      );
    case "eggs":
      return (
        <g>
          <path d="M57 93h66l-8 39H65z" fill={main} />
          <path d="M61 91h58l-5 13H66z" fill={accent} />
          {[72, 90, 108].map((cx) => <ellipse key={cx} cx={cx} cy="77" rx="9" ry="17" fill="#fff4d9" stroke={main} strokeWidth="3" />)}
        </g>
      );
    default:
      return (
        <g>
          <path d="M60 57 90 40l30 17v77H60z" fill={main} />
          <path d="m60 57 30 17 30-17M90 74v60" fill="none" stroke={accent} strokeWidth="5" />
          <path d="M70 88h40v29H70z" fill="#fff" opacity=".94" />
        </g>
      );
  }
}

export function ProductArtwork({
  name,
  brand,
  emoji,
  imageUrl,
  imageCredit,
  creditLinks = false,
  className = "",
}: Pick<ProductCard, "name" | "brand" | "emoji"> & {
  imageUrl?: string | null;
  imageCredit?: ProductImageCredit | null;
  creditLinks?: boolean;
  className?: string;
}) {
  const [imageUnavailable, setImageUnavailable] = useState(false);
  const palette = palettes[hash(`${name}:${brand}`) % palettes.length];
  const kind = artworkKind(name);
  return (
    <div className={`relative flex items-center justify-center overflow-hidden ${className}`} style={{ backgroundColor: palette.background }}>
      {imageUrl && !imageUnavailable ? (
        <>
          <Image
            src={imageUrl}
            alt={`${name} by ${brand}`}
            fill
            sizes="(max-width: 640px) 50vw, 220px"
            className="object-contain p-2"
            onError={() => setImageUnavailable(true)}
          />
          {imageCredit && (
            <span className="absolute bottom-1 left-1 flex gap-1 rounded bg-white/90 px-1.5 py-0.5 text-[9px] text-zinc-600">
              {creditLinks ? (
                <>
                  <a
                    href={imageCredit.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    title={imageCredit.title}
                    className="underline"
                  >
                    Photo: {imageCredit.creator}
                  </a>
                  <a href={imageCredit.licenseUrl} target="_blank" rel="noreferrer" className="underline">
                    {imageCredit.license}
                  </a>
                </>
              ) : (
                <span title={`${imageCredit.title}; ${imageCredit.creator}; ${imageCredit.license}`}>
                  Photo: {imageCredit.creator} · {imageCredit.license}
                </span>
              )}
            </span>
          )}
        </>
      ) : (
        <svg viewBox="0 0 180 180" className="h-full w-full" role="img" aria-label={`${name} by ${brand}`}>
          <ellipse cx="90" cy="148" rx="42" ry="7" fill="#1f2937" opacity=".1" />
          <PackageShape kind={kind} main={palette.main} accent={palette.accent} />
          <text x="90" y="101" textAnchor="middle" fill="#334155" fontSize="7" fontWeight="700">
            {brand.slice(0, 17)}
          </text>
          <text x="90" y="111" textAnchor="middle" fill="#475569" fontSize="6">
            {name.slice(0, 22)}
          </text>
          <text x="90" y="128" textAnchor="middle" fontSize="12">
            {emoji}
          </text>
        </svg>
      )}
    </div>
  );
}
