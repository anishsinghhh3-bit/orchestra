import {it,expect} from "vitest";
import catalog from "../src/catalog.json";
it("has unique products with sizes and prices in integer cents",()=>{
 expect(new Set(catalog.map(p=>p.id)).size).toBe(catalog.length);
 for(const p of catalog){expect(p.sizes.length).toBeGreaterThan(0);expect(Number.isInteger(p.price)&&p.price>0).toBe(true);}
});
