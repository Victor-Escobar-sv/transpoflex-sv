/* Flujo de solicitud: pasos, validación, cotización, registro en Google Sheets y WhatsApp. */
(() => {
  const C = window.TFX_CONFIG, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const S = { cat: null, veh: null, step: 1, key: null, last: null, sending: false };
  const money = n => C.CURRENCY + n.toFixed(2);
  const route = () => TFXMap.state.route;
  const priceOf = v => route() ? v.base + route().km * v.perKm : null; // Precio = base + km × tarifa
  const vehicles = () => C.VEHICLES[S.cat] || [];
  const veh = () => vehicles().find(v => v.id === S.veh);
  const digits = v => v.replace(/\D/g, "").replace(/^503(?=\d{8}$)/, "");
  const fmtMin = m => m < 60 ? Math.round(m) + " min" : Math.floor(m / 60) + " h " + Math.round(m % 60) + " min";
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
  const mark = (el, ok) => { el.classList.toggle("bad", !ok); return ok; };
  const toast = (t, bad = true) => { const el = $("#toast"); el.textContent = t; el.className = "toast show" + (bad ? " bad" : ""); clearTimeout(toast.t); toast.t = setTimeout(() => el.className = "toast", 5000); };
  const today = (() => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); })();
  $("#fecha").min = today;

  function show(n) {
    S.step = n;
    $$(".step").forEach(s => s.classList.toggle("on", +s.dataset.step === n));
    $$(".progress li").forEach((li, i) => li.classList.toggle("on", i < n));
    if (n === 2) setTimeout(TFXMap.refresh, 80);
    if (n === 3) renderVehicles();
    if (n === 4) renderSummary();
    $("#solicitar").scrollIntoView({ behavior: "smooth" });
    track("booking_step", { step: n, categoria: S.cat }); // Activación
  }
  function valid(n) {
    if (n === 1) return !!S.cat || (toast("Elige pasajeros o carga."), false);
    if (n === 2) {
      const { o, d } = TFXMap.state, a = mark($("#origen"), !!o), b = mark($("#destino"), !!d);
      if (!a || !b) return toast("Selecciona origen y destino desde la lista de sugerencias."), false;
      if (!route()) return toast(TFXMap.status === "loading" ? "Calculando la ruta, espera un momento." : "No hay ruta calculada. Pulsa «Reintentar»."), false;
      if (route().km < 0.2) return toast("El origen y el destino están demasiado cerca."), false;
      return true;
    }
    if (n === 3) {
      if (!S.veh) return toast("Elige un vehículo."), false;
      let ok = mark($("#fecha"), !!$("#fecha").value && $("#fecha").value >= today) & mark($("#hora"), /^\d{2}:\d{2}$/.test($("#hora").value));
      if (S.cat === "pasajeros") { const p = +$("#pasajeros").value; ok &= mark($("#pasajeros"), Number.isInteger(p) && p >= 1 && p <= veh().max); }
      else ok &= mark($("#carga"), $("#carga").value.trim().length >= 5);
      return !!ok || (toast("Revisa los campos marcados en rojo."), false);
    }
    if (n === 4) {
      const ok = mark($("#nombre"), $("#nombre").value.trim().length >= 3) & mark($("#telefono"), /^[267]\d{7}$/.test(digits($("#telefono").value)));
      const pay = $("input[name=pago]:checked"); $(".pay").classList.toggle("bad", !pay);
      return (!!ok && !!pay) || (toast("Completa tu nombre, un teléfono válido de El Salvador y el método de pago."), false);
    }
    return true;
  }
  function pickCat(cat) {
    if (S.cat !== cat) S.veh = null;
    S.cat = cat; document.body.dataset.cat = cat;
    $$(".opt").forEach(b => b.classList.toggle("sel", b.dataset.cat === cat));
    show(2);
  }
  function renderVehicles() {
    $("#vehicles").innerHTML = vehicles().map(v => {
      const p = priceOf(v), sel = v.id === S.veh;
      return `<button type="button" class="veh${sel ? " sel" : ""}" data-v="${v.id}" aria-pressed="${sel}"><span class="tag">Seleccionado</span>
        <img src="${v.img}" alt="Ilustración de ${v.name}"><b>${v.name}</b><small class="cap">${v.cap}</small><small>${v.desc}</small>
        <span class="price">${p ? money(p) : "—"}<small>estimado</small></span></button>`;
    }).join("");
    $$(".veh").forEach(b => b.onclick = () => {
      S.veh = b.dataset.v; const v = veh();
      if (v.max) { $("#pasajeros").max = v.max; $("#paxHint").textContent = "Máximo " + v.max + " pasajeros"; }
      renderVehicles(); track("vehicle_select", { vehiculo: v.id });
    });
  }
  function data() {
    const { o, d } = TFXMap.state, r = route(), v = veh();
    return {
      nombre: $("#nombre").value.trim(), telefono: digits($("#telefono").value), categoria: S.cat,
      origen: o.label, destino: d.label, origenLat: +o.lat.toFixed(6), origenLng: +o.lon.toFixed(6), destinoLat: +d.lat.toFixed(6), destinoLng: +d.lon.toFixed(6),
      fecha: $("#fecha").value, hora: $("#hora").value, vehiculo: v.name,
      pasajeros: S.cat === "pasajeros" ? +$("#pasajeros").value : "", carga: S.cat === "carga" ? $("#carga").value.trim() : "",
      distanciaKm: +r.km.toFixed(2), tiempoMin: Math.max(1, Math.round(r.min)), precio: +priceOf(v).toFixed(2),
      pago: ($("input[name=pago]:checked") || {}).value || ""
    };
  }
  function renderSummary() {
    const p = data(), rows = [["Cliente", p.nombre || "—"], ["Teléfono", p.telefono || "—"], ["Servicio", p.categoria === "pasajeros" ? "Pasajeros" : "Carga"],
      ["Origen", p.origen], ["Destino", p.destino], ["Fecha y hora", p.fecha + ", " + p.hora], ["Vehículo", p.vehiculo],
      [p.categoria === "pasajeros" ? "Pasajeros" : "Carga", p.pasajeros || p.carga], ["Distancia", p.distanciaKm + " km"],
      ["Tiempo estimado", fmtMin(p.tiempoMin)], ["Precio estimado", money(p.precio)], ["Pago", p.pago || "—"]];
    $("#summary").innerHTML = "<h4>Resumen de tu viaje (solo ida)</h4>" + rows.map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join("") +
      '<p class="fine">Tarifa de demostración (estimación académica). El precio final se confirma por WhatsApp.</p>';
  }
  async function send() {
    if (S.sending || !valid(4)) return;
    if (!C.APPS_SCRIPT_URL) return toast("El registro aún no está configurado: falta APPS_SCRIPT_URL en js/config.js.");
    const p = data(), sig = JSON.stringify(p);
    if (sig !== S.last) { S.last = sig; S.key = uid(); } // misma clave al reintentar = sin duplicados
    const btn = $("#enviar"), ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 25000);
    S.sending = true; btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Registrando…';
    try {
      const res = await fetch(C.APPS_SCRIPT_URL, { method: "POST", redirect: "follow", signal: ctrl.signal,
        headers: { "Content-Type": "text/plain;charset=utf-8" }, // evita preflight CORS en Apps Script
        body: JSON.stringify({ ...p, clientKey: S.key, website: $("#website").value }) });
      let j; try { j = await res.json(); } catch { throw new Error("respuesta no válida del servidor"); }
      if (!j.ok || !j.id) throw new Error(j.error || "registro no confirmado");
      success(j.id, p); track("request_submitted", { categoria: p.categoria, vehiculo: p.vehiculo, precio: p.precio }); // Ingresos (potencial)
    } catch (e) {
      toast("No se pudo registrar la solicitud (" + (e.name === "AbortError" ? "tiempo agotado" : e.message) + "). Puedes reintentar sin duplicarla.");
      track("request_error", { error: e.message });
    } finally { clearTimeout(t); S.sending = false; btn.disabled = false; btn.textContent = "Confirmar solicitud"; }
  }
  function success(id, p) {
    $("#rid").textContent = id;
    const msg = [`Hola TranspoFlex SV, soy ${p.nombre}.`, `ID de solicitud: ${id}`,
      `Servicio: ${p.categoria === "pasajeros" ? "Pasajeros (" + p.pasajeros + " personas)" : "Carga: " + p.carga}`,
      `Origen: ${p.origen}`, `Destino: ${p.destino}`, `Fecha: ${p.fecha}`, `Hora: ${p.hora}`, `Vehículo: ${p.vehiculo}`,
      `Distancia: ${p.distanciaKm} km`, `Tiempo estimado: ${fmtMin(p.tiempoMin)}`, `Precio estimado: ${money(p.precio)}`, `Método de pago: ${p.pago}`].join("\n");
    $("#waSend").href = `https://wa.me/${C.WHATSAPP}?text=${encodeURIComponent(msg)}`;
    S.last = null; show(5);
  }

  $$("[data-cat]").forEach(b => b.addEventListener("click", () => pickCat(b.dataset.cat)));
  $$("[data-next]").forEach(b => b.addEventListener("click", () => valid(S.step) && show(S.step + 1)));
  $$("[data-prev]").forEach(b => b.addEventListener("click", () => show(S.step - 1)));
  $$('[data-step="4"] input').forEach(i => i.addEventListener("input", renderSummary));
  $$("input,textarea").forEach(i => i.addEventListener("input", () => i.classList.remove("bad")));
  $("#enviar").addEventListener("click", send);
  $("#nueva").addEventListener("click", () => { location.hash = "solicitar"; location.reload(); }); // Retención
  $("#share").addEventListener("click", e => { // Referencia
    e.preventDefault(); const t = "Te recomiendo TranspoFlex SV para transporte de pasajeros y carga: " + location.href.split("#")[0];
    navigator.share ? navigator.share({ title: "TranspoFlex SV", text: t }).catch(() => {}) : open("https://wa.me/?text=" + encodeURIComponent(t), "_blank");
  });
  document.addEventListener("route:change", () => {
    const el = $("#routeInfo"), r = route();
    if (TFXMap.status === "loading") el.innerHTML = '<span class="spin"></span> Calculando ruta por carretera…';
    else if (TFXMap.status === "error") { el.innerHTML = 'No se pudo calcular la ruta. <button type="button" class="link" id="retry">Reintentar</button>'; $("#retry").onclick = TFXMap.route; }
    else el.innerHTML = r ? `<div class="stat"><b>${r.km.toFixed(1)} km</b><small>Distancia por carretera</small></div><div class="stat"><b>${fmtMin(r.min)}</b><small>Tiempo estimado</small></div>` : "";
  });
})();
