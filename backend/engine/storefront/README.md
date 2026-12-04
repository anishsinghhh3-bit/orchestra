# Clothing storefront

Run `npm install` and `npm run dev`. The shop starts in demo checkout mode. Sample photographs load from Unsplash. Bag contents and the most recent receipt are saved in the shopper's browser.

For pay-on-delivery orders, apply `supabase/migrations/001_shop_orders.sql` to your own Supabase project. Configure `SHOP_SUPABASE_URL`, `SHOP_SUPABASE_SECRET_KEY` and `SHOP_ACCEPT_ORDERS=true` on the Next.js server. Use a server-only Supabase secret with access to the orders table. View incoming orders in that private table. Set your actual catalogue and delivery terms before accepting orders. The sample prices are USD. Card payments require a payment provider.

The product list is embedded in `public/shop.html` and mirrored in `src/catalog.json` for server-side validation. Keep both copies aligned when editing the collection. The API calculates totals using the server catalogue.

Run `npm test`, `npm run build`, `npx playwright install chromium`, then `npm run test:e2e` in demo mode.
