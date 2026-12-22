'use strict';
// comunidad: [zona en deandar, zona en RocJumper, provincias { código: [nombre, zona en RocJumper] }]
const ZONAS = {
  'Andalucía': ['Andalucia', 'andalucia', { AL: ['Almería', 'almeria'], CA: ['Cádiz'], CO: ['Córdoba', 'cordoba'], GR: ['Granada', 'granada'], H: ['Huelva', 'huelva'], J: ['Jaén', 'jaen'], MA: ['Málaga', 'malaga'], SE: ['Sevilla', 'sevilla'] }],
  'Aragón': ['Aragon', 'aragon', { HU: ['Huesca', 'huesca'], TE: ['Teruel', 'teruel'], Z: ['Zaragoza', 'zaragoza'] }],
  'Asturias': ['Asturias', 'asturias', { O: ['Asturias'] }],
  'Baleares': ['Baleares', '', { PM: ['Baleares'] }],
  'Canarias': ['Canarias', 'islas-canarias', { GC: ['Las Palmas'], TF: ['Santa Cruz de Tenerife'] }],
  'Cantabria': ['Cantabria', 'cantabria', { S: ['Cantabria'] }],
  'Castilla-La Mancha': ['Castilla-La-Mancha', 'castilla-la-mancha', { AB: ['Albacete', 'albacete'], CR: ['Ciudad Real'], CU: ['Cuenca', 'cuenca'], GU: ['Guadalajara', 'guadalajara'], TO: ['Toledo', 'toledo'] }],
  'Castilla y León': ['Castilla-y-Leon', 'castilla-y-leon', { AV: ['Ávila'], BU: ['Burgos', 'burgos'], LE: ['León', 'leon'], P: ['Palencia', 'palencia'], SA: ['Salamanca'], SG: ['Segovia'], SO: ['Soria', 'soria'], VA: ['Valladolid'], ZA: ['Zamora'] }],
  'Cataluña': ['Catalunya', 'catalunya', { B: ['Barcelona', 'barcelona'], GI: ['Girona', 'girona'], L: ['Lleida', 'lleida'], T: ['Tarragona', 'tarragona'] }],
  'Comunidad Valenciana': ['Comunidad-Valenciana', 'comunidad-valenciana', { A: ['Alicante', 'alicante'], CS: ['Castellón', 'castellon'], V: ['Valencia', 'valencia'] }],
  'Extremadura': ['', 'extremadura', { BA: ['Badajoz', 'badajoz'], CC: ['Cáceres', 'caceres'] }],
  'Galicia': ['Galicia', 'galicia', { C: ['A Coruña'], LU: ['Lugo'], OR: ['Ourense'], PO: ['Pontevedra'] }],
  'La Rioja': ['La-Rioja', 'la-rioja', { LO: ['La Rioja'] }],
  'Madrid': ['', 'comunidad-madrid', { M: ['Madrid'] }],
  'Murcia': ['Region-de-Murcia', 'murcia', { MU: ['Murcia'] }],
  'Navarra': ['Navarra', 'navarra', { NA: ['Navarra'] }],
  'País Vasco': ['Pais-Vasco', 'pais-vasco', { VI: ['Álava', 'alava'], BI: ['Bizkaia'], SS: ['Gipuzkoa', 'guipuzcoa'] }]
};
const PROV = {};
for (const [com, [, roc, ps]] of Object.entries(ZONAS)) for (const [c, [nombre, slug]] of Object.entries(ps)) PROV[c] = { com, nombre, roc: slug || roc };
const COLOR = { 1: '#2f7d4f', 2: '#2b6f9e', 3: '#8a6300', 4: '#b8481a', 5: '#a3223a', 6: '#3a2a4d', 0: '#68716e' };

const $ = id => document.getElementById(id);
const plano = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const leer = k => { try { return new Set(JSON.parse(localStorage.getItem('ferratas-' + k)) || []); } catch { return new Set(); } };
const marcas = { fav: leer('fav'), hecha: leer('hecha') };

// Cada fila: [nombre, grado, provincia, id, latitud, longitud, localidad, deandar, otra ficha, 1 si el punto es el pueblo]
const web = u => typeof u === 'string' && /^https?:\/\//.test(u) ? u : '';
function preparar([n, g, p, osm, lat, lon, loc = '', de = '', roc = '', ap = 0]) {
  let niv = (g.match(/K?\d/g) || []).map(x => +x.slice(-1));
  if (/K\d\+?(-|a)K\d/.test(g)) { const a = Math.min(...niv), b = Math.max(...niv); niv = Array.from({ length: b - a + 1 }, (_, i) => a + i); }
  const min = Math.min(...niv), max = Math.max(...niv);
  return { n: n || 'Tramo equipado sin nombre', anon: !n, g, k: !niv.length ? '' : min === max ? g.split('/')[0] : 'K' + min + '–' + max, p: PROV[p], osm, lat, lon, loc, de: web(de), roc: web(roc), ap, sitio: Number.isFinite(lat) && Number.isFinite(lon),
    niveles: niv, max: niv.length ? max : 0, t: plano([n, loc, PROV[p].nombre, PROV[p].com].join(' ')) };
}
const validar = j => {
  const f = j && j.tipo === 'ferratas' && Array.isArray(j.ferratas) ? j.ferratas : null;
  if (!f || !f.length || !f.every(x => Array.isArray(x) && typeof x[0] === 'string' && typeof x[1] === 'string' && PROV[x[2]] && typeof x[3] === 'string')) throw new Error('formato');
  return f;
};
let propia = false, todas = [];
function cargarDatos() {
  try { todas = validar(JSON.parse(localStorage.getItem('ferratas-lista'))).map(preparar); propia = true; }
  catch { todas = FERRATAS.map(preparar); propia = false; }
}
cargarDatos();
const color = f => COLOR[f.max] || COLOR[0];
for (const c of Object.keys(ZONAS)) $('zona').add(new Option(c, c));

let yo = null, mapa = null, capa = null, puntoYo = null, encuadrar = true, visibles = [];
const km = f => { const r = Math.PI / 180, x = (f.lon - yo.lon) * r * Math.cos((f.lat + yo.lat) / 2 * r), y = (f.lat - yo.lat) * r; return 6371 * Math.hypot(x, y); };

// Sitios para dormir con la furgoneta (OpenStreetMap)
const RADIO = 25; // km
const camas = DORMIR.map(([n, t, pago, osm, lat, lon]) => ({ n: n || (t === 'a' ? 'Área sin nombre' : 'Camping sin nombre'), area: t === 'a', pago, osm, lat, lon }));
const entre = (a, b) => { const r = Math.PI / 180, x = (a.lon - b.lon) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (a.lat - b.lat) * r; return 6371 * Math.hypot(x, y); };
const tipoCama = c => (c.area ? 'Área de autocaravanas' : 'Camping') + (c.pago === 0 ? ' · Gratis' : c.pago === 1 ? ' · De pago' : '');
const ruta = p => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`;
const p4n = p => `https://park4night.com/es/search?lat=${p.lat}&lng=${p.lon}&z=13`;
function dormirCerca(f) {
  const c = camas.filter(x => Math.abs(x.lat - f.lat) < 0.3).map(x => ({ x, d: entre(f, x) })).filter(o => o.d <= RADIO).sort((a, b) => a.d - b.d);
  const areas = c.filter(o => o.x.area).slice(0, 4), camp = c.filter(o => !o.x.area).slice(0, 4);
  return [...areas, ...camp].sort((a, b) => a.d - b.d);
}

function filtrar() {
  const q = plano($('buscar').value.trim()).split(/\s+/), z = $('zona').value, g = $('grado').value, v = $('ver').value;
  visibles = todas.filter(f =>
    (v === 'anon' ? f.anon : v === 'fav' || v === 'hecha' ? marcas[v].has(f.osm) : !f.anon && !(v === 'pend' && marcas.hecha.has(f.osm))) &&
    (!z || f.p.com === z) && (!g || (g === '?' ? !f.max : f.niveles.includes(+g[1]))) && q.every(w => f.t.includes(w)));
  if (yo) visibles.sort((a, b) => (a.sitio ? km(a) : 1e9) - (b.sitio ? km(b) : 1e9));
}
const enlacesZona = (com, roc) => {
  const de = ZONAS[com] && ZONAS[com][0];
  return `<a href="https://deandar.com/${de ? 'ferratas/zona/' + de + '/' : ''}" target="_blank" rel="noopener">deandar</a> <a href="https://www.rocjumper.com/via-ferrata/${roc ? roc + '/' : 'lista-de-vias-ferratas/'}" target="_blank" rel="noopener">RocJumper</a>`;
};
function pintar() {
  filtrar();
  $('cuenta').textContent = visibles.length + (visibles.length === 1 ? ' ferrata' : ' ferratas') + (yo ? ', de más cerca a más lejos' : '');
  $('lista').innerHTML = visibles.map(f => `<li><button type="button" data-id="${esc(f.osm)}"><span class="k" style="background:${color(f)}">${esc(f.k || '–')}</span><span class="txt"><b>${esc(f.n)}</b><small>${esc(f.loc && f.loc !== f.p.nombre ? f.loc + ', ' + f.p.nombre : f.p.nombre)}${yo && f.sitio ? ' · ' + Math.round(km(f)) + ' km' : ''}${marcas.fav.has(f.osm) ? ' · Favorita' : ''}${marcas.hecha.has(f.osm) ? ' · Hecha' : ''}</small></span></button></li>`).join('') || '<li class="vacio">No hay ninguna con estos filtros.</li>';
  const z = $('zona').value;
  const osmCred = '© colaboradores de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL)';
  const zonaWeb = enlacesZona(z, z && ZONAS[z][1]).replace('</a> <a', '</a> o en <a');
  $('mas').innerHTML = propia
    ? `<p>Estás viendo tu lista personal, guardada solo en este móvil. Si falta alguna${z ? ' de ' + esc(z) : ''}, búscala en ${zonaWeb}.</p><p class="nota">Datos: ${osmCred}, deandar y RocJumper, diciembre de 2026. Uso personal.</p><button type="button" id="cargar">Cargar otra lista</button>`
    : `<p>Aquí no están todas. Carga tu archivo <b>mis-ferratas.json</b> para ver la lista completa, o mira${z ? ' las de ' + esc(z) : ''} en ${zonaWeb}.</p><button type="button" id="cargar">Cargar mi lista</button><p class="nota">Datos: ${osmCred}, 22-12-2026.</p>`;
  $('cargar').onclick = () => $('archivo').click();
  pintarMapa();
}
function pintarMapa() {
  if (!mapa || $('p-mapa').hidden) return;
  capa.clearLayers();
  const conSitio = visibles.filter(f => f.sitio);
  // relleno: punto exacto; hueco: solo se sabe el pueblo
  for (const f of conSitio) L.circleMarker([f.lat, f.lon], f.ap ? { radius: 8, color: color(f), weight: 4, fillColor: '#fff', fillOpacity: 1 } : { radius: 10, color: '#fff', weight: 2, fillColor: color(f), fillOpacity: 1 }).on('click', () => ficha(f.osm)).addTo(capa);
  if (puntoYo) puntoYo.remove();
  puntoYo = yo ? L.circleMarker([yo.lat, yo.lon], { radius: 7, color: '#fff', weight: 3, fillColor: '#1668dc', fillOpacity: 1 }).bindTooltip('Estás aquí').addTo(mapa) : null;
  if (encuadrar && conSitio.length) {
    const sinCanarias = conSitio.filter(f => f.p.com !== 'Canarias'); // con las islas, la península se ve diminuta
    mapa.fitBounds((sinCanarias.length ? sinCanarias : conSitio).map(f => [f.lat, f.lon]), { padding: [30, 30], maxZoom: 13, animate: false });
  }
  encuadrar = false;
}
let capaCamas = null, verCamas = false;
function pintarCamas() {
  if (!mapa) return;
  capaCamas.clearLayers();
  const lejos = mapa.getZoom() < 9;
  $('aviso-camas').hidden = !(verCamas && lejos);
  if (!verCamas || lejos) return;
  const zona = mapa.getBounds().pad(0.1);
  for (const c of camas) if (zona.contains([c.lat, c.lon])) L.marker([c.lat, c.lon], { icon: L.divIcon({ className: 'cama ' + (c.area ? 'area' : 'camping'), html: c.area ? 'A' : 'C', iconSize: [26, 26] }), title: c.n, zIndexOffset: -1000 })
    .bindPopup(`<b>${esc(c.n)}</b><br>${tipoCama(c)}<br><a href="${ruta(c)}" target="_blank" rel="noopener">Cómo llegar</a> · <a href="${p4n(c)}" target="_blank" rel="noopener">Park4night</a>`).addTo(capaCamas);
}
$('camas').onclick = () => { verCamas = !verCamas; $('camas').setAttribute('aria-pressed', verCamas); pintarCamas(); };
function seccion(p) {
  for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-pressed', b.dataset.p === p);
  $('p-lista').hidden = p !== 'lista'; $('p-mapa').hidden = p !== 'mapa';
  if (p !== 'mapa') return;
  if (!window.L) { $('mapa').hidden = true; $('sinmapa').hidden = false; return; }
  if (!mapa) {
    mapa = L.map('mapa').setView([40.2, -3.7], 5);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(mapa);
    capaCamas = L.layerGroup().addTo(mapa); capa = L.layerGroup().addTo(mapa);
    mapa.on('moveend', pintarCamas);
  }
  mapa.invalidateSize(); pintarMapa(); pintarCamas();
}
function ficha(id) {
  const f = todas.find(x => x.osm === id), d = $('ficha'), pos = f.lat + ',' + f.lon;
  const cerca = f.sitio ? dormirCerca(f) : [];
  const lugar = [f.loc, f.p.nombre, f.p.com].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
  const boton = (u, txt) => u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${txt}</a>` : '';
  const fichas = boton(f.de, 'Ficha en deandar') + boton(f.roc, /(^|\.)rocjumper\.com$/.test(f.roc && new URL(f.roc).hostname) ? 'Ficha en RocJumper' : 'Más información');
  d.innerHTML = `<h2 id="f-nombre">${esc(f.n)}</h2><p>${esc(lugar)}${yo && f.sitio ? ' · a ' + Math.round(km(f)) + ' km en línea recta' : ''}</p>
<p><span class="k" style="background:${color(f)}">${esc(f.k || '–')}</span> ${f.g ? 'Dificultad: ' + esc(f.g.replace(/\//g, ', ')) : 'Dificultad sin anotar'}</p>
<div class="acciones">${f.sitio ? `<a class="principal" href="https://www.google.com/maps/dir/?api=1&destination=${pos}" target="_blank" rel="noopener">${f.ap ? 'Ir al pueblo' : 'Cómo llegar'}</a><button type="button" id="en-mapa">Ver en el mapa</button>` : ''}
<button type="button" data-m="fav" aria-pressed="${marcas.fav.has(id)}">Favorita</button><button type="button" data-m="hecha" aria-pressed="${marcas.hecha.has(id)}">Hecha</button></div>
<p>${fichas ? 'Fotos, croquis, accesos y estado:' : 'Estado, material y accesos de las ferratas de la zona:'}</p><div class="acciones">${fichas || enlacesZona(f.p.com, f.p.roc)}</div>
${f.sitio ? `<h3>Dormir con la furgoneta</h3><div class="acciones una"><a class="principal" href="${p4n(f)}" target="_blank" rel="noopener">Ver sitios en Park4night</a></div>
${cerca.length ? `<p>Áreas y campings a menos de ${RADIO} km en línea recta:</p><ul class="camas">${cerca.map(({ x, d }) => `<li><a href="${ruta(x)}" target="_blank" rel="noopener"><b>${esc(x.n)}</b><small>${tipoCama(x)} · ${d < 10 ? d.toFixed(1).replace('.', ',') : Math.round(d)} km</small></a></li>`).join('')}</ul>` : `<p>No hay áreas ni campings anotados a menos de ${RADIO} km. Mira en Park4night.</p>`}
<p class="nota">Pernoctar fuera de áreas y campings puede estar prohibido, sobre todo en espacios protegidos. Mira la señalización y la norma del municipio.</p>` : ''}
<p class="nota">${f.ap ? '<b>Ubicación aproximada:</b> el punto es el pueblo, no la vía. Mira el acceso en la ficha.' : f.sitio ? 'El punto marca la zona de la vía, no el aparcamiento.' : 'No se conoce su ubicación.'} Antes de ir, comprueba que está abierta y si hay regulación o época de nidificación.</p>
<button type="button" id="cerrar">Cerrar</button>`;  $('cerrar').onclick = () => d.close();
  if (f.sitio) $('en-mapa').onclick = () => { d.close(); encuadrar = false; seccion('mapa'); if (mapa) mapa.setView([f.lat, f.lon], 14, { animate: false }); };
  for (const b of d.querySelectorAll('[data-m]')) b.onclick = () => {
    const s = marcas[b.dataset.m]; s.has(id) ? s.delete(id) : s.add(id);
    b.setAttribute('aria-pressed', s.has(id));
    try { localStorage.setItem('ferratas-' + b.dataset.m, JSON.stringify([...s])); } catch { alert('El móvil no deja guardar la marca.'); }
    pintar();
  };
  d.showModal(); d.scrollTop = 0;
}
$('ficha').addEventListener('click', e => { if (e.target === $('ficha')) $('ficha').close(); });
$('lista').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) ficha(b.dataset.id); });
for (const i of ['buscar', 'zona', 'grado', 'ver']) $(i).addEventListener('input', () => { encuadrar = true; $('p-lista').scrollTop = 0; pintar(); });
for (const b of document.querySelectorAll('nav button')) b.onclick = () => seccion(b.dataset.p);
$('cerca').onclick = () => {
  if (yo) { yo = null; $('cerca').textContent = 'Cerca de mí'; pintar(); return; }
  if (!navigator.geolocation) { $('cuenta').textContent = 'Este móvil no da la ubicación.'; return; }
  $('cuenta').textContent = 'Buscando tu ubicación…';
  navigator.geolocation.getCurrentPosition(p => { yo = { lat: p.coords.latitude, lon: p.coords.longitude }; $('cerca').textContent = 'Orden alfabético'; pintar(); },
    () => { $('cuenta').textContent = 'No he podido ver tu ubicación. Revisa el permiso y el GPS.'; }, { timeout: 15000, maximumAge: 300000 });
};
$('archivo').addEventListener('change', async e => {
  const a = e.target.files[0]; e.target.value = ''; if (!a) return;
  try {
    const f = validar(JSON.parse(await a.text()));
    localStorage.setItem('ferratas-lista', JSON.stringify({ tipo: 'ferratas', ferratas: f }));
  } catch (x) { alert(x.name === 'QuotaExceededError' ? 'No queda sitio en el móvil para guardar la lista.' : 'Ese archivo no es una lista de ferratas. Elige mis-ferratas.json.'); return; }
  cargarDatos(); encuadrar = true; $('p-lista').scrollTop = 0; pintar();
});
pintar();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
