# D5 Store — storefront

The 3D showroom here is the same build as `mohamedibrahim9b/D5-3D-Trial` (hall + shoes & bags section, 21 GLB products, basket, guide).
The only additions are `d5-config.js` (API base URL) and `d5-order.js` (server-side checkout + analytics), loaded from `showroom.html` after `commerce.js`.

Serve it over HTTP, not `file://`:

```bash
python3 -m http.server 8000
```
