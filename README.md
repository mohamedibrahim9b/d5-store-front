# D5 Store — Storefront + Dashboard

Two things live here:

- `store/` — the Babylon.js showroom taken from `D5-3D-Trial` (hall + shoes/bags section, 21 products, basket, guide) **unchanged**, plus one bridge file:
  - `store/d5-config.js` — the API base URL (one line to change).
  - `store/d5-order.js` — sends analytics events, syncs product price/stock from the database, and takes over the "تأكيد الطلب" submit so the order is created on the server. `commerce.js` itself is untouched.
  - `showroom.html` only gained two `<script>` tags at the end.
- `dashboard/` — React + Vite admin dashboard (Arabic RTL): login, overview, orders (status changes + assign to agent), agents, products, stats.

## Build

```bash
npm install
npm run build     # builds dashboard/ into store/dashboard/
```

Deploy on Render as a **Static Site**: build command `npm install && npm run build`, publish directory `store`.
Set `VITE_API_BASE_URL` (build-time) to the backend URL, or edit `store/d5-config.js` (`window.D5_API_BASE`).

- Store: `/`
- Dashboard: `/dashboard/`

## Local

```bash
npm run dev       # dashboard on :5173 (needs the API on :8080)
npx serve store   # the 3D store, served statically (not file://)
```
