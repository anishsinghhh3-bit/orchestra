import { expect, it } from "vitest";
import blueprint from "../workspace-blueprint.json";

it("has a valid title field and destination for every relation", () => {
  expect(blueprint.collections.length).toBeGreaterThan(0);
  const keys = new Set(blueprint.collections.map(collection => collection.key));
  expect(keys.size).toBe(blueprint.collections.length);
  for (const collection of blueprint.collections) {
    expect(collection.fields.map(field => field.key)).toContain(collection.title_field);
    for (const field of collection.fields) {
      if (field.kind === "relation") expect(keys.has(field.target!)).toBe(true);
    }
  }
});
