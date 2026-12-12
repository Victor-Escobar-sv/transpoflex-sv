/* Mapa (Leaflet + OSM), búsqueda de lugares en El Salvador (Geoapify Autocomplete; respaldo OpenStreetMap/Nominatim solo a petición del usuario) y ruta por carretera (OSRM). */
window.TFXMap = (() => {
  const C = window.TFX_CONFIG.MAPS, api = { state: { o: null, d: null, route: null }, status: "idle" };
  const pins = {}; let map, line;
  const emit = s => { api.status = s; document.dispatchEvent(new Event("route:change")); };
  const label = p => [...new Set([p.name, p.street && p.street + (p.housenumber ? " " + p.housenumber : ""),
    p.district || p.locality, p.city, p.county || p.state].filter(Boolean))].join(", ");

  /* ---- Búsqueda de lugares: parámetros y utilidades ---- */
  const MIN_CHARS = 3, DEBOUNCE_MS = 300, TIMEOUT_MS = 6000, FETCH_LIMIT = 10, SHOW_MAX = 8, CACHE_MAX = 60;
  // Geoapify Autocomplete (https://apidocs.geoapify.com/docs/geocoding/address-autocomplete/).
  // La clave viaja en el navegador: en https://myprojects.geoapify.com restríngela a tus dominios (Vercel y localhost).
  const GEO_URL = C.geoapifyUrl || "https://api.geoapify.com/v1/geocode/autocomplete";
  const GEO_KEY = C.geoapifyKey || "c9c343eeb401431f8182f74af066a34a";
  const BB = String(C.bbox).split(",").map(Number); // [minLon, minLat, maxLon, maxLat]
  // Respaldo: Nominatim (OSMF). Su política prohíbe autocompletar y limita a 1 petición/s para toda la app,
  // por eso solo se usa cuando la persona lo pide (clic/Enter) y con separación mínima entre peticiones.
  const ALT_URL = C.geocoderAlt || "https://nominatim.openstreetmap.org/search", ALT_GAP_MS = 1100;
  const NO_HITS = "Sin resultados en El Salvador. Prueba con colonia, municipio o un lugar conocido.";
  const cache = new Map(); let altLast = 0;
  const norm = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const ck = (src, q) => src + "|" + norm(q);
  const cacheSet = (key, v) => { cache.delete(key); cache.set(key, v); if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value); };
  // Geoapify ya filtra por país (filter=countrycode:sv); se vuelve a comprobar país y que las coordenadas sean válidas y estén en El Salvador.
  const isSV = p => String(p.country_code || p.countrycode || "").toLowerCase() === "sv";
  const validPt = (lat, lon) => isFinite(lat) && isFinite(lon) && lat >= BB[1] && lat <= BB[3] && lon >= BB[0] && lon <= BB[2];
  const geoLabel = p => (([p.address_line1, p.address_line2].filter(Boolean).join(", ")) || p.formatted || label(p)).replace(/,\s*El Salvador\s*$/i, "").trim();
  const uniq = list => { const seen = new Set(); return list.filter(i => { const k = norm(i.label); return !seen.has(k) && seen.add(k); }).slice(0, SHOW_MAX); };
  const altLabel = x => String(x.display_name || "").split(",").map(s => s.trim())
    .filter(s => s && !/^el salvador$/i.test(s) && !/^\d{4,5}$/.test(s)).slice(0, 4).join(", ");
  const errMsg = e => e.timeout ? "El servicio de búsqueda tardó demasiado en responder. Escribe de nuevo para reintentar."
    : navigator.onLine === false ? "Sin conexión a internet. Revisa tu red e inténtalo de nuevo."
    : e.status === 401 || e.status === 403 ? "El servicio de búsqueda rechazó la solicitud (clave no válida o sitio no autorizado). Avisa al administrador."
    : e.status === 429 ? "El servicio de búsqueda alcanzó su límite de uso. Espera unos segundos y escribe de nuevo."
    : "El servicio de búsqueda no respondió. Escribe de nuevo para reintentar.";

  // fetch con tiempo límite. "signal" externo = cancelación por nueva escritura (AbortError); el tiempo límite lanza {timeout:true}.
  async function getJSON(url, signal, ms) {
    const ctrl = new AbortController(); let timedOut = false;
    const onAbort = () => ctrl.abort(); signal.addEventListener("abort", onAbort);
    const to = setTimeout(() => { timedOut = true; ctrl.abort(); }, ms);
    try {
      const r = await fetch(url, { signal: ctrl.signal });
      if (!r.ok) { const e = new Error("http"); e.status = r.status; throw e; }
      return await r.json();
    } catch (e) {
      if (timedOut) { const t = new Error("timeout"); t.timeout = true; throw t; }
      throw e;
    } finally { clearTimeout(to); signal.removeEventListener("abort", onAbort); }
  }
  async function geoapify(q, signal) {
    const j = await getJSON(`${GEO_URL}?text=${encodeURIComponent(q)}&filter=countrycode:sv&bias=proximity:${C.center[1]},${C.center[0]}&limit=${FETCH_LIMIT}&lang=es&format=geojson&apiKey=${encodeURIComponent(GEO_KEY)}`, signal, TIMEOUT_MS);
    if (!j || !Array.isArray(j.features)) throw new Error("formato");
    return uniq(j.features.filter(x => x && x.properties && isSV(x.properties)).map(x => {
      const p = x.properties, c = (x.geometry && x.geometry.coordinates) || [];
      return { label: geoLabel(p), lat: parseFloat(p.lat != null ? p.lat : c[1]), lon: parseFloat(p.lon != null ? p.lon : c[0]) };
    }).filter(i => i.label && validPt(i.lat, i.lon)));
  }
  async function nominatim(q, signal) {
    const start = Math.max(Date.now(), altLast + ALT_GAP_MS); altLast = start; // reserva un turno: máx. 1 petición/s
    const wait = start - Date.now();
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    if (signal.aborted) throw new DOMException("cancelada", "AbortError");
    const j = await getJSON(`${ALT_URL}?q=${encodeURIComponent(q)}&format=jsonv2&countrycodes=sv&limit=${SHOW_MAX}&accept-language=es`, signal, TIMEOUT_MS);
    if (!Array.isArray(j)) throw new Error("formato");
    return uniq(j.map(x => ({ label: altLabel(x), lat: parseFloat(x.lat), lon: parseFloat(x.lon) })).filter(i => i.label && isFinite(i.lat) && isFinite(i.lon)));
  }

  function init() {
    if (!window.L) { document.getElementById("map").textContent = "No se pudo cargar el mapa. Recarga la página."; return; }
    map = L.map("map", { scrollWheelZoom: false }).setView(C.center, 10);
    L.tileLayer(C.tiles, { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> | Mapa: &copy; <a href="https://www.esri.com">Esri</a> | Rutas: OSRM | Búsqueda: <a href="https://www.geoapify.com/">Geoapify</a> / Nominatim' }).addTo(map);
    setup("o", "origen"); setup("d", "destino");
  }
  function setup(k, id) {
    const inp = document.getElementById(id), box = inp.nextElementSibling; let t, ctrl, seq = 0;
    // Cancela temporizador y petición en curso; seq invalida cualquier respuesta que llegue tarde.
    const cancel = () => { clearTimeout(t); seq++; ctrl && ctrl.abort(); ctrl = null; };
    const note = (msg, altQ) => {
      box.hidden = false; box.innerHTML = "";
      const li = document.createElement("li"); li.className = "muted"; li.textContent = msg; box.appendChild(li);
      if (altQ) {
        const a = document.createElement("li"); a.tabIndex = 0; a.textContent = "Probar con el buscador alternativo (OpenStreetMap)";
        const go = () => run(altQ, "a");
        a.addEventListener("click", go); a.addEventListener("keydown", e => e.key === "Enter" && go());
        box.appendChild(a);
      }
    };
    const show = (list, q, src) => {
      if (!list.length) return note(NO_HITS, src === "g" ? q : null);
      box.hidden = false; box.innerHTML = "";
      list.forEach(x => {
        const li = document.createElement("li"); li.textContent = x.label; li.tabIndex = 0;
        const pick = () => {
          api.state[k] = { label: li.textContent, lat: x.lat, lon: x.lon };
          inp.value = li.textContent; inp.classList.add("ok"); inp.classList.remove("bad"); box.hidden = true; place(k);
        };
        li.addEventListener("click", pick); li.addEventListener("keydown", e => e.key === "Enter" && pick());
        box.appendChild(li);
      });
    };
    async function run(q, src) {
      cancel();
      const key = ck(src, q), hit = cache.get(key);
      if (hit) return show(hit, q, src);
      const my = seq; ctrl = new AbortController();
      note("Buscando…");
      try {
        const list = await (src === "a" ? nominatim : geoapify)(q, ctrl.signal);
        if (my !== seq) return; // llegó tarde: el usuario ya escribió otra cosa
        cacheSet(key, list); show(list, q, src);
      } catch (e) {
        if (my !== seq) return;
        note(errMsg(e), src === "g" ? q : null);
      }
    }
    inp.addEventListener("input", () => {
      if (api.state[k]) { api.state[k] = null; pins[k] && map.removeLayer(pins[k]); pins[k] = null; clearRoute(); }
      inp.classList.remove("ok"); cancel();
      const q = inp.value.trim();
      if (q.length < MIN_CHARS) { box.hidden = true; return; }
      if (cache.has(ck("g", q))) return run(q, "g"); // ya buscado: sin red y sin espera
      note("Buscando…"); // evita mostrar sugerencias de la escritura anterior
      t = setTimeout(() => run(q, "g"), DEBOUNCE_MS);
    });
    inp.addEventListener("keydown", e => { if (e.key === "ArrowDown" && !box.hidden) { e.preventDefault(); box.querySelector("li[tabindex]")?.focus(); } });
    inp.addEventListener("blur", e => { if (!box.contains(e.relatedTarget)) setTimeout(() => box.hidden = true, 200); });
  }
  function place(k) {
    const s = api.state[k];
    pins[k] && map.removeLayer(pins[k]);
    pins[k] = L.marker([s.lat, s.lon], { title: s.label, icon: L.divIcon({ className: "pin pin-" + k, html: k === "o" ? "A" : "B", iconSize: [32, 32], iconAnchor: [16, 16] }) }).addTo(map);
    api.state.o && api.state.d ? route() : map.setView([s.lat, s.lon], 15);
  }
  async function route() {
    const { o, d } = api.state; if (!o || !d) return;
    clearRoute(true); emit("loading");
    try {
      const r = await fetch(`${C.router}/${o.lon},${o.lat};${d.lon},${d.lat}?overview=full&geometries=geojson`);
      const j = await r.json();
      if (j.code !== "Ok" || !j.routes || !j.routes.length) throw new Error("ruta");
      const R = j.routes[0];
      api.state.route = { km: R.distance / 1000, min: R.duration / 60 };
      line = L.geoJSON(R.geometry, { style: { color: "#0875D1", weight: 6, opacity: .85 } }).addTo(map);
      map.fitBounds(line.getBounds(), { padding: [40, 40] });
      emit("ok");
    } catch (e) { api.state.route = null; emit("error"); }
  }
  function clearRoute(silent) { line && map.removeLayer(line); line = null; api.state.route = null; silent || emit("idle"); }
  api.route = route; api.refresh = () => map && map.invalidateSize();
  document.addEventListener("DOMContentLoaded", init);
  return api;
})();
