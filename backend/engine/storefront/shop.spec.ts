import { expect, test } from "@playwright/test";
import catalog from "../src/catalog.json";

const formatPrice = (cents: number) =>
  new Intl.NumberFormat("en-US", {style: "currency", currency: "USD"}).format(cents / 100);

test("select size, update bag, reload and complete a demo order", async ({page}) => {
  const product = catalog[0];
  const size = product.sizes[product.sizes.length - 1];
  const item = product.name + " · " + size;
  await page.goto("/");
  await page.getByLabel("Size for " + product.name).selectOption(size);
  await page.getByRole("button", {name: "Add " + product.name + " to bag"}).click();
  await page.getByRole("button", {name: "Increase " + item}).click();
  await expect(page.getByText("Total " + formatPrice(product.price * 2), {exact: true})).toBeVisible();
  await page.reload();
  await expect(page.getByText(item, {exact: true})).toBeVisible();
  await page.getByRole("button", {name: "Decrease " + item}).click();
  await expect(page.getByText("Total " + formatPrice(product.price), {exact: true})).toBeVisible();
  await page.getByRole("button", {name: "Checkout", exact: true}).click();
  await page.getByRole("button", {name: "Place demo order"}).click();
  await expect(page.getByText(/Demo order confirmed: DEMO-/)).toBeVisible();
  await expect(page.getByText("Your bag is empty.")).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Demo order confirmed: DEMO-/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
