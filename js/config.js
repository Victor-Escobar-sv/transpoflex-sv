/* Configuración central de TranspoFlex SV. No contiene secretos. */
window.TFX_CONFIG = {
  // Pega aquí la URL de tu Apps Script desplegado (termina en /exec). Ver docs/GUIA_INSTALACION.md
  APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbxwUcex7guBbr9DHWIG5m_OWrqBxzY8NQTgHgEtNSV6H2PsrddlLcGhLNyUoZL-wao/exec",
  WHATSAPP: "50372126285",
  CURRENCY: "$",
  DEBUG: false, // true = muestra eventos de embudo (AARRR) en la consola
  MAPS: { // OpenStreetMap + Photon (búsqueda) + OSRM (rutas). Sin API key ni facturación.
    center: [13.70, -89.20],
    bbox: "-90.13,13.15,-87.68,14.45", // El Salvador
    geocoder: "https://photon.komoot.io/api/",
    router: "https://router.project-osrm.org/route/v1/driving",
    tiles: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
  },
  /* TARIFAS DE DEMOSTRACIÓN (estimación académica, no son precios oficiales).
     Precio = base + km × perKm. Si cambias "name", actualiza VEHICULOS en Code.gs. */
  VEHICLES: {
    pasajeros: [
      { id: "microbus", name: "Microbús", cap: "Hasta 12 pasajeros", max: 12, img: "assets/images/microbus.svg", desc: "Para familias y grupos pequeños.", base: 15, perKm: 0.90 },
      { id: "minibus", name: "Minibús", cap: "Hasta 25 pasajeros", max: 25, img: "assets/images/minibus.svg", desc: "Excursiones, eventos y grupos grandes.", base: 25, perKm: 1.30 }
    ],
    carga: [
      { id: "pickup", name: "Pickup", cap: "Carga ligera (aprox. 1 t)", img: "assets/images/pickup.svg", desc: "Cajas, electrodomésticos, mudanzas pequeñas.", base: 12, perKm: 0.75 },
      { id: "camioncito", name: "Camioncito", cap: "Carga mediana (aprox. 3 t)", img: "assets/images/camioncito.svg", desc: "Muebles, mudanzas y mercancía.", base: 22, perKm: 1.10 }
    ]
  }
};
