# Publicar MIAUWFITS en Google Play (prueba interna)

La app de Android es la misma PWA empaquetada como **TWA** (Trusted Web Activity) con Bubblewrap. El APK solo abre
`https://miauwfits-gaby.pages.dev` en Chrome a pantalla completa, así que cada deploy en Cloudflare Pages actualiza la app sin subir
una versión nueva a Play.

Datos fijos (en `android/twa-manifest.json`):

| Campo | Valor |
| --- | --- |
| Paquete | `cl.miauwfits.app` (no se puede cambiar después de publicar) |
| Sitio | `miauwfits-gaby.pages.dev` |
| Android mínimo | 9 (API 28) |
| Ubicación | delegada a Chrome (`locationDelegation`) |

## 1. Antes de empezar

1. La PWA tiene que estar publicada y funcionando en `https://miauwfits-gaby.pages.dev` (push a `main`).
2. Cuenta de desarrollador de Google Play: https://play.google.com/console (USD 25, pago único). Se puede crear como cuenta personal.
3. En el PC: Node 20 o más nuevo. Bubblewrap descarga solo el JDK 17 y el SDK de Android la primera vez.

## 2. Generar el paquete (.aab)

En PowerShell, dentro del repo:

```powershell
npm.cmd install -g @bubblewrap/cli
cd android
bubblewrap build
```

- La primera vez pregunta si instala JDK y Android SDK: responde que sí.
- Si no existe `miauwfits-upload.keystore`, lo crea y pide dos contraseñas. **Guárdalas en un gestor de contraseñas** y respalda el
  archivo `.keystore` fuera del repo (está en `.gitignore`). Sin él no se pueden subir actualizaciones del APK.
- Resultado: `app-release-bundle.aab` (para Play) y `app-release-signed.apk` (para instalar a mano y probar).

Si `bubblewrap build` dice que el manifiesto cambió, corre `bubblewrap update` y luego `bubblewrap build`.

## 3. Subirlo a Play Console (prueba interna)

1. **Crear app** → nombre "MIAUWFITS", idioma Español (Latinoamérica), App, Gratis.
2. Completa lo mínimo del panel:
   - **Política de privacidad**: `https://miauwfits-gaby.pages.dev/privacidad.html`
   - **Seguridad de los datos**: no recopila ni comparte datos (todo queda en el teléfono; la ubicación aproximada solo se usa para
     pedir el clima a Open-Meteo y no se guarda en ningún servidor propio).
   - **Público objetivo**: 18 años o más. **Anuncios**: no.
3. **Pruebas → Prueba interna → Crear versión**: sube `app-release-bundle.aab`. Acepta **Firma de apps de Play**.
4. **Testers**: crea una lista con el correo de Google de Martin, guarda y copia el **enlace para unirse**.

## 4. Quitar la barra del navegador (Digital Asset Links)

Sin este paso la app abre con una barra de dirección arriba.

1. En Play Console: **Configuración → Integridad de la app → Firma de apps** → copia la huella **SHA-256** del
   *certificado de la clave de firma de apps*.
2. Copia `android/assetlinks.template.json` a `public/.well-known/assetlinks.json` y reemplaza
   `PEGA_AQUI_LA_HUELLA_SHA256_DE_PLAY_CONSOLE` por esa huella (formato `AB:CD:...`).
   Si también vas a instalar el `app-release-signed.apk` a mano, agrega como segunda huella la del keystore local
   (`bubblewrap fingerprint list`).
3. Push a `main` y revisa que abra: `https://miauwfits-gaby.pages.dev/.well-known/assetlinks.json`.
4. Comprueba con https://developers.google.com/digital-asset-links/tools/generator (sitio + paquete + huella).

## 5. Instalar (Martin)

1. Abre el enlace de prueba interna en el Android con la misma cuenta de Google y acepta ser tester.
2. Instala MIAUWFITS desde Play Store. Criterio de listo de la Fase 7: **Martin la instala desde Play Store**.

## Actualizar

- Cambios de la app (pantallas, lógica): basta con push a `main`; la TWA carga la versión nueva.
- Cambios del paquete (ícono, nombre, colores, versión mínima): sube `appVersionCode` en `android/twa-manifest.json`,
  `bubblewrap update`, `bubblewrap build` y sube el nuevo `.aab`.
