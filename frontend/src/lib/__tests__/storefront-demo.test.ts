import { describe, expect, it } from "vitest";
import { decodeDemo, encodeDemo, SAMPLE_DEMO } from "../storefront-demo";

describe("portable demo snapshots", () => {
  it("round trips the public catalog and title without project identifiers", () => {
    const products = SAMPLE_DEMO.products.map(product => ({...product, hidden: "private note"}));
    const expected = {...SAMPLE_DEMO, title: "Orcs · Édition", version: 7};
    const fragment = encodeDemo(expected.title, JSON.stringify(products), expected.version);
    expect(decodeDemo(fragment)).toEqual(expected);
  });

  it("rejects incomplete links and images on unrelated domains", () => {
    expect(() => decodeDemo("v1.broken")).toThrow();
    const products = [{...SAMPLE_DEMO.products[0], image: "https://example.com/photo-a"}];
    expect(() => encodeDemo("Orcs", JSON.stringify(products), 1)).toThrow("Invalid photo");
  });
});
