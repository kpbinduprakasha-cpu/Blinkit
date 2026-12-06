import { CATALOG, STORES } from "../../scripts/catalog-data";
import { estimateEta } from "./pricing";
import { productImageCredit, productImagePath } from "./product-images";
import type { Category, ProductCard, Store } from "./types";

interface DemoProduct {
  id: number;
  name: string;
  brand: string;
  description: string;
  attributes: Record<string, string>;
  emoji: string;
  category_id: number;
  tags: string;
  variants: { id: number; unit_label: string; mrp: number }[];
  cards: ProductCard[];
  searchText: string;
}

const slugify = (value: string) => value.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const demoStores: (Store & { lat: number; lng: number; radiusM: number })[] = STORES.slice(0, 3).map((store, index) => ({
  id: index + 1,
  name: store.name,
  type: "express",
  prep_minutes: store.prep,
  stress_level: store.stress,
  is_disrupted: false,
  lat: store.lat,
  lng: store.lng,
  radiusM: store.radiusM,
  distance_m: 0,
}));

const topCategories: Category[] = [];
const allCategories: Category[] = [];
const children = new Map<number, Category[]>();
const products: DemoProduct[] = [];

let productId = 1001;
let variantId = 100001;
let subCategoryId = 101;

for (const [topIndex, top] of CATALOG.entries()) {
  const parent: Category = {
    id: topIndex + 1,
    parent_id: null,
    name: top.name,
    slug: slugify(top.name),
    emoji: top.emoji,
    sort: topIndex,
  };
  topCategories.push(parent);
  allCategories.push(parent);

  const subs: Category[] = [];
  for (const [subIndex, sub] of top.subs.entries()) {
    const category: Category = {
      id: subCategoryId++,
      parent_id: parent.id,
      name: sub.name,
      slug: slugify(`${top.name}-${sub.name}`),
      emoji: sub.emoji,
      sort: subIndex,
    };
    subs.push(category);
    allCategories.push(category);

    for (const line of sub.items) {
      const [name, brand, unitsRaw, tags = ""] = line.split("|").map((part) => part.trim());
      const currentProductId = productId++;
      const variants = unitsRaw.split(",").map((unitRaw) => {
        const [unit, mrpRaw] = unitRaw.split(":").map((part) => part.trim());
        const mrp = Number(mrpRaw);
        const currentVariantId = variantId++;
        const price = currentVariantId % 3 === 0 ? Math.max(1, Math.round(mrp * 0.9)) : mrp;
        return {
          id: currentVariantId,
          unit_label: unit,
          mrp,
          card: {
            productId: currentProductId,
            variantId: currentVariantId,
            name,
            brand,
            unit,
            emoji: sub.emoji,
            price,
            mrp,
            stock: 20,
            maxPerOrder: 6,
            categoryId: category.id,
          } satisfies ProductCard,
        };
      });

      products.push({
        id: currentProductId,
        name,
        brand,
        description: `${brand} ${name}. Sample product in the local Tezly demo catalogue.`,
        attributes: { category: sub.name },
        emoji: sub.emoji,
        category_id: category.id,
        tags,
        variants: variants.map(({ id, unit_label, mrp }) => ({ id, unit_label, mrp })),
        cards: variants.map(({ card }) => card),
        searchText: `${name} ${brand} ${tags}`.toLowerCase(),
      });
    }
  }
  children.set(parent.id, subs);
}

const productsById = new Map(products.map((product) => [product.id, product]));
const categoriesById = new Map(allCategories.map((category) => [category.id, category]));

function chooseOnePerProduct(cards: ProductCard[]): ProductCard[] {
  const best = new Map<number, ProductCard>();
  for (const card of cards) {
    const current = best.get(card.productId);
    if (!current || (card.stock > 0 && current.stock <= 0) || (card.stock > 0 === current.stock > 0 && card.price < current.price)) {
      best.set(card.productId, card);
    }
  }
  return [...best.values()];
}

function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const radians = (value: number) => (value * Math.PI) / 180;
  const dLat = radians(lat2 - lat1);
  const dLng = radians(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6_371_000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function resolveDemoLocation(lat: number, lng: number) {
  const stores = demoStores
    .map((store) => ({ store, distance_m: distanceMeters(lat, lng, store.lat, store.lng) }))
    .filter(({ store, distance_m }) => distance_m <= store.radiusM)
    .sort((a, b) => a.distance_m - b.distance_m)
    .map(({ store, distance_m }) => ({
      id: store.id,
      name: store.name,
      type: store.type,
      prep_minutes: store.prep_minutes,
      stress_level: store.stress_level,
      is_disrupted: store.is_disrupted,
      distance_m,
    }));
  const store = stores.find((candidate) => candidate.type === "express" && !candidate.is_disrupted) ?? null;
  return {
    serviceable: !!store,
    stores,
    store,
    etaMinutes: store ? estimateEta(store.prep_minutes, store.stress_level, store.distance_m) : null,
  };
}

export function getDemoStore(storeId: number) {
  const store = demoStores.find((candidate) => candidate.id === storeId);
  if (!store) return null;
  return {
    id: store.id,
    name: store.name,
    type: store.type,
    prep_minutes: store.prep_minutes,
    stress_level: store.stress_level,
    is_disrupted: store.is_disrupted,
    distance_m: store.distance_m,
  };
}

export function getDemoCategories() {
  return { top: topCategories, children };
}

export function getDemoCategoryProducts(categoryId: number): ProductCard[] {
  return chooseOnePerProduct(products.filter((product) => product.category_id === categoryId).flatMap((product) => product.cards))
    .map((card) => ({ ...card, imageUrl: productImagePath(card.name), imageCredit: productImageCredit(card.name) }))
    .sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || a.name.localeCompare(b.name));
}

export function getDemoRailProducts(categoryIds: number[], limit: number): ProductCard[] {
  return chooseOnePerProduct(products.filter((product) => categoryIds.includes(product.category_id)).flatMap((product) => product.cards))
    .filter((card) => card.stock > 0)
    .map((card) => ({ ...card, imageUrl: productImagePath(card.name), imageCredit: productImageCredit(card.name) }))
    .slice(0, limit);
}

export function getDemoCardsForProducts(productIds: number[]): ProductCard[] {
  const cards = chooseOnePerProduct(productIds.flatMap((id) => productsById.get(id)?.cards ?? []));
  const order = new Map(productIds.map((id, index) => [id, index]));
  return cards
    .map((card) => ({ ...card, imageUrl: productImagePath(card.name), imageCredit: productImageCredit(card.name) }))
    .sort((a, b) => (order.get(a.productId) ?? 0) - (order.get(b.productId) ?? 0));
}

export function getDemoProduct(productId: number) {
  const product = productsById.get(productId);
  if (!product) return null;
  const category = categoriesById.get(product.category_id) ?? null;
  return {
    product: {
      id: product.id,
      name: product.name,
      brand: product.brand,
      imageUrl: productImagePath(product.name),
      imageCredit: productImageCredit(product.name),
      description: product.description,
      attributes: product.attributes,
      emoji: product.emoji,
      category_id: product.category_id,
      tags: product.tags,
      variants: product.variants,
    },
    variants: product.cards.map((card) => ({
      ...card,
      imageUrl: productImagePath(card.name),
      imageCredit: productImageCredit(card.name),
    })),
    category: category
      ? { id: category.id, name: category.name, slug: category.slug, parent_id: category.parent_id }
      : null,
  };
}

export function searchDemoProducts(query: string, offset = 0, limit = 24) {
  const normalized = query.trim().toLowerCase();
  const matches = products.filter((product) => product.searchText.includes(normalized));
  const ids = matches.slice(offset, offset + limit).map((product) => product.id);
  return {
    cards: getDemoCardsForProducts(ids),
    nextOffset: offset + limit < matches.length ? offset + limit : null,
  };
}

export function suggestDemoProducts(query: string): string[] {
  const normalized = query.trim().toLowerCase();
  return [...new Set(products.filter((product) => product.name.toLowerCase().includes(normalized)).map((product) => product.name))].slice(0, 6);
}

export function getDemoStock(variantIds: number[]) {
  const wanted = new Set(variantIds);
  const stock = new Map<number, { variantId: number; productId: number; name: string; unit: string; emoji: string; price: number; mrp: number; stock: number; maxPerOrder: number }>();
  for (const product of products) {
    for (const card of product.cards) {
      if (!wanted.has(card.variantId)) continue;
      stock.set(card.variantId, {
        variantId: card.variantId,
        productId: card.productId,
        name: card.name,
        unit: card.unit,
        emoji: card.emoji,
        price: card.price,
        mrp: card.mrp,
        stock: card.stock,
        maxPerOrder: card.maxPerOrder,
      });
    }
  }
  return stock;
}
