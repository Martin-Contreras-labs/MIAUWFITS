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
- Repetir outfits es a elección: sin límite por defecto, o de 2 a 14 días en Ajustes. Siempre se intenta variar.
- Pedir `navigator.storage.persist()` al iniciar.

## Estado y notas de implementación

- Fase 1 lista (rama `main`): PWA instalable, temas, barra de 5 pestañas, bienvenida, ajustes.
- Fase 2 lista: armario con Dexie, recorte automático (@imgly/background-removal, cargado bajo demanda), recorte propio, colores detectados, búsqueda, filtros, detalle, edición y archivado.
  - `useLiveQuery` propio en `src/data/useLiveQuery.ts` (sobre `liveQuery` de Dexie), sin dexie-react-hooks.
  - El recorte corre en el hilo principal con import dinámico; la primera vez descarga el modelo desde el CDN de IMG.LY (requiere internet una vez). Si falla, se ofrece subir un recorte propio o usar la foto tal cual.
  - En vez de lista virtualizada se usa `content-visibility: auto` en las tarjetas; probado fluido con 50 prendas. Si llega a cientos y se pone lento, cambiar a virtualización.
  - Familias de color: lila, celeste, rosado claro → pastel; beige y crema → neutro (ver `src/domain/colors.ts`).
- Fase 4 lista: clima (GPS + Open-Meteo, caché de 3 h en `weatherCache`, elección manual del día en `settings`) y motor de sugerencias en `src/domain/engine/` (filter, rules, colorHarmony, score, suggest).
  - Clima del día = 0,35·mín + 0,65·máx, con los umbrales Calor/Templado/Frío.
  - Abrigo obligatorio solo con frío; con lluvia ≥ 50 % basta calzado o abrigo apto para lluvia.
  - "Máximo dos colores intensos" cuenta colores distintos (tonos a ≤15° son el mismo): un look rojo entero pasa.
  - Sin repetir: la base (superior + inferior, o enterizo) no vuelve antes de N días si se eligió un límite en Ajustes (`suggest.repeatWindow`; 0 = sin límite). Para no explotar combinaciones, entran las mejores 14 superiores, 12 inferiores, 8 calzados y 6 abrigos.
  - Aprendizaje: "Guardar" (+1), "Lo usé hoy" (+0,5) y "Descartar" (−1) sobre claves `color:<familias>` y `style:<estilo>`, en `settings`.
  - En el Playwright de este sandbox, WebKit de Linux falla al guardar Blobs en IndexedDB (también en la Fase 2 sin cambios); el perfil Android pasa completo. Verificar iPhone en un Mac o en el teléfono.
- Fase 5 lista (agregada después del plan original; Semana pasa a ser la 6 y Publicación la 7): usuarios locales.
  - Tabla `users` (Dexie versión 2), PBKDF2-SHA256 con WebCrypto en `src/data/auth/password.ts`. Cuentas iniciales Martin (id 1) y Gaby (id 2) creadas por `ensureDefaultUsers()`; en el código solo están sal y hash, porque el repo es público.
  - Sesión = id en `localStorage` (`miauwfits.session`). `RequireUser` protege todas las rutas salvo `/bienvenida` e `/ingresar`. Cerrar sesión en Ajustes.
  - Armarios separados (Dexie versión 3): `garments`, `images`, `outfits` y `wearLog` llevan `userId`; los repositorios filtran con `requireUserId()` de `src/data/session.ts`. Lo creado antes de los usuarios pasó a Gaby (id 2). Ajustes de sugerencias con prefijo `u<id>:` en `settings`; la ubicación y la caché del clima son del teléfono. El tema se recuerda por usuario (`miauwfits.theme.u<id>`).
  - Es un candado de uso personal, no seguridad real: todo vive en el teléfono.
  - `crypto.subtle` no existe en http no seguro (p. ej. `http://192.168.x.x:1573` desde el celular): `hashPassword` usa `@noble/hashes` (mismo PBKDF2) como respaldo. El ingreso muestra un aviso si algo falla.
  - En los tests e2e la sesión se fija con `localStorage.setItem('miauwfits.session', '2')`.
- Fase 6 lista: plan semanal.
  - Motor en `src/domain/engine/planWeek.ts`: días fijados primero; el resto no repite prenda principal en la semana (si no alcanza, la repite y marca `repeatedMain`) y respeta el límite de días si se eligió uno.
  - Variedad en `src/domain/engine/variety.ts`: toda prenda usada en días cercanos resta puntaje. Con `borrow`, entran prendas que casi calzan (`nearMatch`: falla solo el clima o solo la ocasión, y por un paso) con un costo menor que repetir la de ayer. Nunca relaja temporada ni las reglas de sentido. La tarjeta avisa "Para variar: …".
  - Tabla `weekPlans` (Dexie v4) por usuario. La semana son los próximos 7 días (hoy + 6), no lunes a domingo, porque es lo que cubre el pronóstico.
  - La pantalla completa sola los días vacíos o con prendas archivadas. "Regenerar semana" no toca los fijados; "Cambiar" ajusta ocasión y clima de un día.
  - En Hoy, el outfit planificado para hoy aparece primero ("De tu plan") y lo planificado para los próximos días cuenta para no repetir.
- Fase 7 (código) lista: estadísticas, respaldo .zip y cuenta.
  - Estadísticas en `src/domain/stats.ts` (más y menos usadas, familias y colores, categorías). Solo prendas no archivadas.
- Sin precio (pedido de Gaby): se quitó del formulario, la ficha y Estadísticas. `Garment.price` queda opcional solo por datos antiguos.
- "Nueva prenda" guarda cada paso (fotos y formulario) en `settings` (`u<id>:garment.pending`, ver `src/data/repositories/garmentDraft.ts`). Si Gaby sale al menú, cambia de app o se cierra, la retoma; el Armario muestra "Tienes una prenda a medias". Se borra al guardar o con "Empezar de nuevo".
  - Respaldo con fflate: `miauwfits.json` + `images/<id>.webp`. Formato en `src/domain/backup.ts` (`BACKUP_FORMAT = 1`). Importar **reemplaza** el armario del usuario con sesión y remapea todos los ids; sirve para pasar el armario a otra cuenta o teléfono. En iPhone se ofrece compartir ("Guardar en Archivos"); si no, descarga.
  - Ajustes › Cuenta: cambiar contraseña (mín. 4 caracteres) y cerrar sesión.
  - Play Store: `android/twa-manifest.json` (paquete `cl.miauwfits.app`), `android/assetlinks.template.json`, guía paso a paso en `docs/PUBLICAR-ANDROID.md`, política en `public/privacidad.html`. Falta lo que requiere a Martin: cuenta de Play (USD 25), keystore, subir el .aab y la huella en `public/.well-known/assetlinks.json`.
- Fondo: cuadro abstracto aportado por Gaby, recoloreado a los tonos de cada tema (`public/backgrounds/fondo-rosa.webp` y `fondo-gris.webp`, ~10 KB c/u), en `body::before` fijo vía `--bg-art` de `tokens.css`. Si se cambia la paleta, regenerar las imágenes con el mismo método (k-means de manchas + tonos del tema).
- Avisos de actualización: `public/sw-updates.js` (importado por el service worker) muestra la notificación si la app no está en pantalla; si está abierta aparece `UpdateBanner`. `src/pwa/updates.ts` busca versiones al salir, al volver y cada hora, y en Android instalado con periodic sync. Sin servidor no hay push: con la app cerrada en iPhone no se detecta hasta abrirla. Lo que corre en `activate` lleva tope de 2 s, porque si se cuelga la app no abre.
- Animaciones en `src/ui/motion.css` (botones, hojas, tarjetas, cambio de vista). Siempre `animation-fill-mode: backwards` y la vista entra solo con opacidad: un transform o una animación que queda aplicada vuelve al contenedor bloque contenedor/contexto de apilamiento y la barra de pestañas tapa las hojas. Respeta "Reducir movimiento".
- Distribución actual: PWA en iPhone y en Android. La TWA para Play Store queda para después.
- Soporte mínimo: iOS 16.4+ (Safari) y Chrome actualizado en Android.
- El tema se guarda en `localStorage` (`miauwfits.theme`), no en Dexie: así `index.html` lo aplica antes de pintar y no hay parpadeo. Dexie entra en la Fase 2.
- URL de producción: `miauwfits.pages.dev` (Cloudflare Pages, build `npm run build`, salida `dist`).

## Flujo de trabajo

- Por ahora se trabaja directo en `main` (decisión de Martin).
- Cada fase con tests: `npm test` y `npx playwright test` deben pasar antes de dar la fase por lista.
- Mockups de referencia: https://claude.ai/artifact/386B5hbs99CMzDs481RMEY
- Íconos y logo ya están en `public/icons/`.
