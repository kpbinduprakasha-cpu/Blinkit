import { describe, expect, it } from "vitest";
import { PRESET_LOCATIONS } from "./config";
import { getDemoCategories, getDemoCategoryProducts, getDemoProduct, getDemoStock, resolveDemoLocation, searchDemoProducts } from "./demo";
import { productImageSlug } from "./product-images";

describe("local demo data", () => {
  it("resolves every preset Hyderabad area to a nearby demo store", () => {
    for (const location of PRESET_LOCATIONS) {
      const result = resolveDemoLocation(location.lat, location.lng);
      expect(result.serviceable, location.label).toBe(true);
      expect(result.store).not.toBeNull();
    }

    expect(resolveDemoLocation(0, 0).serviceable).toBe(false);
  });

  it("provides browseable products with matching product and variant IDs", () => {
    const { top, children } = getDemoCategories();
    const categoryId = children.get(top[0].id)?.[0].id;
    expect(categoryId).toBeDefined();
    if (categoryId === undefined) throw new Error("Demo catalogue has no sub-category");

    const [card] = getDemoCategoryProducts(categoryId);
    expect(card).toBeDefined();
    expect(card.variantId).not.toBe(card.productId);
    expect(getDemoProduct(card.productId)?.variants.some((variant) => variant.variantId === card.variantId)).toBe(true);
  });

  it("supports searching and pricing demo inventory", () => {
    const results = searchDemoProducts("milk");
    expect(results.cards.length).toBeGreaterThan(0);
    expect(results.cards.every((card) => card.name.toLowerCase().includes("milk"))).toBe(true);

    const card = results.cards[0];
    expect(getDemoStock([card.variantId]).get(card.variantId)?.price).toBe(card.price);
  });

  it("maps product names to image filenames", () => {
    expect(productImageSlug("Toned Milk")).toBe("toned-milk");
    expect(productImageSlug("Oil, Masala & Sauces")).toBe("oil-masala-and-sauces");
  });
});
