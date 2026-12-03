import { describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { DEMO_PRODUCTS, DEMO_SELLERS } from "./demoCatalog.js";
import { buildDemoProducts, demoSellerEmail } from "./seed.js";
import { createProductSchema } from "../validators/productValidators.js";

describe("demo catalog", () => {
  it("contains 100 listings with unique photo slugs", () => {
    expect(DEMO_PRODUCTS).toHaveLength(100);
    expect(new Set(DEMO_PRODUCTS.map(({ slug }) => slug)).size).toBe(100);
  });

  it("only uses listings that the API itself would accept", () => {
    for (const product of DEMO_PRODUCTS) {
      const { name, brand, category, condition, price, description } = product;
      const result = createProductSchema.safeParse({
        name,
        brand,
        category,
        condition,
        price,
        description,
      });
      expect(result.success, `${product.slug} : ${result.error?.message}`).toBe(
        true,
      );
    }
  });

  it("assigns every listing to a declared seller", () => {
    const pseudos = new Set(DEMO_SELLERS.map(({ pseudo }) => pseudo));

    for (const product of DEMO_PRODUCTS) {
      expect(pseudos.has(product.seller), product.slug).toBe(true);
    }
  });

  it("keeps the listings used in the oral demo", () => {
    const raspberry = DEMO_PRODUCTS.find(
      ({ slug }) => slug === "raspberry-pi-4",
    );

    expect(raspberry).toMatchObject({ price: 65, seller: "DemoSeller" });
  });
});

describe("buildDemoProducts", () => {
  it("links each listing to its photo, its seller and a past date", () => {
    const now = Date.UTC(2026, 11, 1);
    const sellerIds = new Map(
      DEMO_SELLERS.map(({ pseudo }) => [
        pseudo,
        new mongoose.Types.ObjectId(),
      ]),
    );

    const products = buildDemoProducts(sellerIds, now);
    const iphone = products.find(({ name }) => name === "iPhone 15 Pro");

    expect(iphone.imageUrl).toBe("/products/iphone-15-pro.webp");
    expect(iphone.seller).toBe(sellerIds.get("DemoSeller"));
    expect(products.every(({ createdAt }) => createdAt.getTime() <= now)).toBe(
      true,
    );
    expect(iphone).not.toHaveProperty("slug");
  });
});

describe("demoSellerEmail", () => {
  it("builds a fake address from the pseudo", () => {
    expect(demoSellerEmail("Lea_Tech")).toBe("lea-tech@antunes.local");
    expect(demoSellerEmail("DemoSeller")).toBe("demo-seller@antunes.local");
  });
});
