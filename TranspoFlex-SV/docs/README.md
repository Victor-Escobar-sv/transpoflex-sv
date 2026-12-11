# TranspoFlex SV — MVP «Muévete a tu manera»

Plataforma web (HTML, CSS y JavaScript) para solicitar transporte de **pasajeros** o **carga**, solo de ida, en El Salvador.

## Estado de las funciones
| Función | Estado |
|---|---|
| Landing, navegación, diseño responsive, animaciones | Lista (revisar en tu navegador) |
| Búsqueda de lugares, mapa, ruta, distancia y tiempo | Lista; requiere Internet. No probada desde el entorno de desarrollo |
| Cotización por vehículo (tarifas de demostración) | Lista |
| Registro en Google Sheets | Requiere configurar Apps Script (`docs/GUIA_INSTALACION.md`). No probada aún |
| WhatsApp con mensaje preparado | Lista (se abre tras un registro exitoso) |
| Panel administrativo | Se usa Google Sheets como panel privado (sin login inseguro en la web) |
| Medición de embudo AARRR | Eventos en `window.dataLayer`; falta conectar GA4 si se desea |

## Abrir y probar localmente
1. Extrae `TranspoFlex-SV-MVP.zip`.
2. Recomendado: en la carpeta ejecuta `python -m http.server 8000` y abre `http://localhost:8000`. (Doble clic en `index.html` también abre la interfaz, pero un servidor local es más fiel a la versión publicada.)
3. Se necesita Internet para mapas, búsqueda, rutas, fuentes y Apps Script.

## Servicios externos (sin costo, sin API key)
- **Mapa:** Leaflet 1.9.4 (incluido en `assets/vendor`) + mosaicos de OpenStreetMap.
- **Búsqueda:** Photon (photon.komoot.io), limitada a El Salvador.
- **Rutas:** servidor público de demostración OSRM. Distancia y tiempo por carretera para automóvil.
Son servicios gratuitos de uso razonable, sin garantía de disponibilidad: adecuados para un MVP académico, no para producción con mucho tráfico. Se eligieron en lugar de Google Maps porque Google exige cuenta de facturación con tarjeta y una API key visible en el navegador.

## Configuración
- `js/config.js`: URL de Apps Script, WhatsApp, servicios de mapas y **tarifas de demostración** (`base` + `perKm`).
- Imágenes: `assets/images/*.svg` son ilustraciones propias. Para usar fotografías reales con licencia, reemplaza la ruta `img` en `js/config.js`.

## Publicar (Netlify o GitHub Pages)
- **Netlify:** app.netlify.com → «Add new site» → «Deploy manually» → arrastra la carpeta (la que contiene `index.html`).
- **GitHub Pages:** sube los archivos a un repositorio → Settings → Pages → rama `main`, carpeta `/root`.
Después, realiza una solicitud real de prueba desde la URL publicada y verifica la fila en Sheets.
