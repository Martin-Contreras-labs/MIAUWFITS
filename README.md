<p align="center"><img src="public/icons/logo-512.png" width="140" alt="MIAUWFITS"></p>

# MIAUWFITS

Armario digital de uso personal: guarda tus prendas con foto, arma outfits tipo collage y recibe sugerencias según el clima, la ocasión, los colores y lo que has usado últimamente. Funciona sin internet y todos los datos quedan en el teléfono.

- **iPhone (iOS 16.4 o superior):** Safari → Compartir → "Agregar a inicio".
- **Android (Chrome):** menú ⋮ → "Instalar app".

URL: https://miauwfits.pages.dev (Cloudflare Pages, ver abajo).

## Desarrollo

Requisitos: Node 20 o superior.

```bash
npm install
npm run dev          # http://localhost:1573 (también visible en tu red local)
npm test             # pruebas unitarias (Vitest)
npx playwright install chromium webkit   # solo la primera vez
npm run test:e2e     # pruebas de pantallas en Android (Pixel 7) e iPhone 14
npm run build        # revisa tipos y genera dist/
```

Para probar en tu teléfono durante el desarrollo, abre la URL de red que muestra `npm run dev`. La instalación como app y el modo sin internet solo funcionan sobre HTTPS, es decir, en la URL publicada.

## Publicar en Cloudflare Pages (gratis)

1. En https://dash.cloudflare.com → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Elige el repositorio `Martin-Contreras-labs/MIAUWFITS`, rama `main`.
3. Nombre del proyecto: `miauwfits` (eso da la URL `miauwfits.pages.dev`).
4. Framework preset: **None** (no VitePress) · Build command: `npm run build` · Output directory: `dist`.
5. En **Environment variables** agrega `NODE_VERSION` = `22`.
6. **Save and Deploy**. Cada push a `main` vuelve a publicar la app sola.

`public/_headers` evita que el service worker quede en caché. Cloudflare Pages redirige cualquier ruta a `index.html` cuando no existe `404.html`, así que las rutas (`/armario`, `/ajustes`…) funcionan al recargar.

## Documentación

- Arquitectura y decisiones: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Reglas para Claude Code: [`CLAUDE.md`](CLAUDE.md)
- Mockups: https://claude.ai/artifact/386B5hbs99CMzDs481RMEY

## Estado

- [x] Fase 0: arquitectura, logo y mockups
- [x] Fase 1: base PWA instalable, temas Rosado / Gris, 5 pestañas, bienvenida con instrucciones de instalación
- [x] Fase 2: armario (fotos, recorte automático, recorte propio, colores, etiquetas, búsqueda y filtros)
- [x] Fase 3: outfits (collage, favoritos, "Lo usé hoy")
- [x] Fase 4: clima (GPS + Open-Meteo o elección manual) y sugerencias variadas, con límite de repetición a elección
- [x] Fase 5: usuarios (Martin y Gaby) con armarios separados y cambio de contraseña
- [x] Fase 6: plan semanal con pronóstico
- [x] Fase 7: estadísticas, respaldo .zip, fondo y animaciones; publicada en Cloudflare Pages
- [ ] Play Store (prueba interna): pasos en [`docs/PUBLICAR-ANDROID.md`](docs/PUBLICAR-ANDROID.md)
