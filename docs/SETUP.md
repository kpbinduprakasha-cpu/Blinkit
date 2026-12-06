# Setup guide

From zero to a running Tezly on your computer.

## What you need

| Tool | Version | Check with |
|---|---|---|
| Node.js | 20 or newer (built on 24) | `node --version` |
| npm | comes with Node | `npm --version` |
| A Supabase account | optional for local demo; free tier for full app | <https://supabase.com> |
| An Anthropic API key | *optional*, for the AI features | <https://console.anthropic.com> |

No Docker is needed: the database is hosted by Supabase.

## Steps

### 1. Install dependencies

```bash
cd tezly            # the project folder
npm install
```

If npm says some packages have install scripts awaiting approval, run:

```bash
npm approve-scripts onnxruntime-node sharp protobufjs
npm rebuild onnxruntime-node sharp
```

(`onnxruntime-node` runs the local embedding model used for semantic search.)

### 2. Set up the database (optional for local demo)

Without Supabase credentials, the app starts in local demo mode with sample locations, products and cart pricing.
Sign-in, saved addresses and checkout need a Supabase project. To enable them, follow **[docs/DATABASE.md](DATABASE.md)**
steps 1–7: create the project, fill in `.env.local`, run the three SQL migrations, `npm run db:seed`, enable email codes,
then `npm run check:setup`.

Product cards show a real photo when a matching image exists; otherwise, they use a locally rendered illustration.
Add a `.webp`, `.png`, `.jpg` or `.jpeg` file under `public/products/` whose filename matches the product name slug
(for example, `Toned Milk` uses `public/products/toned-milk.webp`). Restart `npm run dev` after adding photos.
To fetch openly licensed generic product photos matched to catalog names from Openverse, run `npm run images:fetch`.
Photo credits and license links are saved in `public/products/credits.json` and displayed with the image. Generic photos
may not show the fictional brand packaging in the sample catalog. If Openverse rate-limits a run, wait for the cooldown,
then resume from the last printed product number (for example, `npm run images:fetch -- --start=83`). Existing photos
are kept.

### 3. (Optional) Turn on AI

Add your key to `.env.local`:

```
ANTHROPIC_API_KEY=sk-ant-...
```

This enables:
- **AI search**: try "healthy breakfast under ₹300" in the search box
- **Shopping assistant**: the ✨ button at the bottom right
- **Order support**: "Need help with this order?" on an order page
- **Smarter substitutes**: for out-of-stock items in the cart

The model is **Claude Opus 5.5** (`claude-opus-5-5`); change it with `AI_MODEL=` in `.env.local`.
Without a key the shop still works: search falls back to keyword + semantic search, substitutes come
from the same category, and the AI buttons are hidden.

### 4. Run it

```bash
npm run dev
```

Open <http://localhost:3000>.

### 5. Try the whole flow

1. **Pick a location**: the picker opens automatically. Choose *Gachibowli* (or allow GPS if you're in Hyderabad). Preset locations work in local demo mode.
2. **Browse**: the home page shows categories and shelves. The delivery time in the header comes from the nearest store.
3. **Search**: type `milk`, then try `snacks for movie night`.
4. **Cart**: add items, then open **My Cart**. The bill is priced by the server: delivery, handling, small-cart and surge fees, tip and donation.
5. **Log in** *(Supabase required)*: Account → enter your email → type the 6-digit code from the email.
6. **Checkout** *(Supabase required)*: add an address (choose an area), continue, pick a payment method, Pay. The payment is simulated.
   - If the address is served by a different store, items that store lacks are dropped and you're asked to accept the updated cart.
   - "Simulate a failed payment" shows the failure path.
7. **Track**: the order page updates on its own: placed → confirmed → packing → on the way → arrived → delivered.
   Each stage takes `ORDER_SIM_SECONDS` (default 30 s). You can cancel until it's packed.
8. **AI** (with a key): ask the assistant "ingredients for paneer butter masala for 4" and watch it fill the cart. On a delivered order, tell support "the curd was missing".

## Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app at localhost:3000 |
| `npm run build && npm start` | Production build and server |
| `npm test` | Unit tests: pricing, order simulation, LangGraph agent loop (no API key needed) |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run db:seed` | (Re)create demo data incl. embeddings; **deletes all orders** |
| `npm run db:seed:fast` | Same, without embeddings |
| `npm run images:fetch` | Fetch openly licensed product-type photos from Openverse |
| `npm run check:setup` | Diagnose env, schema, seed data, security rules, AI key |
| `GET /api/health` | Same idea while the app runs: DB reachable, product count, AI on/off |

## Free deployment

For a personal/demo deployment, use Vercel's Hobby plan with the project's GitHub repository.
Check the current Vercel plan terms and usage limits before using it for a commercial service.

### Deploy the demo

1. Push the project to a GitHub repository. Do not upload `.env.local`; it is git-ignored.
2. Sign in at <https://vercel.com>, choose **Add New → Project**, and import that repository.
3. Keep the detected **Next.js** framework and default build settings, then click **Deploy**.
4. Open the Vercel URL. Without Supabase credentials the app runs in demo mode; sign-in and
   persistent checkout require a Supabase project.

### Enable login and checkout

1. Create a Supabase project on its free tier and follow [DATABASE.md](DATABASE.md) to apply the
   migrations and seed the catalog.
2. In Vercel, open **Project → Settings → Environment Variables** and add these for Production
   (and Preview too, if you want previews connected to that database):

   | Variable | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable/anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret/service-role key |

   Keep the service-role key server-only; never prefix it with `NEXT_PUBLIC_` or commit it.
3. In Supabase **Authentication → URL Configuration**, set **Site URL** to your deployed Vercel URL.
4. Redeploy from Vercel so the new environment variables take effect.
5. To enable the optional AI features, also add `ANTHROPIC_API_KEY`. `AI_MODEL` and
   `ORDER_SIM_SECONDS` are optional.

Vercel automatically builds each push to the connected production branch and creates preview
deployments for other branches. The first semantic search after a serverless cold start may be
slower because the embedding model is downloaded (~90 MB).

## Troubleshooting

| Symptom | Fix |
|---|---|
| Page says "Where should we deliver?" forever | No store serves that point. Pick a preset area. Run `npm run check:setup` to confirm stores exist. |
| Location, product browsing or cart pricing fails | Without Supabase, the app uses local demo mode. For the live database, fill in `.env.local` and restart `npm run dev`. |
| Search works but no "AI" answer | No `ANTHROPIC_API_KEY`, or the query is 1–2 words (those use fast keyword search on purpose). |
| Assistant says "AI is not configured" | Add `ANTHROPIC_API_KEY` and restart the dev server. |
| First search is slow | The embedding model is loading/downloading once; later searches are fast. |
| `Error: Cannot find module onnxruntime_binding.node` | Run `npm approve-scripts onnxruntime-node && npm rebuild onnxruntime-node`. |
| Checkout: "Some items changed at this store" | Expected: the new address is served by a store with different stock. Accept the updated cart. |
