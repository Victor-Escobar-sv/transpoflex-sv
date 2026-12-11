/** TranspoFlex SV — Registro de solicitudes (Página web → Apps Script → Google Sheets). */
const SHEET_ID = '1Z55Q7mECJo9y2WevhcETsi4MDdsIgG2TpG4TSXXXMro';
const TZ = 'America/El_Salvador';
const VEHICULOS = { pasajeros: ['Microbús', 'Minibús'], carga: ['Pickup', 'Camioncito'] }; // igual que js/config.js
const HEADERS = ['ID de solicitud', 'Fecha de registro', 'Nombre del cliente', 'Teléfono', 'Categoría del servicio', 'Origen', 'Destino',
  'Latitud de origen', 'Longitud de origen', 'Latitud de destino', 'Longitud de destino', 'Fecha del viaje', 'Hora del viaje',
  'Vehículo seleccionado', 'Cantidad de pasajeros', 'Descripción de carga', 'Distancia estimada (km)', 'Tiempo estimado (min)',
  'Precio estimado (USD)', 'Método de pago', 'Estado de solicitud'];

/** Ejecutar una vez desde el editor: crea la pestaña «Solicitudes» con sus encabezados. */
function setup() { getSheet_(); Logger.log('Pestaña «Solicitudes» lista.'); }

/** Comprobación de que el servicio está en línea. No devuelve datos de clientes. */
function doGet() { return out_({ ok: true, service: 'TranspoFlex SV', status: 'online' }); }

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e && e.postData ? e.postData.contents : '{}');
    if (d.website) return out_({ ok: false, error: 'Solicitud rechazada.' }); // trampa anti-bots
    const err = validate_(d);
    if (err) return out_({ ok: false, error: err });
    lock.waitLock(20000);
    const ss = SpreadsheetApp.openById(SHEET_ID), sh = getSheet_(), ks = keySheet_(ss);
    const n = ks.getLastRow() - 1;
    if (n > 0) { // evita duplicados: misma clave de envío = misma solicitud
      const prev = ks.getRange(2, 1, n, 2).getValues().find(r => r[0] === d.clientKey);
      if (prev) return out_({ ok: true, id: prev[1], duplicate: true });
    }
    const now = new Date();
    const id = 'TFX-' + Utilities.formatDate(now, TZ, 'yyMMdd') + '-' + Utilities.getUuid().slice(0, 6).toUpperCase();
    const p = d.categoria === 'pasajeros';
    sh.appendRow([id, now, clean_(d.nombre), "'" + d.telefono, p ? 'Pasajeros' : 'Carga', clean_(d.origen), clean_(d.destino),
      d.origenLat, d.origenLng, d.destinoLat, d.destinoLng, "'" + d.fecha, "'" + d.hora, d.vehiculo,
      p ? d.pasajeros : '', p ? '' : clean_(d.carga), d.distanciaKm, d.tiempoMin, d.precio, d.pago, 'Pendiente']);
    ks.appendRow([d.clientKey, id, now]);
    SpreadsheetApp.flush();
    return out_({ ok: true, id: id });
  } catch (err) {
    return out_({ ok: false, error: 'No se pudo registrar: ' + err.message });
  } finally { lock.releaseLock(); }
}

function validate_(d) {
  const s = (v, a, b) => typeof v === 'string' && v.trim().length >= a && v.length <= b;
  const n = (v, a, b) => typeof v === 'number' && isFinite(v) && v >= a && v <= b;
  const hoy = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  if (!s(d.clientKey, 8, 64)) return 'Clave de envío inválida.';
  if (!s(d.nombre, 3, 80)) return 'Nombre inválido.';
  if (!/^[267]\d{7}$/.test(d.telefono || '')) return 'Teléfono inválido.';
  if (!VEHICULOS[d.categoria]) return 'Categoría inválida.';
  if (VEHICULOS[d.categoria].indexOf(d.vehiculo) < 0) return 'Vehículo no corresponde a la categoría.';
  if (!s(d.origen, 3, 250) || !s(d.destino, 3, 250)) return 'Origen o destino inválido.';
  if (!n(d.origenLat, 12.9, 14.6) || !n(d.destinoLat, 12.9, 14.6) || !n(d.origenLng, -90.3, -87.5) || !n(d.destinoLng, -90.3, -87.5)) return 'Ubicación fuera de El Salvador.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha || '') || d.fecha < hoy) return 'Fecha inválida.';
  if (!/^\d{2}:\d{2}$/.test(d.hora || '')) return 'Hora inválida.';
  if (d.categoria === 'pasajeros' && !(Number.isInteger(d.pasajeros) && d.pasajeros >= 1 && d.pasajeros <= 60)) return 'Cantidad de pasajeros inválida.';
  if (d.categoria === 'carga' && !s(d.carga, 5, 300)) return 'Descripción de carga inválida.';
  if (!n(d.distanciaKm, 0.1, 600) || !n(d.tiempoMin, 1, 1500) || !n(d.precio, 0, 10000)) return 'Distancia, tiempo o precio inválido.';
  if (['Efectivo', 'Transferencia bancaria'].indexOf(d.pago) < 0) return 'Método de pago inválido.';
  return '';
}
const clean_ = v => String(v || '').trim().slice(0, 300).replace(/^[=+\-@]+/, ''); // evita inyección de fórmulas
const out_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
function getSheet_() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  const sh = ss.getSheetByName('Solicitudes') || ss.insertSheet('Solicitudes');
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS); sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#0D2B4A').setFontColor('#FFFFFF');
  }
  return sh;
}
function keySheet_(ss) { // pestaña oculta de control anti-duplicados
  let k = ss.getSheetByName('_Control');
  if (!k) { k = ss.insertSheet('_Control'); k.appendRow(['Clave de envío', 'ID', 'Fecha']); k.hideSheet(); }
  return k;
}
/** Prueba desde el editor (crea una fila de PRUEBA; bórrala después). */
function probarRegistro() {
  const manana = Utilities.formatDate(new Date(Date.now() + 864e5), TZ, 'yyyy-MM-dd');
  const r = doPost({ postData: { contents: JSON.stringify({ clientKey: 'prueba-' + Date.now(), nombre: 'PRUEBA Ficticia', telefono: '70000000',
    categoria: 'carga', origen: 'PRUEBA origen', destino: 'PRUEBA destino', origenLat: 13.70, origenLng: -89.22, destinoLat: 13.99, destinoLng: -89.56,
    fecha: manana, hora: '09:00', vehiculo: 'Pickup', pasajeros: '', carga: 'PRUEBA 3 cajas', distanciaKm: 65.2, tiempoMin: 70, precio: 60.9, pago: 'Efectivo' }) } });
  Logger.log(r.getContent());
}
