import { expect, test, type Page } from "@playwright/test";
import config from "../workspace-blueprint.json";

async function populate(page: Page, name: string, quantity = "2") {
  const editor = page.getByRole("dialog");
  for (const field of config.collections[0].fields) {
    const input = editor.getByLabel(field.label, {exact: true});
    switch (field.kind) {
      case "select": await input.selectOption(field.options[0]); break;
      case "checkbox": await input.check(); break;
      case "date": await input.fill("2030-07-17"); break;
      case "time": await input.fill("10:30"); break;
      case "number": await input.fill(quantity); break;
      case "money": await input.fill("17.75"); break;
      case "email": await input.fill("sample@example.com"); break;
      default: await input.fill(field.key === config.collections[0].title_field ? name : "Release " + field.label); break;
    }
  }
  await editor.getByRole("button", {name:"Save record"}).click();
}

test("create, edit, filter, persist, export and delete a record", async ({page}) => {
  const collection = config.collections[0];
  const create = page.getByRole("button", {name:"New " + collection.singular, exact:true});
  await page.goto("/");
  await expect(page.getByRole("heading", {name:config.headline, exact:true})).toBeVisible();
  await create.click();
  await populate(page, "Release test record");
  await expect(page.getByRole("heading", {name:"Release test record", exact:true})).toBeVisible();
  await page.getByRole("button", {name:"Edit Release test record", exact:true}).click();
  await populate(page, "Updated release record");
  await page.reload();
  await expect(page.getByRole("heading", {name:"Updated release record", exact:true})).toBeVisible();
  await page.getByRole("searchbox", {name:"Search records"}).fill("no matching item");
  await expect(page.getByText("No records match this search.")).toBeVisible();
  await page.getByRole("searchbox", {name:"Search records"}).fill("Updated release record");
  const download = page.waitForEvent("download");
  await page.getByRole("button", {name:"Export CSV"}).click();
  expect(await (await download).failure()).toBeNull();
  await page.getByRole("button", {name:"Delete Updated release record"}).click();
  await page.getByRole("button", {name:"Delete record", exact:true}).click();
  await expect(page.getByRole("heading", {name:"Updated release record", exact:true})).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("enforces booking collisions and releases a canceled slot", async ({page}) => {
  test.skip(config.collections[0].key !== "appointments");
  const create = page.getByRole("button", {name:/^New appointment|^New booking/});
  await page.goto("/");
  await create.click();
  await populate(page, "First guest");
  await create.click();
  await populate(page, "Second guest");
  await expect(page.getByRole("alert")).toContainText("already taken");
  await page.getByRole("button", {name:"Cancel", exact:true}).click();
  await page.getByRole("button", {name:"Cancel booking First guest", exact:true}).click();
  await create.click();
  await populate(page, "Second guest");
  await expect(page.getByRole("heading", {name:"Second guest", exact:true})).toBeVisible();
});

test("inventory adjustments prevent negative stock", async ({page}) => {
  test.skip(config.collections[0].key !== "products");
  await page.goto("/");
  await page.getByRole("button", {name:"New product"}).click();
  await populate(page, "Stock check", "1");
  const use = page.getByRole("button", {name:"Use one unit Stock check", exact:true});
  await use.click();
  await use.click();
  await expect(page.getByText("Stock is outside the allowed range.")).toBeVisible();
});
