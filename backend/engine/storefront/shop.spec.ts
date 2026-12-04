import {test,expect} from "@playwright/test";
test("select size, update bag, reload and complete a demo order",async({page})=>{
 await page.goto("/");
 await page.getByLabel("Size for Field jacket").selectOption("L");
 await page.getByRole("button",{name:"Add Field jacket to bag"}).click();
 await page.getByRole("button",{name:"Increase Field jacket · L"}).click();
 await expect(page.getByText("Total $178.00",{exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByText("Field jacket · L",{exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Decrease Field jacket · L"}).click();
 await expect(page.getByText("Total $89.00",{exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Checkout",exact:true}).click();
 await page.getByRole("button",{name:"Place demo order"}).click();
 await expect(page.getByText(/Demo order confirmed: DEMO-/)).toBeVisible();
 await expect(page.getByText("Your bag is empty.")).toBeVisible();
 await page.reload();
 await expect(page.getByText(/Demo order confirmed: DEMO-/)).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
