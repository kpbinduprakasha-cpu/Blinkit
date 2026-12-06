import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export interface ProductImageCredit {
  title: string;
  creator: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
}

let creditsCache: { modifiedAt: number; values: Record<string, ProductImageCredit> } | null = null;

export function productImageSlug(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function productImageCredit(name: string): ProductImageCredit | null {
  const creditsPath = join(process.cwd(), "public", "products", "credits.json");
  const modifiedAt = existsSync(creditsPath) ? statSync(creditsPath).mtimeMs : 0;
  if (creditsCache === null || creditsCache.modifiedAt !== modifiedAt) {
    try {
      const values = modifiedAt ? (JSON.parse(readFileSync(creditsPath, "utf8")) as Record<string, ProductImageCredit>) : {};
      creditsCache = { modifiedAt, values };
    } catch (error) {
      throw new Error(`Could not read product image credits at ${creditsPath}`, { cause: error });
    }
  }
  return creditsCache.values[productImageSlug(name)] ?? null;
}

export function productImagePath(name: string): string | null {
  const slug = productImageSlug(name);
  for (const extension of ["webp", "png", "jpg", "jpeg"]) {
    const filePath = join(process.cwd(), "public", "products", `${slug}.${extension}`);
    if (existsSync(filePath)) return `/products/${slug}.${extension}`;
  }
  return null;
}
