import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { link, mkdir, readFile, readdir, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { CATALOG } from "./catalog-data";

const imageDirectory = join(process.cwd(), "public", "products");
const userAgent = "TezlyDemo/1.0 (product-image-enrichment)";
const creditsPath = join(imageDirectory, "credits.json");
const maximumImageSize = 12 * 1024 * 1024;
const minimumSearchIntervalMs = 8_000;

type PhotoCredit = {
  title: string;
  creator: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
};

type OpenverseImage = {
  title: string;
  url: string;
  foreign_landing_url: string;
  creator: string | null;
  license: string;
  license_version: string | null;
  license_url: string;
  tags: { name: string }[];
  width: number | null;
  height: number | null;
};

const credits: Record<string, PhotoCredit> = {};
const usedImageHashes = new Set<string>();
let lastSearchAt = 0;

function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function words(value: string): string[] {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function tokenMatches(wanted: string, available: Set<string>): boolean {
  if (available.has(wanted) || available.has(`${wanted}s`)) return true;
  if (wanted.endsWith("s") && available.has(wanted.slice(0, -1))) return true;
  const synonyms: Record<string, string[]> = {
    chilli: ["chili"],
    chili: ["chilli"],
    coriander: ["cilantro", "dhania"],
    curd: ["dahi"],
    egg: ["eggs"],
    aubergine: ["brinjal", "eggplant"],
    brinjal: ["aubergine", "eggplant"],
    capsicum: ["bell", "pepper"],
  };
  return (synonyms[wanted] ?? []).some((synonym) => available.has(synonym));
}

function matchingScore(productName: string, image: OpenverseImage): number {
  const ignored = new Set(["fresh", "plain", "classic", "daily", "the", "and", "for", "with"]);
  const wanted = [...new Set(words(productName).filter((word) => word.length > 2 && !ignored.has(word)))];
  if (wanted.length === 0) return -1;

  const titleWords = new Set(words(image.title));
  const availableWords = new Set([...titleWords, ...image.tags.flatMap((tag) => words(tag.name))]);
  const matches = wanted.filter((word) => tokenMatches(word, availableWords));
  const requiredMatches = Math.ceil(wanted.length * 0.75);
  if (matches.length < requiredMatches) return -1;

  const titleMatches = wanted.filter((word) => tokenMatches(word, titleWords)).length;
  if (titleMatches === 0) return -1;
  if (wanted.length === 1 && image.title.includes("&")) return -1;

  const imageDescription = `${image.title} ${image.tags.map((tag) => tag.name).join(" ")}`;
  const unwantedPreparedContent =
    /\b(recipe|plate|plated|served|garnished|restaurant|cooked|boiled|fried|scrambled|omelet|omelette|breakfast|lunch|dinner|meal|platter|buffet|pizza|pasta|tortellini|lasagna|quiche|casserole|pesto|battered|spam|pie|cake|halwa|laddu|chawal|cholay|roti|paratha|idli|dosa|biryani|pakora|dhokla|kachori|jamun|wallpaper|painted|chicken|arch|aid|project|factory|industrial|kulcha|granola|roll|festival|incinerator|trash|smell|dum|curried|crepe|parwal|panipuri|puri|chaat|lobster|afgani|afghani|tandoori|leg|sriracha)\b/i;
  if (unwantedPreparedContent.test(imageDescription)) return -1;
  if (/\bbar(s)?\b/i.test(imageDescription) && !/\bbar(s)?\b/i.test(productName)) return -1;
  if (/peanut butter/i.test(productName) && /\b(candy|confection|sticks?)\b/i.test(imageDescription)) return -1;
  if (/jam/i.test(productName) && /\b(flax|yogurt|yoghurt|pepperkaker|taste sensation)\b/i.test(imageDescription)) return -1;
  if (/popcorn/i.test(productName) && /\b(mac|cheese powder|pepper)\b/i.test(imageDescription)) return -1;
  if (/popcorn/i.test(productName) && /\b(secret ingredient|sriracha|tastespotting)\b/i.test(imageDescription)) return -1;
  if (/aloo bhujia/i.test(productName) && /\b(aloo methi|parwal)\b/i.test(imageDescription)) return -1;
  if (/assam tea/i.test(productName) && /\b(garden|harvest|plantation)\b/i.test(imageDescription)) return -1;
  if (/rolled oats/i.test(productName) && /\b(stove|toast|teapot|cutting boards?|condiments)\b/i.test(imageDescription)) return -1;
  if (/hakka noodles/i.test(productName) && /\b(city|street|restaurant|sign|shop)\b/i.test(imageDescription)) return -1;
  if (/hair oil/i.test(productName) && /\b(launch(?:es)?|celebrity|event|press|actress)\b/i.test(imageDescription)) return -1;
  if (/cat food/i.test(productName) && /\b(kelp|underwater|island|ocean)\b/i.test(imageDescription)) return -1;
  if (/batteries/i.test(productName) && /\b(radio|transistor)\b/i.test(imageDescription)) return -1;
  if (/\b(curry|soup|salad|chilli|chili)\b/i.test(imageDescription) &&
      !/\b(curry|soup|salad|chilli|chili)\b/i.test(productName)) {
    return -1;
  }
  if (/\b(portrait|fashion|woman|women|model|pregnant|belly)\b/i.test(imageDescription)) return -1;
  if (/egg/i.test(productName) && /\b(omelette|omelet|scrambled|boiled|fried|hash|browns)\b/i.test(imageDescription)) return -1;
  if (/paneer/i.test(productName) && /\b(shahi|curry|masala|chilli|chili|tikka|garnished)\b/i.test(imageDescription)) return -1;
  if (/buttermilk/i.test(productName) && /\bmasala buttermilk\b/i.test(image.title)) return -1;
  if (/\b(illustration|cartoon|drawing|painting|poster|logo|icon|vector)\b/i.test(image.title)) return -1;

  return titleMatches * 10 + matches.length;
}

function hasReusableLicense(license: string): boolean {
  return ["cc0", "by", "by-sa", "pdm"].includes(license.toLowerCase());
}

function licenseName(license: string, version: string | null): string {
  const name: Record<string, string> = {
    cc0: "CC0",
    by: "CC BY",
    "by-sa": "CC BY-SA",
    pdm: "Public Domain Mark",
  };
  return `${name[license.toLowerCase()] ?? license}${version ? ` ${version}` : ""}`;
}

function imageExtension(url: string, contentType: string | null): string | null {
  const match = new URL(url).pathname.match(/\.(jpe?g|png|webp)$/i);
  if (match) return match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();

  const extensionByType: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  return contentType ? extensionByType[contentType.split(";")[0].trim().toLowerCase()] ?? null : null;
}

async function waitForSearchSlot(): Promise<void> {
  const elapsed = Date.now() - lastSearchAt;
  if (elapsed < minimumSearchIntervalMs) {
    await new Promise((resolve) => setTimeout(resolve, minimumSearchIntervalMs - elapsed));
  }
}

async function fetchWithRetry(url: string): Promise<Response> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { "User-Agent": userAgent },
        signal: AbortSignal.timeout(25_000),
      });
    } catch (error) {
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1_000 * 2 ** attempt));
      continue;
    }

    if (response.status !== 429 && response.status < 500) return response;
    if (attempt === 4) return response;
    const retryAfter = Number(response.headers.get("Retry-After"));
    if (response.status === 429 && retryAfter > 60) {
      throw new Error(`Openverse rate limit: retry after ${retryAfter} seconds.`);
    }
    const delay = Number.isFinite(retryAfter) && retryAfter > 0
      ? retryAfter * 1_000
      : Math.min(30_000, 1_000 * 2 ** attempt);
    console.warn(`Openverse returned ${response.status}; retrying in ${Math.ceil(delay / 1_000)}s.`);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
  throw new Error("Openverse request retries were exhausted.");
}

async function searchImages(productName: string): Promise<OpenverseImage[]> {
  await waitForSearchSlot();
  lastSearchAt = Date.now();

  const params = new URLSearchParams({
    q: productName,
    license_type: "commercial,modification",
    page_size: "20",
  });
  const response = await fetchWithRetry(`https://api.openverse.org/v1/images/?${params}`);
  if (!response.ok) throw new Error(`Openverse search failed (${response.status}): ${productName}`);

  const result = await response.json() as { results?: OpenverseImage[] };
  return (result.results ?? []).sort(
    (left, right) => matchingScore(productName, right) - matchingScore(productName, left),
  );
}

async function saveCredits(): Promise<void> {
  const temporaryPath = `${creditsPath}.${process.pid}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(credits, null, 2)}\n`);
  await rename(temporaryPath, creditsPath);
}

async function main() {
  await mkdir(imageDirectory, { recursive: true });

  if (existsSync(creditsPath)) {
    Object.assign(credits, JSON.parse(await readFile(creditsPath, "utf8")) as Record<string, PhotoCredit>);
  }
  for (const filename of await readdir(imageDirectory)) {
    if (!/\.(jpe?g|png|webp)$/i.test(filename)) continue;
    const image = await readFile(join(imageDirectory, filename));
    usedImageHashes.add(createHash("sha256").update(image).digest("hex"));
  }

  const allProducts = CATALOG.flatMap((category) =>
    category.subs.flatMap((sub) =>
      sub.items.map((line) => {
        const [name] = line.split("|").map((part) => part.trim());
        return { name };
      }),
    ),
  );
  const limitArg = process.argv.find((arg) => arg.startsWith("--limit="));
  const limit = limitArg ? Number(limitArg.slice("--limit=".length)) : allProducts.length;
  if (!Number.isInteger(limit) || limit < 1) throw new Error("--limit must be a positive integer");
  const startArg = process.argv.find((arg) => arg.startsWith("--start="));
  const start = startArg ? Number(startArg.slice("--start=".length)) : 1;
  if (!Number.isInteger(start) || start < 1 || start > allProducts.length) {
    throw new Error(`--start must be an integer from 1 to ${allProducts.length}`);
  }
  const products = allProducts.slice(start - 1, start - 1 + limit);

  for (const [index, product] of products.entries()) {
    const position = start + index;
    const slug = slugify(product.name);
    const existingPhoto = ["jpg", "jpeg", "png", "webp"].some((extension) =>
      existsSync(join(imageDirectory, `${slug}.${extension}`)),
    );
    if (existingPhoto) {
      console.log(`${position}/${allProducts.length} kept existing photo: ${product.name}`);
      continue;
    }

    const candidates = await searchImages(product.name);
    let saved = false;
    for (const candidate of candidates) {
      if (!hasReusableLicense(candidate.license) || matchingScore(product.name, candidate) < 0) continue;

      const imageResponse = await fetchWithRetry(candidate.url);
      if (!imageResponse.ok) {
        console.warn(`Could not download Openverse image (${imageResponse.status}): ${candidate.url}`);
        continue;
      }

      const contentLength = Number(imageResponse.headers.get("Content-Length"));
      if (Number.isFinite(contentLength) && contentLength > maximumImageSize) continue;
      const image = Buffer.from(await imageResponse.arrayBuffer());
      if (image.length < 1_000 || image.length > maximumImageSize) continue;

      const hash = createHash("sha256").update(image).digest("hex");
      if (usedImageHashes.has(hash)) continue;

      const extension = imageExtension(candidate.url, imageResponse.headers.get("Content-Type"));
      if (!extension) {
        console.warn(`Skipped unsupported Openverse image format: ${candidate.url}`);
        continue;
      }

      const filename = `${slug}.${extension}`;
      const destinationPath = join(imageDirectory, filename);
      if (existsSync(destinationPath)) {
        console.log(`${position}/${allProducts.length} kept existing photo: ${product.name}`);
        saved = true;
        break;
      }

      const temporaryPath = `${destinationPath}.${process.pid}.tmp`;
      await writeFile(temporaryPath, image, { flag: "wx" });
      const previousCredit = credits[slug];
      credits[slug] = {
        title: candidate.title,
        creator: candidate.creator || "Unknown creator",
        license: licenseName(candidate.license, candidate.license_version),
        licenseUrl: candidate.license_url,
        sourceUrl: candidate.foreign_landing_url,
      };

      try {
        await saveCredits();
        await link(temporaryPath, destinationPath);
      } catch (error) {
        if (previousCredit) credits[slug] = previousCredit;
        else delete credits[slug];
        await saveCredits();
        if (existsSync(temporaryPath)) await unlink(temporaryPath);
        throw error;
      }

      await unlink(temporaryPath);
      usedImageHashes.add(hash);
      saved = true;
      break;
    }

    console.log(`${position}/${allProducts.length} ${saved ? "added" : "no suitable photo"}: ${product.name}`);
  }

  const imageCount = allProducts.filter((product) =>
    ["jpg", "jpeg", "png", "webp"].some((extension) =>
      existsSync(join(imageDirectory, `${slugify(product.name)}.${extension}`)),
    ),
  ).length;
  console.log(`Finished: ${imageCount}/${allProducts.length} products have photos; ${Object.keys(credits).length} photo credits saved.`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
