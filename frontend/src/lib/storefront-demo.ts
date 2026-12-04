export type DemoProduct = {
  id: string;
  name: string;
  colour: string;
  price: number;
  sizes: string[];
  image: string;
};

type DemoTheme = Pick<Record<string, string>, "background" | "foreground" | "surface" | "border">;
export type StorefrontDemo = { title: string; products: DemoProduct[]; version: number; theme: DemoTheme };

const DEFAULT_THEME: DemoTheme = {background: "#f6f3ec", foreground: "#22221f", surface: "#ffffff", border: "#d6d3d1"};

export const SAMPLE_DEMO: StorefrontDemo = {
  title: "Orcs",
  version: 1,
  theme: DEFAULT_THEME,
  products: [
    { id: "field-jacket", name: "Field jacket", colour: "Indigo", price: 8900, sizes: ["S", "M", "L", "XL"], image: "https://images.unsplash.com/photo-1544923246-77307dd654cb?auto=format&fit=crop&w=800&q=85" },
    { id: "everyday-tee", name: "Everyday tee", colour: "White", price: 3200, sizes: ["XS", "S", "M", "L", "XL"], image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=800&q=85" },
    { id: "studio-hoodie", name: "Studio hoodie", colour: "Heather gray", price: 6500, sizes: ["S", "M", "L", "XL"], image: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=800&q=85" },
  ],
};

const MAX_FRAGMENT_LENGTH = 7000;

function printable(value: unknown, limit: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= limit
    && !/[\u0000-\u001f\u007f-\u009f]/.test(value);
}

function productFrom(value: unknown): DemoProduct {
  if (!value || typeof value !== "object") throw new Error("Invalid product");
  const product = value as Record<string, unknown>;
  const {id, name, colour, sizes, price, image} = product;
  if (!printable(id, 60) || !/^[a-z0-9-]+$/.test(id) || !printable(name, 80)
    || !printable(colour, 36) || typeof price !== "number" || !Number.isInteger(price)
    || price < 1 || price > 10_000_000 || !Array.isArray(sizes) || !sizes.length || sizes.length > 12
    || !sizes.every(size => printable(size, 12)) || new Set(sizes).size !== sizes.length
    || typeof image !== "string" || image.length > 240) throw new Error("Invalid product");
  const photo = new URL(image);
  if (photo.origin !== "https://images.unsplash.com" || photo.username || photo.password
    || !/^\/photo-[a-z0-9-]+$/.test(photo.pathname)) throw new Error("Invalid photo");
  photo.search = "?auto=format&fit=crop&w=800&q=85";
  photo.hash = "";
  return {id, name, colour, price, sizes, image: photo.toString()};
}

function demoFrom(value: unknown): StorefrontDemo {
  if (!value || typeof value !== "object") throw new Error("Invalid demo");
  const demo = value as Record<string, unknown>;
  if (!printable(demo.title, 120) || typeof demo.version !== "number" || !Number.isSafeInteger(demo.version)
    || demo.version < 1 || !Array.isArray(demo.products) || !demo.products.length || demo.products.length > 8) {
    throw new Error("Invalid demo");
  }
  const products = demo.products.map(productFrom);
  if (new Set(products.map(p => p.id)).size !== products.length) throw new Error("Duplicate product");
  const custom = (demo.theme && typeof demo.theme === "object") ? demo.theme as Record<string, unknown> : {};
  const theme = {...DEFAULT_THEME};
  for (const key of ["background", "foreground", "surface", "border"] as const) {
    const colour = custom[key];
    if (typeof colour === "string" && /^#[a-f0-9]{6}$/i.test(colour)) theme[key] = colour;
  }
  return {title: demo.title, version: demo.version, products, theme};
}

/** The URL fragment stays in the browser. It contains a catalog snapshot and no workspace credential. */
export function encodeDemo(title: string, catalog: string, version: number, theme?: Record<string, string>): string {
  const snapshot = demoFrom({title, products: JSON.parse(catalog), version, theme});
  const bytes = new TextEncoder().encode(JSON.stringify(snapshot));
  const base64 = btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(""));
  const token = base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  if (token.length > MAX_FRAGMENT_LENGTH) throw new Error("This catalog is too large for a snapshot link.");
  return "v1." + token;
}

export function decodeDemo(fragment: string): StorefrontDemo {
  if (!fragment.startsWith("v1.") || fragment.length > MAX_FRAGMENT_LENGTH + 3
    || !/^v1\.[A-Za-z0-9_-]+$/.test(fragment)) throw new Error("Invalid demo link");
  const payload = atob(fragment.slice(3).replace(/-/g, "+").replace(/_/g, "/"));
  return demoFrom(JSON.parse(new TextDecoder("utf-8", {fatal: true}).decode(Uint8Array.from(payload, byte => byte.charCodeAt(0)))));
}
