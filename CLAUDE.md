# CLAUDE.md — MIAUWFITS

Armario digital personal para Gaby: sugiere outfits unisex según clima, ocasión, frecuencia de uso y colores.
Lee `docs/ARCHITECTURE.md` antes de cualquier cambio: es la fuente de verdad.

## Stack fijo (no cambiar sin preguntar)

- PWA: TypeScript + React 19 + Vite + vite-plugin-pwa.
- Base local: IndexedDB con Dexie.js. Nada de backend ni nube.
- Estado: Zustand + `useLiveQuery`. Rutas: React Router.
- Recorte de fondo: @imgly/background-removal en un Web Worker.
- Collage: react-konva. Clima: Open-Meteo + Geolocation API.
- Tests: Vitest (dominio) y Playwright (pantallas, perfil Pixel/Android).
- Android: TWA con Bubblewrap en `android/`. iPhone: PWA desde Safari.

## Reglas

- Idioma de la interfaz: solo español (Chile). Código y nombres en inglés.
- Capas: `src/domain` es TypeScript puro (no importa React, Dexie ni APIs del navegador).
- Listas de etiquetas fijas en `src/domain/models/tags.ts`; no permitir etiquetas creadas por la usuaria.
- Tema por defecto Rosado pastel; Gris oscuro opcional. Colores solo vía variables de `src/ui/theme/tokens.css`.
- Las fotos de prendas nunca se tiñen con el tema.
- Diseño mobile-first para iPhone: `env(safe-area-inset-*)`, botones ≥44 px, contraste WCAG AA.
- Fuentes (Quicksand, Inter) empaquetadas localmente para funcionar offline.
- Imágenes: WebP 1024 px + miniatura 256 px. Lista del armario virtualizada.
- Sin internet: clima manual Calor (>24 °C) / Templado (15–24 °C) / Frío (<15 °C).
- No repetir outfits en 5 días (configurable 4–5).
- Pedir `navigator.storage.persist()` al iniciar.

## Estado y notas de implementación

- Fase 1 lista (rama `main`): PWA instalable, temas, barra de 5 pestañas, bienvenida, ajustes.
- Fase 2 lista: armario con Dexie, recorte automático (@imgly/background-removal, cargado bajo demanda), recorte propio, colores detectados, búsqueda, filtros, detalle, edición y archivado.
  - `useLiveQuery` propio en `src/data/useLiveQuery.ts` (sobre `liveQuery` de Dexie), sin dexie-react-hooks.
  - El recorte corre en el hilo principal con import dinámico; la primera vez descarga el modelo desde el CDN de IMG.LY (requiere internet una vez). Si falla, se ofrece subir un recorte propio o usar la foto tal cual.
  - En vez de lista virtualizada se usa `content-visibility: auto` en las tarjetas; probado fluido con 50 prendas. Si llega a cientos y se pone lento, cambiar a virtualización.
  - Familias de color: lila, celeste, rosado claro → pastel; beige y crema → neutro (ver `src/domain/colors.ts`).
- Distribución actual: PWA en iPhone y en Android. La TWA para Play Store queda para después.
- Soporte mínimo: iOS 16.4+ (Safari) y Chrome actualizado en Android.
- El tema se guarda en `localStorage` (`miauwfits.theme`), no en Dexie: así `index.html` lo aplica antes de pintar y no hay parpadeo. Dexie entra en la Fase 2.
- URL de producción: `miauwfits-gaby.pages.dev` (Cloudflare Pages, build `npm run build`, salida `dist`).

## Flujo de trabajo

- Por ahora se trabaja directo en `main` (decisión de Martin).
- Cada fase con tests: `npm test` y `npx playwright test` deben pasar antes de dar la fase por lista.
- Mockups de referencia: https://claude.ai/artifact/386B5hbs99CMzDs481RMEY
- Íconos y logo ya están en `public/icons/`.
