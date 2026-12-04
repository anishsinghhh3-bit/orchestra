import { NextResponse } from "next/server";
import catalog from "@/catalog.json";

export const dynamic = "force-dynamic";
const url = process.env.SHOP_SUPABASE_URL;
const key = process.env.SHOP_SUPABASE_SECRET_KEY;
const enabled = process.env.SHOP_ACCEPT_ORDERS === "true";
function error(message: string, status: number) { return NextResponse.json({error: message}, {status}); }

export function GET() {
  if (enabled && (!url || !key)) return error("Checkout is temporarily unavailable", 503);
  return NextResponse.json({live: enabled}, {headers: {"Cache-Control":"no-store"}});
}

export async function POST(request: Request) {
  if (!enabled || !url || !key) return error("Live orders are disabled", 503);
  let body;
  try { body = await request.json(); } catch { return error("Invalid request", 400); }
  if (!body || typeof body.id !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(body.id)
    || !Array.isArray(body.items) || !body.items.length || body.items.length > 32
    || typeof body.recipient !== "string" || !body.recipient.trim() || body.recipient.length > 100
    || typeof body.address !== "string" || !body.address.trim() || body.address.length > 500) return error("Invalid order", 400);
  const items = [], seen = new Set<string>();
  let total = 0;
  for (const x of body.items) {
    const p = catalog.find(p => p.id === x?.id);
    if (!p || !p.sizes.includes(x.size) || !Number.isInteger(x.qty) || x.qty < 1 || x.qty > 20 || seen.has(p.id+"/"+x.size)) return error("Invalid item", 400);
    seen.add(p.id+"/"+x.size);
    items.push({product:p.id, size:x.size, quantity:x.qty, unit_cents:p.price});
    total += p.price*x.qty;
  }
  try {
    const result = await fetch(url.replace(/\/$/, "") + "/rest/v1/shop_orders?on_conflict=id", {
      method:"POST", headers:{"Content-Type":"application/json", apikey:key, ...(key.startsWith("eyJ")?{Authorization:"Bearer "+key}:{}), Prefer:"resolution=ignore-duplicates,return=minimal"},
      body:JSON.stringify({id:body.id,items,total_cents:total,delivery:{recipient:body.recipient.trim(),address:body.address.trim()}}),
      signal:AbortSignal.timeout(12000)
    });
    if (!result.ok) return error("Order storage unavailable",503);
    return NextResponse.json({reference:body.id},{status:201});
  } catch { return error("Order storage unavailable",503); }
}
