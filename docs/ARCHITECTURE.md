# MIAUWFITS — Arquitectura

> Fuente original y editable: [doc en Claude](https://claude.ai/artifact/RHyEpgbe7CywPjao24dy4W) · Mockups: [canvas de diseño](https://claude.ai/artifact/386B5hbs99CMzDs481RMEY)

## Resumen y decisiones

MIAUWFITS se construye como **una sola PWA** (app web instalable) que funciona offline con base de datos local. Gaby la instala gratis en su iPhone desde Safari; la misma app se empaqueta para Android y se publica en Play Store, donde Martin la prueba.

| Plataforma | Quién | Cómo se instala | Costo |
| --- | --- | --- | --- |
| iPhone | Gaby (usuaria principal) | Safari → Compartir → "Agregar a inicio" | Gratis |
| Android | Martin (tester) | Play Store, empaquetada como TWA (Trusted Web Activity) con Bubblewrap | USD 25 único por la cuenta de desarrollador de Google |

| Capa | Tecnología | Motivo |
| --- | --- | --- |
| Lenguaje | TypeScript | Tipos estrictos |
| UI | React 19 + Vite | Ecosistema amplio, build rápido |
| PWA / offline | vite-plugin-pwa (Workbox) | Service worker, caché de la app, instalable |
| Base local | IndexedDB con Dexie.js | Funciona igual en Safari iOS y Chrome Android; guarda fotos como Blob |
| Estado | Zustand + `useLiveQuery` de Dexie | UI reactiva a cambios en la base |
| Navegación | React Router | Rutas por pantalla |
| Recorte de fondo | @imgly/background-removal (WebAssembly, en el teléfono) | Automático y sin subir fotos a ningún servidor |
| Collage | react-konva | Arrastrar, escalar y rotar prendas |
| Clima | Open-Meteo + GPS del navegador | Sin API key; offline = elección manual |
| Pruebas | Vitest (lógica) + Playwright (pantallas) | Motor de sugerencias probado sin teléfono |
| Hosting | Cloudflare Pages (o Vercel) conectado a GitHub | Gratis, HTTPS (obligatorio para cámara, GPS y PWA), funciona con repo privado |

Riesgos conocidos en iPhone y cómo se cubren:

- Safari borra datos de sitios web sin uso por 7 días, pero **no** los de una PWA agregada al inicio. La app pide `navigator.storage.persist()` y muestra un aviso si Gaby la abre desde Safari sin instalar.
- Respaldo manual exportable (.zip con datos y fotos) para no depender solo del teléfono.
- La librería de recorte tiene licencia AGPL: válida para uso personal; habría que revisarla si la app se comercializa.

**Alcance v1:** prendas con foto recortada, etiquetas fijas, collage de outfits, sugerencias del día, planificación semanal y registro de uso. Solo en español. Fuera de alcance: IA generativa, nube, redes sociales.

## Funcionalidades

Cuatro objetos: **prenda**, **outfit** (collage de prendas), **plan semanal** y **registro de uso**. Todas las listas de etiquetas son fijas: solo Martin las amplía en el código (`src/domain/models/tags.ts`), para que los filtros nunca queden ambiguos.

| Dimensión | Valores fijos v1 | Dónde se usa |
| --- | --- | --- |
| Categoría | Parte superior, inferior, enterizo, abrigo, calzado, accesorio | Armado del outfit |
| Clima | Calor (>24 °C), templado (15–24 °C), frío (<15 °C); marca extra: apta para lluvia | Filtro, motor y elección manual offline |
| Ocasión | Casual, trabajo/estudio, formal, deporte, salida nocturna, casa | Filtro y motor |
| Estilo | Minimal, streetwear, clásico, sport, boho, oversize | Coherencia del outfit |
| Temporada | Primavera, verano, otoño, invierno (hemisferio sur) | Filtro rápido |
| Formalidad | Escala 1–5 | Que las piezas combinen en nivel |
| Paleta de colores | Color principal + secundario detectados de la foto; familia: neutro, cálido, frío, pastel, tierra | Combinaciones armónicas |
| Estampado | Liso, estampado | Máximo una pieza estampada por outfit |
| Frecuencia de uso | Calculada: veces usada, último uso, días sin usar | Rotar prendas y no repetir |
| Datos de compra | Talla y marca (opcionales) | Ficha de la prenda |

**Unisex:** no se clasifica por género; las categorías son por función de la prenda y los estilos por estética.

Funciones v1:

- [ ] Agregar prenda con foto (cámara o galería) y **recorte automático del fondo** en el teléfono
- [ ] Vista previa del recorte con dos botones: "Me gusta" o "Subir mi propia imagen ya recortada" (PNG con transparencia)
- [ ] Detección del color principal y secundario sobre la prenda ya recortada
- [ ] Armario con búsqueda, filtros combinables y lista virtualizada (cientos de prendas)
- [ ] Editor de outfit tipo collage: arrastrar, escalar, rotar y ordenar capas
- [ ] "Sugiéreme un outfit" según clima de hoy (GPS + Open-Meteo) y ocasión; sin internet, elegir Calor / Templado / Frío
- [x] Repetir outfits a elección: sin límite (por defecto) o de 2 a 14 días
- [x] Aviso cuando la app se actualiza: notificación si está fuera de pantalla, mensaje si está abierta
- [ ] Planificación semanal: un outfit por día con el pronóstico de 7 días, editable
- [ ] Marcar "Lo usé hoy" y calendario de uso
- [ ] Favoritos y estadísticas (más y menos usadas, colores del armario)
- [ ] Tema Rosado pastel por defecto y Gris oscuro opcional
- [ ] Exportar e importar respaldo (.zip)

## Arquitectura en capas

![Arquitectura](arquitectura.png)

Arquitectura limpia con flujo de datos unidireccional: las páginas solo muestran estado y envían eventos, la lógica vive en el dominio y los datos nunca salen del teléfono. Las dependencias van hacia abajo: el dominio no conoce React ni Dexie, así el motor se prueba con tests unitarios. El clima es la única pieza que usa internet, y la app sigue funcionando sin él.

```
Distribución   iPhone (PWA desde Safari)  |  Android (TWA en Play Store)
                         │ HTTPS
Presentación   Páginas React · Hooks/estado (Zustand + useLiveQuery) · Tema y collage
                         │ llama casos de uso
Dominio        Casos de uso · Motor de sugerencias · Modelos y etiquetas fijas
                         │ usa repositorios
Datos          IndexedDB (Dexie) · Recorte WASM · Service worker · Clima (GPS + Open-Meteo)
```

## Modelo de datos local

Una base IndexedDB (`miauwfits`) manejada con Dexie, con 8 tablas. Como las etiquetas son listas fijas, se guardan como arreglos con índice múltiple: no hace falta tabla de etiquetas.

| Tabla | Campos principales | Notas |
| --- | --- | --- |
| `garments` | id, name, category, climates[], occasions[], styles[], seasons[], formality (1–5), warmth (1–5), rainProof, pattern, primaryColor, secondaryColor, colorFamily, size?, brand?, price?, imageId, thumbId, createdAt, archived | Índices en category y en cada arreglo de etiquetas |
| `images` | id, blob, kind (ORIGINAL, CUTOUT, USER_CUTOUT, THUMB), width, height | WebP: 1024 px la imagen, 256 px la miniatura |
| `outfits` | id, name, items[{garmentId, x, y, scale, rotation, z}], occasion?, isFavorite, source (MANUAL, SUGGESTED), coverId?, createdAt | El collage guarda posición y capa de cada prenda |
| `weekPlans` | id, userId, date (único por usuario), garmentIds, occasion, climate (manual o null), locked, repeatedMain, reason | Un outfit por día y usuario. Reemplaza a `weekPlan` desde la versión 4 |
| `wearLog` | id, date, outfitId?, garmentIds[], tempC?, climate, occasion | Base de la frecuencia de uso |
| `weatherCache` | date, lat, lon (redondeados), tempMinC, tempMaxC, rainProb, code, fetchedAt | Pronóstico de 7 días |
| `settings` | key, value | Tema, límite de días sin repetir (0 = sin límite, 2–14), última ubicación |
| `users` | id, name, nameKey (único, minúsculas), passwordHash, salt, iterations, createdAt | Desde la versión 2 de la base. Contraseña con PBKDF2-SHA256 (210.000 iteraciones), nunca en texto |

```ts
export const db = new Dexie('miauwfits') as MiauwfitsDB;
db.version(1).stores({
  garments: '++id, category, *climates, *occasions, *styles, *seasons, colorFamily, archived',
  images: '++id, kind',
  outfits: '++id, isFavorite, occasion, createdAt',
  weekPlan: '&date, outfitId',
  wearLog: '++id, date, outfitId, *garmentIds',
  weatherCache: '&date',
  settings: '&key',
});
db.version(2).stores({ users: '++id, &nameKey' });
// v4: plan semanal por usuario.
// db.version(4).stores({ weekPlan: null, weekPlans: '++id, &[userId+date], userId, date' });
// v3: armarios separados. Lo anterior a los usuarios pasa a Gaby (id 2).
db.version(3).stores({
  garments: '++id, userId, [userId+archived], category, *climates, *occasions, *styles, *seasons, colorFamily, archived, createdAt',
  images: '++id, userId, kind',
  outfits: '++id, userId, isFavorite, occasion, createdAt',
  wearLog: '++id, userId, date, outfitId, *garmentIds',
});
```

La frecuencia de uso no se guarda: se calcula desde `wearLog` (veces usada, último uso). Con cientos de prendas, la grilla usa miniaturas y lista virtualizada.

## Motor de recomendación de outfits

Reglas y puntajes, 100 % local y sin IA. Vive en `src/domain/engine/` como funciones puras de TypeScript, probadas con Vitest.

1. **Contexto:** clima del día (Open-Meteo con GPS; sin internet, Gaby elige Calor, Templado o Frío), ocasión elegida y fecha.
2. **Filtro duro:** quita prendas archivadas, sin la ocasión, sin el clima o de otra temporada. Con probabilidad de lluvia ≥50 % exige calzado o abrigo apto para lluvia.
3. **Armado:** superior + inferior (o enterizo) + calzado; abrigo obligatorio si hace frío y opcional si llueve (basta calzado o abrigo apto para lluvia); 0–2 accesorios.
4. **Reglas de sentido** (si una falla, la combinación se descarta):
   - Formalidad: diferencia máxima de 1 punto entre piezas.
   - Máximo una pieza estampada.
   - Máximo dos colores saturados distintos que no sean neutros (tonos a ≤15° cuentan como uno).
   - Todas las piezas comparten al menos un estilo, o una es minimal o clásica (comodines).
5. **Puntaje** con la fórmula de abajo; devuelve los 5 mejores sin repetir la prenda principal.
6. **Sin repetir:** excluye outfits (y la misma combinación superior + inferior) usados o planificados dentro del límite elegido (2–14 días). Por defecto no hay límite.
7. **Aprendizaje simple:** "Me gusta" y "Lo usé" suben el peso de esas combinaciones de color y estilo; "Descartar" lo baja.

```
S = 0.30·clima + 0.25·ocasión + 0.20·armonía de color + 0.15·rotación + 0.10·estilo
```

- **Armonía de color** (en HSL): suma con neutros + un acento, tonos análogos (±30°), complementarios (180° ±20°) o tono sobre tono; resta con dos colores intensos que chocan.
- **Rotación:** sube con los días sin usar, para que aparezcan prendas olvidadas.
- **Variedad:** cada uso cercano de una prenda resta puntaje, también en pantalones y calzado. Si el filtro deja poca ropa, entran prendas que casi calzan (falla solo el clima o solo la ocasión, por un paso) y la tarjeta lo avisa.
- **Plan semanal:** corre el motor para cada día con el pronóstico de 7 días, sin repetir prenda principal si alcanza; se puede fijar un día y regenerar el resto.

## Temas de interfaz y logo

**Rosado pastel** es el tema por defecto; **Gris oscuro** es opcional (uso de Martin) y se activa en Ajustes. Variables CSS en `src/ui/theme/tokens.css`, cambiadas con `data-theme` en `<html>` y guardadas en `settings`.

| Variable CSS | Rosado pastel (defecto) | Gris oscuro |
| --- | --- | --- |
| `--color-primary` | #E8A0BF | #E0E0E0 |
| `--color-on-primary` | #4A1F33 | #121212 |
| `--color-primary-soft` | #FADADD | #3A3A3A |
| `--color-secondary` | #F4C2C2 | #BDBDBD |
| `--color-accent` | #C8A2C8 (lila) | #FFFFFF |
| `--color-bg` | #FFF5F7 | #121212 |
| `--color-surface` | #FFFFFF | #1E1E1E |
| `--color-surface-alt` | #FCE4EC | #2C2C2C |
| `--color-text` | #3D2B33 | #F5F5F5 |
| `--color-text-muted` | #8A6B78 | #A8A8A8 |
| `--color-border` | #E5B3C3 | #5C5C5C |
| `--color-danger` | #C0392B | #CF6679 |

- Contraste mínimo WCAG AA (4,5:1) en texto.
- Tipografía: Quicksand (títulos) e Inter (texto), empaquetadas en la app para funcionar offline.
- Las fotos de prendas nunca se tiñen con el tema.
- `theme-color` del manifiesto y barra de estado siguen el tema activo.
- **Logo:** `public/icons/logo.svg` — cara de la gata (atigrada, frente y hocico blancos, ojos verdes, nariz rosada). Íconos listos: `icon-192.png`, `icon-512.png`, `maskable-512.png`, `apple-touch-icon.png` (180), `favicon-48.png`.

## Pantallas y navegación

Barra inferior con 5 pestañas; diseño pensado primero para iPhone (zonas seguras, botones ≥44 px). Ver mockups en el canvas de diseño.

| Pantalla | Ruta | Acceso | Qué muestra |
| --- | --- | --- | --- |
| Hoy | `/` | Pestaña 1 | Clima, ocasión, outfits sugeridos, "Lo usé hoy" |
| Armario | `/armario` | Pestaña 2 | Grilla por categoría, búsqueda y filtros |
| Outfits | `/outfits` | Pestaña 3 | Collages guardados y favoritos |
| Semana | `/semana` | Pestaña 4 | Próximos 7 días (hoy + 6, lo que cubre el pronóstico) con clima; regenerar, fijar, otra idea o cambiar ocasión y clima por día |
| Estadísticas | `/estadisticas` | Pestaña 5 | Más y menos usadas, colores, categorías |
| Agregar prenda | `/prenda/nueva` | Botón + en Armario | Foto → recorte automático → aceptar o subir recorte propio → etiquetas |
| Detalle de prenda | `/prenda/:id` | Toque en prenda | Foto, etiquetas, talla, marca, veces usada |
| Editor de collage | `/outfit/:id/editar` | Outfits o "Guardar" en sugerencia | Lienzo con prendas arrastrables y bandeja inferior |
| Clima manual | Hoja inferior | Sin internet o al tocar el clima | Calor, Templado, Frío |
| Ajustes | `/ajustes` | Ícono superior | Tema, días sin repetir, ubicación, respaldo |
| Bienvenida | `/bienvenida` | Primera apertura | Logo, cómo instalar, permiso de ubicación |
| Ingresar | `/ingresar` | Sin sesión, después de la bienvenida | Nombre y contraseña; vuelve a la pantalla pedida |

## Estructura del proyecto

```
MIAUWFITS/
├─ CLAUDE.md
├─ docs/ARCHITECTURE.md
├─ public/icons/              # logo e íconos PWA
├─ src/
│  ├─ main.tsx, App.tsx
│  ├─ domain/
│  │  ├─ models/              # Garment, Outfit, WeekPlan, WearLog, tags.ts
│  │  ├─ engine/              # filter.ts, rules.ts, score.ts, colorHarmony.ts, planWeek.ts
│  │  └─ usecases/            # suggestOutfits, logWear, planWeek, getStats
│  ├─ data/
│  │  ├─ db.ts
│  │  ├─ repositories/
│  │  ├─ weather.ts
│  │  ├─ imaging/             # recorte (Web Worker), WebP, color dominante
│  │  └─ backup.ts
│  ├─ features/               # today/ closet/ garment/ outfits/ collage/ week/ stats/ settings/ welcome/
│  └─ ui/                     # theme/tokens.css, componentes base, TabBar
├─ tests/
└─ android/                   # twa-manifest.json de Bubblewrap
```

## Roadmap

| Fase | Entregable | Criterio de listo |
| --- | --- | --- |
| 1. Base | Vite + React + TS, PWA instalable, temas, barra de pestañas, deploy en Cloudflare Pages | Se instala en iPhone y Android y abre sin internet |
| 2. Armario | Agregar prenda, recorte automático con opción de recorte propio, color, etiquetas, filtros | 50 prendas cargadas y filtrables sin lentitud |
| 3. Outfits | Editor de collage, favoritos, "Lo usé hoy" | Historial de uso visible por prenda |
| 4. Sugerencias | Clima (GPS + manual) y motor con reglas | Tests del motor en verde |
| 5. Usuarios | Tabla `users`, pantalla de ingreso, cerrar sesión en Ajustes; cuentas Martin y Gaby con armarios separados | Sin sesión no se ve ninguna pantalla; la sesión sobrevive al recargar |
| 6. Semana | Plan semanal con pronóstico | 7 días variados, sin repetir prenda principal si alcanza |
| 7. Publicación | Estadísticas, respaldo .zip, cambiar contraseña, TWA en Play Store (prueba interna; pasos en `docs/PUBLICAR-ANDROID.md`) | Martin la instala desde Play Store |

## Decisiones tomadas

| # | Tema | Decisión |
| --- | --- | --- |
| 1 | "Play" | Google Play Store |
| 2 | Plataformas | PWA para iPhone (Gaby) y la misma app en Play Store para Android; pruebas en Android |
| 3 | Versión mínima | iOS 16.4+ y Android 9+ con Chrome actualizado |
| 4 | Distribución iPhone | PWA desde Safari, sin App Store |
| 5 | Clima | Internet (Open-Meteo); offline, elección manual Calor / Templado / Frío |
| 6 | Ubicación | GPS del teléfono |
| 7 | Código | Repositorio MIAUWFITS en GitHub |
| 8 | Volumen | Mucha ropa: miniaturas, WebP y lista virtualizada |
| 9 | Recorte | Automático; si no gusta, la usuaria sube su propia imagen recortada |
| 10 | Etiquetas | Listas fijas; solo Martin agrega valores en el código |
| 11 | Datos extra | Talla y marca (opcionales). El precio se quitó: no aportaba como filtro |
| 12 | Outfit | Collage libre |
| 13 | Repetición | A elección: sin límite por defecto, o de 2 a 14 días |
| 14 | Planificación | Plan semanal incluido |
| 15 | IA | No por ahora; reglas de combinación con sentido |
| 16 | Tema | Rosado por defecto; gris para uso de Martin |
| 17 | Logo | Cara de la gata de la foto, sin cuerpo ni fondo |
| 18 | Idioma | Solo español |
| 19 | Mockups | Sí, en el canvas de diseño |
| 20 | Usuarios | Solo nombre y contraseña, guardados en el teléfono. Cuentas iniciales Martin y Gaby. Cada cuenta tiene su propio armario, outfits, historial, ajustes de sugerencias y tema. Teléfonos distintos nunca comparten datos (no hay nube) |

Pendientes: nombre de la URL (p. ej. `miauwfits.pages.dev`), quién crea la cuenta de Google Play (USD 25), repo privado o público, versión de iOS del iPhone de Gaby.
