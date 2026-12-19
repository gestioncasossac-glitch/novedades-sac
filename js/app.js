/* Novedades SAC · Gerencia Llanos — interfaz */
(function () {
  'use strict';
  var $app = document.getElementById('app');
  var $modal = document.getElementById('modal-root');
  var $toast = document.getElementById('toast-root');
  var E = NovCore.ESTADOS;

  var ST = {
    cat: null, user: null, token: null, novs: [],
    comTab: 'nueva', comFiltro: 'curso', comBuscar: '',
    unidadSel: null, comBuscarLista: '',
    stFiltro: 'pendientes', stUnidad: '', stCom: '', stTipo: '', stBuscar: '', selId: null, listaIds: [], borradores: {}, cuestBorr: {}, tablaAbierta: false, fDesde: '', fHasta: '',
    timer: null
  };

  /* ---------------- Utilidades ---------------- */
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  var fmt = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' });
  function fecha(iso) { return iso ? fmt.format(new Date(iso)) : '—'; }
  function horas(h) {
    if (h == null || isNaN(h)) return '—';
    var m = Math.round(h * 60);
    if (m < 60) return m + ' min';
    if (m < 1440) return Math.floor(m / 60) + ' h ' + (m % 60 ? (m % 60) + ' min' : '');
    return Math.floor(m / 1440) + ' d ' + Math.floor((m % 1440) / 60) + ' h';
  }
  function hace(iso) { return iso ? 'hace ' + horas((Date.now() - new Date(iso)) / 36e5) : ''; }
  function pill(e) { return '<span class="estado ' + esc(String(e).replace(/\s/g, '-')) + '">' + esc(e) + '</span>'; }
  var ICONO = { DOCUMENTOS: '📄', ENTREGA: '🚚', CARTERA: '💰' };
  function dispositivo() {
    var ua = navigator.userAgent;
    var so = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Otro';
    var nav = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
    return so + ' · ' + nav + (window.matchMedia && matchMedia('(pointer:coarse)').matches ? ' · táctil' : '');
  }
  function clienteTxt(n) { return esc(n.nombreCliente || 'Sin nombre') + (n.codigoCliente ? ' <span class="sub-cod">' + esc(n.codigoCliente) + '</span>' : ''); }
  function tagPrueba(n) { return n.prueba ? ' <span class="tag-prueba">PRUEBA</span>' : ''; }
  // Plazo de respuesta: 3 días hábiles desde el registro (o desde la reapertura)
  var fmtLim = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', weekday: 'short', day: 'numeric', month: 'short' });
  function limTxt(v) { return v ? fmtLim.format(new Date(v)).replace(/\./g, '') : ''; }
  function marcaSLA(n) {
    if (n.slaVencido) return '<span class="sla vencida" title="Plazo: ' + NovCore.SLA_DIAS + ' días hábiles">⚠ Plazo vencido · ' + limTxt(n.slaLimite) + '</span>';
    if (n.slaRestan === 0) return '<span class="sla hoy" title="Último día del plazo">⏳ Vence hoy</span>';
    if (n.slaRestan != null) return '<span class="sla">⏱ Vence ' + limTxt(n.slaLimite) + ' · ' + n.slaRestan + (n.slaRestan === 1 ? ' día hábil' : ' días hábiles') + '</span>';
    if (n.slaCumple === true) return '<span class="sla ok">✓ Respondida en plazo</span>';
    if (n.slaCumple === false) return '<span class="sla fuera">✗ Respondida fuera de plazo</span>';
    return '';
  }
  function bloquePlazo(n, staff) {
    var m = marcaSLA(n); if (!m) return '';
    var txt = staff ? 'Plazo de respuesta: <b>' + NovCore.SLA_DIAS + ' días hábiles</b> · vence ' + limTxt(n.slaLimite) + ' a medianoche'
      : (n.slaRestan != null || n.slaVencido ? 'Te responderemos a más tardar el <b>' + limTxt(n.slaLimite) + '</b> (' + NovCore.SLA_DIAS + ' días hábiles)' : 'Plazo de respuesta: ' + NovCore.SLA_DIAS + ' días hábiles');
    return '<div class="plazo">' + m + '<div>' + txt + (n.reabierta ? ' · <i>el plazo se reinició con la reapertura</i>' : '') + '</div></div>';
  }
  function marcaReab(n) { return n.reabierta ? '<span class="marca-reab" title="El COM reabrió el caso">↩ Reabierta' + (n.reaperturas > 1 ? ' ×' + n.reaperturas : '') + '</span>' : ''; }
  function marcaResuelta(n) { return n.resuelta === true ? '<span class="res si">✅ Resuelta</span>' : n.resuelta === false ? '<span class="res no">❌ No resuelta</span>' : ''; }
  function toast(msg, error) {
    var t = document.createElement('div'); t.className = 'toast' + (error ? ' error' : ''); t.textContent = msg;
    $toast.appendChild(t); setTimeout(function () { t.remove(); }, 4200);
  }
  function cargando(txt) {
    return '<div class="cargando"><div class="mini"><svg viewBox="0 0 66 66"><circle class="pista" cx="33" cy="33" r="30"/><circle class="arco" cx="33" cy="33" r="30"/></svg>' +
      '<img src="assets/escudo.webp" alt=""></div>' + esc(txt || 'Cargando…') + '</div>';
  }
  function modoPortada(on) {
    document.body.classList.toggle('en-portada', !!on);
    document.body.classList.remove('modo-staff');
    var h = FX.horaColombia(); document.body.classList.toggle('es-noche', !!on && (h >= 19 || h < 5));
  }
  /* Carga interna: anillo dorado con el escudo mientras la app "piensa" */
  var Pensando = (function () {
    var el = null, p = 0, cuantos = 0, fin = false, timer = null, txt = '';
    function html() {
      return '<div class="cg"><svg viewBox="0 0 156 156"><defs><linearGradient id="cgOro2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD54A"/><stop offset="1" stop-color="#D99A00"/></linearGradient></defs>' +
        '<circle class="pista" cx="78" cy="78" r="70"/><circle class="arco" cx="78" cy="78" r="70" style="stroke:url(#cgOro2)"/></svg><div class="halo"></div><img src="assets/escudo.webp" alt=""></div>' +
        '<div class="cg-txt"><span class="t"></span> <b class="pct">0%</b></div>';
    }
    function pintar() {
      if (!el) return;
      $('.arco', el).style.strokeDashoffset = 440 - 440 * p / 100;
      var img = $('img', el); img.style.filter = 'grayscale(' + (1 - p / 100) + ')'; img.style.opacity = .35 + .65 * p / 100;
      $('.pct', el).textContent = Math.round(p) + '%'; $('.t', el).textContent = txt;
    }
    function loop() {
      if (!el) return;
      p += fin ? (100 - p) * .3 + 2 : (92 - p) * .035;
      if (p > 100) p = 100; pintar();
      if (fin && p >= 100) { var x = el; el = null; setTimeout(function () { x.classList.add('fuera'); setTimeout(function () { x.remove(); }, 420); }, 120); return; }
      requestAnimationFrame(loop);
    }
    function mostrar(t) {
      cuantos++; txt = t || 'Cargando…'; fin = false;
      if (el) { pintar(); return; }
      if (timer) return;
      timer = setTimeout(function () {
        timer = null; if (!cuantos) return;
        el = document.createElement('div'); el.className = 'cargador overlay'; el.innerHTML = html(); document.body.appendChild(el);
        p = 0; pintar(); loop();
      }, 140);
    }
    function ocultar() { cuantos = Math.max(0, cuantos - 1); if (!cuantos) { fin = true; if (timer) { clearTimeout(timer); timer = null; } } }
    return {
      con: function (promesa, t) { mostrar(t); return promesa.then(function (r) { ocultar(); return r; }, function (e) { ocultar(); throw e; }); }
    };
  })();
  function apiCarga(accion, datos, texto) { return Pensando.con(api(accion, datos), texto); }

  function ir(e, fn) { FX.transicion(e, function () { fn(); window.scrollTo(0, 0); }); }
  // Cada pestaña guarda su propia sesión (sessionStorage) y además la última en localStorage para reabrir la app.
  function guardarSesion(r) {
    ST.token = r.token; ST.user = r.usuario;
    [sessionStorage, localStorage].forEach(function (s) { try { s.setItem('nov_token', r.token); s.setItem('nov_user', JSON.stringify(r.usuario)); } catch (e) {} });
  }
  function leerSesion() {
    var fuentes = [sessionStorage, localStorage];
    for (var i = 0; i < fuentes.length; i++) {
      try { var t = fuentes[i].getItem('nov_token'), u = JSON.parse(fuentes[i].getItem('nov_user')); if (t && u) { ST.token = t; ST.user = u; return true; } } catch (e) {}
    }
    return false;
  }
  function salir() {
    [sessionStorage, localStorage].forEach(function (s) { try { s.removeItem('nov_token'); s.removeItem('nov_user'); } catch (e) {} });
    ST.user = null; ST.token = null; ST.novs = []; clearInterval(ST.timer); cerrarModal(); ir(null, portada);
  }
  function api(accion, datos) {
    datos = datos || {}; if (ST.token && !datos.token) datos.token = ST.token;
    return API.call(accion, datos).catch(function (e) {
      if (e.code === 'SESION' || (e.code === 'PERMISO' && (accion === 'bandeja' || accion === 'misNovedades'))) {
        toast(e.code === 'SESION' ? e.message : 'Tu sesión cambió en otra pestaña. Ingresa de nuevo.', true); salir();
      }
      throw e;
    });
  }
  function cabecera(quien) {
    return '<header class="cabecera"><div class="fila">' +
      '<img src="assets/escudo.webp" alt="">' +
      '<div><h1>Novedades SAC</h1><div class="quien">' + esc(quien) + '</div></div>' +
      '<div class="sp"></div>' + (API.demo ? '<span class="estado Registrada ocultar-movil">MODO DEMO</span>' : '') +
      '<button class="salir" data-salir>Salir</button></div><div class="soga"></div></header>';
  }
  function bindSalir() { $$('[data-salir]').forEach(function (b) { b.onclick = salir; }); }

  /* ---------------- Modal ---------------- */
  function abrirModal(titulo, cuerpo, alMontar, clase) {
    $modal.innerHTML = '<div class="velo' + (clase ? ' ' + clase : '') + '"><div class="hoja' + (clase ? ' ' + clase : '') + '" role="dialog" aria-modal="true"><div class="cab">' + titulo +
      '<button class="cerrar" aria-label="Cerrar">✕</button></div><div class="cuerpo">' + cuerpo + '</div></div></div>';
    var velo = $('.velo', $modal);
    velo.addEventListener('click', function (e) { if (e.target === velo) cerrarModal(); });
    $('.cerrar', $modal).onclick = cerrarModal;
    if (alMontar) alMontar($('.cuerpo', $modal));
  }
  function cerrarModal() { $modal.innerHTML = ''; }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrarModal(); });
  function confirmar(msg, ok) {
    return new Promise(function (res) {
      abrirModal('<h3>Confirmar</h3>', '<p style="margin:0;line-height:1.5">' + esc(msg) + '</p>' +
        '<div style="display:flex;gap:10px"><button class="btn btn-linea" data-no style="flex:1">Cancelar</button>' +
        '<button class="btn btn-oro" data-si style="flex:1">' + esc(ok || 'Sí, continuar') + '</button></div>', function (c) {
        $('[data-no]', c).onclick = function () { cerrarModal(); res(false); };
        $('[data-si]', c).onclick = function () { cerrarModal(); res(true); };
      });
    });
  }

  /* ---------------- Portada (Atardecer premium) ---------------- */
  var PALMA = '<symbol id="palma" viewBox="0 0 100 200"><path d="M50 200C48 150 46 110 52 60" stroke="currentColor" stroke-width="5" fill="none"/><path d="M52 60C35 45 15 48 2 62 18 52 34 54 52 62ZM52 60C70 44 88 46 99 58 84 52 68 54 52 62ZM52 60C44 38 30 28 14 26 30 34 42 44 50 62ZM52 60C62 36 76 26 92 24 76 34 64 46 54 62ZM52 60C52 40 56 24 62 12 58 28 56 44 54 62Z" fill="currentColor"/></symbol>';
  function fondoLlano() {
    return '<div class="lp-cielo"></div><div class="lp-rayos"></div><div class="lp-sol"></div>' +
      '<div class="lp-capa lp-l1" data-depth=".012"><svg viewBox="0 0 1440 300" preserveAspectRatio="none"><path d="M0 200C200 150 420 190 640 160S1060 120 1240 160 1440 150 1440 150V300H0Z" fill="currentColor"/></svg></div>' +
      '<div class="lp-capa lp-l2" data-depth=".025"><svg viewBox="0 0 1440 260" preserveAspectRatio="none"><path d="M0 200C220 180 460 215 700 195S1140 170 1440 200V260H0Z" fill="currentColor"/></svg></div>' +
      '<div class="lp-capa lp-l3" data-depth=".045"><svg viewBox="0 0 1440 220" preserveAspectRatio="none"><defs>' + PALMA + '</defs><path d="M0 180C300 165 600 195 900 182S1300 170 1440 178V220H0Z" fill="currentColor"/>' +
      '<use href="#palma" x="60" y="20" width="90" height="170"/><use href="#palma" x="140" y="70" width="55" height="115"/><use href="#palma" x="1250" y="30" width="85" height="160"/><use href="#palma" x="1330" y="85" width="50" height="100"/></svg></div>' +
      '<canvas class="lp-fx"></canvas>' + (API.demo ? '<span class="lp-demo">MODO DEMO</span>' : '');
  }
  function animarFondo() {
    FX.parallax($$('.lp-capa'));
    FX.luciernagas($('.lp-fx'), document.body.classList.contains('es-noche') ? 40 : 22, document.body.classList.contains('es-noche') ? '255,206,64' : '255,240,200');
  }
  function portada() {
    modoPortada(true);
    var sal = FX.saludo();
    $app.innerHTML = fondoLlano() + '<main class="lp-ui">' +
      '<div class="lp-esc ent" style="--i:0" id="lpEsc"><img src="assets/escudo.webp" alt="Escudo Gerencia Llanos"></div>' +
      '<div class="ent" style="--i:1;display:grid;gap:6px;justify-items:center"><span class="lp-ceja">GERENCIA LLANOS · CD VILLAVICENCIO</span>' +
      '<div class="lp-saludo">' + sal + ' 👋</div><h1 class="lp-h1">Novedades SAC</h1></div>' +
      '<div class="lp-panel ent" style="--i:2"><img class="lp-chigui" id="lpChigui" src="assets/chigui.webp" alt="Chigüi">' +
      '<span class="lp-globo">¡' + sal + '! ¿Qué reportamos hoy?</span>' +
      '<p>Reporta, gestiona y mide las novedades de documentos, entrega y cartera.</p>' +
      '<nav class="lp-accesos"><button class="lp-acc ancho" data-ir="com"><span class="ico">🚚</span><span><b>Soy COM</b><small>Reportar y consultar mis novedades</small></span><span class="fl">→</span></button>' +
      '<button class="lp-acc g" data-ir="gestion"><span class="ico">🗂️</span><span><b>Gestión</b><small>SAC · Cartera</small></span><span class="fl">→</span></button>' +
      '<button class="lp-acc a" data-ir="admin"><span class="ico">🛡️</span><span><b>Administración</b><small>Indicadores y control</small></span><span class="fl">→</span></button></nav></div>' +
      '<div class="lp-pie ent" style="--i:3">Uso interno · Gerencia Llanos</div></main>';
    animarFondo();
    FX.tilt($('#lpEsc'), 14);
    FX.magnetico($$('.lp-acc'));
    var ch = $('#lpChigui'); ch.onclick = function () { ch.classList.remove('saluda'); void ch.offsetWidth; ch.classList.add('saluda'); };
    $('[data-ir=com]').onclick = function (e) { ir(e, loginCom); };
    $('[data-ir=gestion]').onclick = function (e) { ir(e, function () { loginStaff('gestion'); }); };
    $('[data-ir=admin]').onclick = function (e) { ir(e, function () { loginStaff('admin'); }); };
  }

  /* ---------------- Ingreso COM: canal → clave del canal → COM ---------------- */
  function loginCom() {
    var ultimo = null; try { ultimo = JSON.parse(localStorage.getItem('nov_ultimoCom')); } catch (e) {}
    if (!ST.unidadSel && ultimo) ST.unidadSel = ultimo.unidad;
    ST.canalOk = null; ST.claveCanal = '';
    modoPortada(false);
    $app.innerHTML = '<header class="cabecera"><div class="fila"><img src="assets/escudo.webp" alt=""><div><h1>Novedades SAC</h1><div class="quien">Ingreso de COM</div></div><div class="sp"></div><button class="salir" data-volver>← Inicio</button></div><div class="soga"></div></header>' +
      '<main class="contenedor sin-nav vista-in">' +
      '<div class="titulo-sec"><span class="marca"></span><h2>1. Tu canal</h2></div>' +
      '<div class="chips" style="margin-bottom:22px">' + ST.cat.unidades.map(function (u) {
        return '<button class="chip' + (ST.unidadSel === u ? ' activo' : '') + '" data-unidad="' + esc(u) + '">' + esc(u) + '</button>';
      }).join('') + '</div>' +
      '<div id="paso3"></div></main>';
    $('[data-volver]').onclick = function (e) { ir(e, portada); };
    $$('[data-unidad]').forEach(function (b) { b.onclick = function () { ST.unidadSel = b.dataset.unidad; ST.comBuscarLista = ''; loginCom(); }; });
    if (ST.unidadSel) { ST.canalOk = ST.unidadSel; pintarListaCom(); }
  }
  function pintarClaveCanal() {
    $('#paso2').innerHTML = '<div class="titulo-sec"><span class="marca"></span><h2>2. Clave del canal ' + esc(ST.unidadSel) + '</h2></div>' +
      '<form class="tarjeta" id="fcanal" style="display:flex;gap:10px;align-items:center;margin-bottom:22px">' +
      '<input class="input" id="clc" type="password" autocomplete="current-password" placeholder="Clave del canal" required style="flex:1">' +
      '<button class="btn btn-oro" type="submit">Continuar</button></form>' +
      (API.demo ? '<p class="ayuda" style="margin:-12px 0 18px;color:var(--gris);font-size:13px">Demo: la clave de todos los canales es <b>demo</b></p>' : '');
    var inp = $('#clc'); setTimeout(function () { inp.focus(); }, 50);
    $('#fcanal').onsubmit = function (e) {
      e.preventDefault();
      var clave = inp.value.trim(); if (!clave) return;
      apiCarga('verificarCanal', { unidad: ST.unidadSel, clave: clave, dispositivo: dispositivo() }, 'Verificando canal…').then(function () {
        ST.canalOk = ST.unidadSel; ST.claveCanal = clave;
        $('#fcanal').innerHTML = '<span class="cliente-ok" style="font-size:15px">✓ Canal ' + esc(ST.unidadSel) + ' verificado</span>';
        pintarListaCom();
      }).catch(function (er) { toast(er.message, true); inp.select(); });
    };
  }
  function pintarListaCom() {
    var ultimo = null; try { ultimo = JSON.parse(localStorage.getItem('nov_ultimoCom')); } catch (e) {}
    var p = $('#paso3');
    p.innerHTML = '<div class="titulo-sec"><span class="marca"></span><h2>2. ¿Quién eres?</h2></div>' +
      '<input class="input buscador" id="bcom" placeholder="Buscar por código o zona…" value="' + esc(ST.comBuscarLista) + '">' +
      '<div class="lista-com" id="lcom"></div>';
    function pintar() {
      var q = ST.comBuscarLista.toLowerCase();
      var lista = ST.cat.coms.filter(function (c) { return c.unidad === ST.unidadSel && (c.codigo + ' ' + c.zona + ' ' + c.nombre).toLowerCase().indexOf(q) >= 0; });
      if (ultimo) lista.sort(function (a, b) { return (b.codigo === ultimo.codigo) - (a.codigo === ultimo.codigo); });
      $('#lcom').innerHTML = lista.map(function (c) {
        var yo = ultimo && ultimo.codigo === c.codigo;
        return '<button class="item-com' + (yo ? ' ultimo' : '') + '" data-com="' + esc(c.codigo) + '"><span class="av">' + esc(c.codigo.slice(-3)) + '</span><span><b>' + esc(c.nombre || c.codigo) + (yo ? ' <span class="tag-ultimo">último usado</span>' : '') + '</b><small>' + esc(c.nombre ? c.codigo + ' · ' : '') + esc(c.zona) + '</small></span></button>';
      }).join('') || '<div class="vacio">No hay COM que coincidan.</div>';
      $$('[data-com]').forEach(function (b) { b.onclick = function (e) { entrarCom(b.dataset.com, e); }; });
    }
    $('#bcom').oninput = function (e) { ST.comBuscarLista = e.target.value; pintar(); };
    pintar();
  }
  function entrarCom(codigo, ev) {
    var pos = ev ? { clientX: ev.clientX, clientY: ev.clientY } : null;
    apiCarga('loginCom', { codigo: codigo, unidad: ST.canalOk, clave: ST.claveCanal, dispositivo: dispositivo() }, 'Ingresando…').then(function (r) {
      guardarSesion(r); ST.claveCanal = '';
      localStorage.setItem('nov_ultimoCom', JSON.stringify({ codigo: r.usuario.codigo, unidad: r.usuario.unidad }));
      ST.comTab = 'nueva'; ir(pos, inicioCom);
    }).catch(function (e) { toast(e.message, true); });
  }

  /* ---------------- Ingreso Gestión (SAC / Cartera) y Administración ---------------- */
  function loginStaff(perfil) {
    modoPortada(true);
    var admin = perfil === 'admin', usuario = admin ? 'admin' : (ST.ultimoStaff || 'sac');
    $app.innerHTML = fondoLlano() + '<main class="lp-ui">' +
      '<div class="lp-esc ent" style="--i:0;width:min(130px,34vw)" id="lpEsc"><img src="assets/escudo.webp" alt=""></div>' +
      '<form class="lp-form ent" style="--i:1" id="fst"><h2>' + (admin ? '🛡️ Administración' : '🗂️ Gestión de novedades') + '</h2>' +
      (admin ? '' : '<div class="campo"><span class="etq">¿Quién ingresa?</span><div class="sino quien-es">' +
        '<button type="button" data-u="sac">🧾 SAC<small>Documentos y entrega</small></button>' +
        '<button type="button" data-u="cartera">💰 Cartera<small>Documentos y cartera</small></button></div></div>') +
      '<div class="campo"><label for="cl">Clave</label><input class="input" id="cl" type="password" autocomplete="current-password" required></div>' +
      '<button class="btn btn-oro btn-bloque" type="submit">Ingresar</button>' +
      (API.demo ? '<p class="ayuda" style="margin:12px 0 0;text-align:center;font-size:13px;color:var(--gris)">Demo: clave <b>demo</b></p>' : '') +
      '<button type="button" class="btn btn-linea btn-bloque" data-volver style="margin-top:10px">← Volver</button></form></main>';
    animarFondo(); FX.tilt($('#lpEsc'), 12);
    function marcar() { $$('[data-u]').forEach(function (b) { b.classList.toggle('activo', b.dataset.u === usuario); }); }
    $$('[data-u]').forEach(function (b) { b.onclick = function () { usuario = b.dataset.u; marcar(); $('#cl').focus(); }; }); marcar();
    $('[data-volver]').onclick = function (e) { ir(e, portada); };
    $('#fst').onsubmit = function (e) {
      e.preventDefault();
      var b = $('#fst [type=submit]'); b.disabled = true;
      var r0 = b.getBoundingClientRect(), pos = { clientX: r0.left + r0.width / 2, clientY: r0.top + r0.height / 2 };
      apiCarga('loginStaff', { usuario: usuario, clave: $('#cl').value, dispositivo: dispositivo() }, 'Verificando…').then(function (r) {
        if (!admin) ST.ultimoStaff = usuario;
        guardarSesion(r); ST.stFiltro = 'pendientes'; ir(pos, inicioStaff);
      }).catch(function (e) { toast(e.message, true); b.disabled = false; });
    };
  }

  /* =================== VISTA COM =================== */
  function inicioCom() {
    var u = ST.user; modoPortada(false);
    $app.innerHTML = cabecera(u.codigo + ' · ' + u.unidad) + '<main class="contenedor vista-in" id="vista"></main>' +
      '<nav class="nav-inf"><button data-tab="nueva"><span class="i">📝</span>Nueva novedad</button>' +
      '<button data-tab="lista"><span class="i">📋</span>Mis novedades<span class="badge" id="badge"></span></button></nav>';
    bindSalir();
    $$('[data-tab]').forEach(function (b) { b.onclick = function () { ST.comTab = b.dataset.tab; pintarCom(); }; });
    pintarCom();
    refrescarCom();
    clearInterval(ST.timer); ST.timer = setInterval(function () { if (!document.hidden && !$modal.innerHTML) refrescarCom(); }, 60000);
  }
  function refrescarCom(conAnillo) {
    var pr = conAnillo ? apiCarga('misNovedades', null, 'Cargando tus novedades…') : api('misNovedades');
    return pr.then(function (l) { ST.novs = l; pintarBadge(); if (ST.comTab === 'lista' && !$modal.innerHTML) pintarListaNovs(); }).catch(function () {});
  }
  function pintarBadge() {
    var n = ST.novs.filter(function (x) { return (x.estado === E.RES || x.estado === E.SEG) && !x.leidoCom; }).length;
    var b = $('#badge'); if (b) b.innerHTML = n ? '<span class="punto-nuevo">' + n + '</span>' : '';
  }
  function pintarCom() {
    $$('[data-tab]').forEach(function (b) { b.classList.toggle('activo', b.dataset.tab === ST.comTab); });
    if (ST.comTab === 'nueva') pintarNueva(); else { pintarListaNovs(); refrescarCom(true); }
    window.scrollTo(0, 0);
  }

  /* ----- Formulario (crear / editar) ----- */
  function comprimirFoto(file) {
    return new Promise(function (ok, ko) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var k = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        var d = c.toDataURL('image/jpeg', 0.72);
        if (d.length > 1400000) d = c.toDataURL('image/jpeg', 0.55);  // fotos con mucho detalle: se comprimen más
        if (!/^data:image\/jpeg/.test(d) || d.length > 2700000) return ko(new Error('No pudimos procesar esta imagen. Intenta con otra.'));
        ok(d);
      };
      img.onerror = function () { ko(new Error('No pudimos leer la imagen.')); };
      img.src = url;
    });
  }
  function formHTML(n) {
    n = n || {};
    return '<form id="fnov" novalidate>' +
      '<div class="campo"><label for="cc">Código del cliente</label><input class="input" id="cc" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="15" placeholder="Ej: 13173850" value="' + esc(n.codigoCliente) + '" autocomplete="off"><span id="cli-info" class="ayuda">Si lo escribes, buscamos el nombre del negocio automáticamente.</span></div>' +
      '<div class="campo"><label for="nc">Nombre del cliente / negocio *</label><input class="input" id="nc" maxlength="120" value="' + esc(n.nombreCliente) + '"></div>' +
      '<div class="campo"><span class="etq">Tipo de novedad *</span><div class="tipos">' +
      '<button type="button" class="tipo DOCUMENTOS ancho" data-tipo="DOCUMENTOS"><span class="ico">📄</span><b>Documentos</b><small>Facturas, remisiones, soportes, firmas…</small></button>' +
      '<button type="button" class="tipo ENTREGA" data-tipo="ENTREGA"><span class="ico">🚚</span><b>De la entrega</b><small>Entregas incompletas, faltantes, averías…</small></button>' +
      '<button type="button" class="tipo CARTERA" data-tipo="CARTERA"><span class="ico">💰</span><b>De cartera</b><small>Saldos, envase, pagos de crédito, descuentos, bonos…</small></button>' +
      '</div></div>' +
      '<div class="campo" id="c-motivo"></div>' +
      '<div class="campo"><label for="desc">Descripción de la novedad *</label><div class="dictado"><textarea class="input" id="desc" maxlength="2000" placeholder="Cuéntanos qué pasó…">' + esc(n.descripcion) + '</textarea>' +
      '<button type="button" class="mic" id="mic" title="Dictar por voz" aria-label="Dictar por voz">🎤</button></div>' +
      '<span class="ayuda" id="mic-ayuda">🎤 Toca el micrófono para dictar. También puedes usar el micrófono de tu teclado.</span></div>' +
      (n.id ? '' : '<div class="campo"><span class="etq">Foto (opcional)</span><div class="foto-btns" id="fotoBtn">' +
        '<label class="foto-btn"><input type="file" id="fotoCam" accept="image/*" capture="environment" hidden>📷 Tomar foto</label>' +
        '<label class="foto-btn"><input type="file" id="fotoGal" accept="image/*" hidden>🖼️ Subir de galería</label></div><div id="fotoPrev"></div></div>') +
      '<button class="btn btn-oro btn-bloque" type="submit" id="enviar">' + (n.id ? 'Guardar cambios' : 'Registrar novedad') + '</button></form>';
  }
  function bindForm(ctx, n, alEnviar) {
    n = n || {};
    var f = { tipo: n.tipo || '', motivo: n.motivo || '' };
    function pintarTipo() {
      $$('[data-tipo]', ctx).forEach(function (b) { b.classList.toggle('activo', b.dataset.tipo === f.tipo); });
      var cm = $('#c-motivo', ctx);
      if (!f.tipo) { cm.innerHTML = ''; return; }
      cm.innerHTML = '<span class="etq">Motivo *</span><div class="chips">' + ST.cat.motivos[f.tipo].map(function (m) {
        return '<button type="button" class="chip' + (f.motivo === m ? ' activo' : '') + '" data-motivo="' + esc(m) + '">' + esc(m) + '</button>';
      }).join('') + '</div>';
      $$('[data-motivo]', cm).forEach(function (b) { b.onclick = function () { f.motivo = b.dataset.motivo; pintarTipo(); }; });
    }
    $$('[data-tipo]', ctx).forEach(function (b) { b.onclick = function () { if (f.tipo !== b.dataset.tipo) f.motivo = ''; f.tipo = b.dataset.tipo; pintarTipo(); }; });
    pintarTipo();

    // Autocompletar cliente
    var tCli;
    $('#cc', ctx).oninput = function (e) {
      e.target.value = e.target.value.replace(/\D/g, '');
      clearTimeout(tCli); var v = e.target.value.trim(); var info = $('#cli-info', ctx);
      if (v.length < 4) { info.className = 'ayuda'; info.textContent = 'Si lo escribes, buscamos el nombre del negocio automáticamente.'; return; }
      tCli = setTimeout(function () {
        info.className = 'ayuda'; info.textContent = 'Buscando cliente…';
        api('cliente', { codigo: v }).then(function (c) {
          if ($('#cc', ctx).value.trim() !== v) return;
          if (c) { info.className = 'cliente-ok'; info.textContent = '✓ ' + c.nombre; $('#nc', ctx).value = c.nombre; }
          else { info.className = 'ayuda'; info.textContent = 'No lo encontramos en la base. Escribe el nombre abajo.'; }
        }).catch(function () { info.textContent = ''; });
      }, 450);
    };
    // Foto opcional (se comprime en el celular antes de enviarla)
    var foto = null;
    $$('#fotoCam, #fotoGal', ctx).forEach(function (inFoto) { inFoto.onchange = function () {
      var file = inFoto.files && inFoto.files[0]; if (!file) return;
      comprimirFoto(file).then(function (d) {
        foto = d;
        $('#fotoPrev', ctx).innerHTML = '<div class="foto-prev"><img src="' + d + '" alt="Foto adjunta"><button type="button" id="quitarFoto" aria-label="Quitar foto">✕</button></div>';
        $('#fotoBtn', ctx).classList.add('oculto');
        $('#quitarFoto', ctx).onclick = function () { foto = null; inFoto.value = ''; $('#fotoPrev', ctx).innerHTML = ''; $('#fotoBtn', ctx).classList.remove('oculto'); };
        $('#fotoPrev img', ctx).onclick = function () { verFotoGrande(d, 'Foto adjunta'); };
      }).catch(function (e) { toast(e.message, true); });
    }; });

    // Dictado por voz
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null, base = '';
    var mic = $('#mic', ctx), ta = $('#desc', ctx);
    if (!SR) { mic.classList.add('oculto'); $('#mic-ayuda', ctx).textContent = '🎤 Para dictar, usa el micrófono de tu teclado.'; }
    else mic.onclick = function () {
      if (rec) { rec.stop(); return; }
      rec = new SR(); rec.lang = 'es-CO'; rec.continuous = true; rec.interimResults = true;
      base = ta.value ? ta.value.replace(/\s*$/, ' ') : '';
      rec.onresult = function (ev) {
        var fin = '', tmp = '';
        for (var i = 0; i < ev.results.length; i++) { if (ev.results[i].isFinal) fin += ev.results[i][0].transcript; else tmp += ev.results[i][0].transcript; }
        ta.value = base + fin + tmp;
      };
      rec.onend = function () { rec = null; mic.classList.remove('escuchando'); mic.textContent = '🎤'; };
      rec.onerror = function (ev) { if (ev.error === 'not-allowed') toast('Permite el uso del micrófono para dictar.', true); };
      rec.start(); mic.classList.add('escuchando'); mic.textContent = '■';
    };

    $('#fnov', ctx).onsubmit = function (e) {
      e.preventDefault();
      if (rec) rec.stop();
      var datos = { codigoCliente: $('#cc', ctx).value.trim(), nombreCliente: $('#nc', ctx).value.trim(),
        tipo: f.tipo, motivo: f.motivo, descripcion: ta.value.trim() };
      if (!datos.codigoCliente && !datos.nombreCliente) { toast('Escribe el código o el nombre del cliente.', true); $('#cc', ctx).focus(); return; }
      if (!datos.tipo) return toast('Selecciona el tipo de novedad.', true);
      if (!datos.motivo) return toast('Selecciona el motivo.', true);
      if (datos.descripcion.length < 10) { toast('Describe la novedad con un poco más de detalle.', true); ta.focus(); return; }
      var b = $('#enviar', ctx); b.disabled = true; b.textContent = 'Enviando…';
      alEnviar(datos, foto).catch(function (er) { toast(er.message, true); }).then(function () { if (b.isConnected) { b.disabled = false; b.textContent = n.id ? 'Guardar cambios' : 'Registrar novedad'; } });
    };
  }

  function pintarNueva() {
    var v = $('#vista');
    v.innerHTML = '<div class="titulo-sec"><span class="marca"></span><h2>Nueva novedad</h2></div><div class="tarjeta" id="cform">' + formHTML() + '</div>';
    bindForm($('#cform'), null, function (datos, foto) {
      function enviar(conf) {
        return apiCarga('crear', { datos: datos, confirmarDuplicado: conf, foto: foto ? { datos: foto } : null }, foto ? 'Subiendo foto y registrando…' : 'Registrando novedad…').then(function (n) {
          ST.novs.unshift(n); exito(n);
        }).catch(function (e) {
          if (e.code === 'DUPLICADO') return confirmar(e.message, 'Registrar de todas formas').then(function (si) { if (si) return enviar(true); });
          throw e;
        });
      }
      return enviar(false);
    });
  }
  function exito(n) {
    var seg = 6, t = null;
    function irALista() {
      clearInterval(t); if (!$modal.innerHTML && ST.comTab === 'lista') return;
      cerrarModal(); ST.resaltar = n.id; ST.comFiltro = 'curso'; ST.comBuscar = ''; ST.comTab = 'lista'; pintarCom();
    }
    abrirModal('<h3>¡Listo!</h3>', '<div class="exito"><img src="assets/chigui.webp" alt=""><h2>Novedad registrada correctamente</h2>' +
      '<div class="idgrande">' + esc(n.id) + '</div><p style="margin:0 0 16px;color:var(--gris)">' + esc(n.tipoNombre) + ' · ' + esc(n.motivo) + '<br>Te avisaremos aquí cuando tenga respuesta.</p>' +
      '<button class="btn btn-oro btn-bloque" data-ver>Ver en mis novedades · <span id="cuenta">' + seg + '</span> s</button></div>', function (c) {
      $('[data-ver]', c).onclick = irALista;
    });
    t = setInterval(function () {
      seg--; var el = $('#cuenta'); if (el) el.textContent = seg;
      if (seg <= 0 || !$modal.innerHTML) irALista();
    }, 1000);
  }

  /* ----- Mis novedades ----- */
  var GRUPOS_COM = {
    curso: { t: 'En curso', f: function (n) { return n.estado === E.REG || n.estado === E.REV || n.estado === E.SEG; } },
    resp: { t: 'Respondidas', f: function (n) { return n.estado === E.RES; } },
    cerr: { t: 'Cerradas', f: function (n) { return n.estado === E.CER; } },
    todas: { t: 'Todas', f: function () { return true; } }
  };
  function pintarListaNovs() {
    var v = $('#vista'); if (!v) return;
    var q = ST.comBuscar.toLowerCase();
    var lista = ST.novs.filter(GRUPOS_COM[ST.comFiltro].f).filter(function (n) {
      return !q || (n.id + ' ' + n.nombreCliente + ' ' + n.codigoCliente + ' ' + n.descripcion).toLowerCase().indexOf(q) >= 0;
    });
    v.innerHTML = '<div class="titulo-sec"><span class="marca"></span><h2>Mis novedades</h2></div>' +
      '<div class="segmento">' + Object.keys(GRUPOS_COM).map(function (k) {
        return '<button data-g="' + k + '" class="' + (ST.comFiltro === k ? 'activo' : '') + '">' + GRUPOS_COM[k].t + '<span class="n">' + ST.novs.filter(GRUPOS_COM[k].f).length + '</span></button>';
      }).join('') + '</div>' +
      '<input class="input buscador" id="bnov" placeholder="🔎 Buscar por DT, NOV, cliente…" value="' + esc(ST.comBuscar) + '">' +
      '<div class="novs" id="lnovs">' + (lista.length ? lista.map(tarjetaNov).join('') :
        '<div class="vacio"><img src="assets/chigui.webp" alt=""><b>Nada por aquí</b>No tienes novedades en esta sección.</div>') + '</div>';
    $$('[data-g]').forEach(function (b) { b.onclick = function () { ST.comFiltro = b.dataset.g; pintarListaNovs(); }; });
    var bn = $('#bnov'); bn.oninput = function (e) { ST.comBuscar = e.target.value; var pos = e.target.selectionStart; pintarListaNovs(); var nb = $('#bnov'); nb.focus(); nb.setSelectionRange(pos, pos); };
    $$('[data-nov]').forEach(function (b) { b.onclick = function () { detalleCom(b.dataset.nov); }; });
    // Resalta unos segundos la novedad recién creada, para que el COM vea que ya quedó y no la repita
    if (ST.resaltar) {
      var card = $$('[data-nov]').filter(function (b) { return b.dataset.nov === ST.resaltar; })[0];
      if (card) {
        card.classList.add('recien'); card.insertAdjacentHTML('afterbegin', '<span class="recien-tag">✓ Recién registrada</span>');
        setTimeout(function () { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 80);
        clearTimeout(ST.tResaltar); ST.tResaltar = setTimeout(function () { ST.resaltar = null; $$('.nov.recien').forEach(function (x) { x.classList.remove('recien'); var tg = $('.recien-tag', x); if (tg) tg.remove(); }); }, 6000);
      }
    }
  }
  function tarjetaNov(n) {
    var nuevo = (n.estado === E.RES || n.estado === E.SEG) && !n.leidoCom;
    return '<button class="nov ' + esc(n.tipo) + '" data-nov="' + esc(n.id) + '">' +
      (nuevo ? '<span class="nuevo punto-nuevo">Respuesta nueva</span>' : '') +
      '<div class="arriba"><span class="id">' + esc(n.id) + tagPrueba(n) + '</span>' + (nuevo ? '' : pill(n.estado)) + '</div>' +
      '<div class="cli">' + clienteTxt(n) + (n.tieneFoto ? ' <span title="Tiene foto">📷</span>' : '') + '</div>' +
      '<div class="desc">' + esc(n.descripcion) + '</div>' +
      '<div class="meta"><span>' + (ICONO[n.tipo] || '') + ' ' + esc(n.motivo) + '</span><span>🕒 ' + fecha(n.fechaRegistro) + '</span>' +
      (n.editada ? '<span class="marca-editada">Editada</span>' : '') + marcaReab(n) + marcaResuelta(n) + '</div></button>';
  }

  function lineaTiempo(n) {
    var pasos = [n.reabierta ? ['↩', 'Reabierta (rev. ' + n.revision + ')', n.fechaReapertura] : ['📝', 'Registrada', n.fechaRegistro], ['🔍', 'En revisión', n.fechaToma], ['💬', 'Respondida', n.fechaRespuesta], ['✅', 'Cerrada', n.fechaCalif]];
    return '<div class="linea-tiempo">' + pasos.map(function (p) {
      return '<div class="paso' + (p[2] ? ' hecho' : '') + '"><div class="bola">' + p[0] + '</div>' + p[1] + '<small>' + (p[2] ? fecha(p[2]) : '') + '</small></div>';
    }).join('') + '</div>';
  }
  function bloqueDatos(n, staff) {
    return '<div class="tarjeta datos">' +
      '<div><small>Tipo</small><span><span class="tipo-tag ' + esc(n.tipo) + '">' + esc(n.tipoNombre) + '</span></span></div>' +
      '<div><small>Motivo</small><span>' + esc(n.motivo) + '</span></div>' +
      '<div><small>Cliente</small><span>' + esc(n.nombreCliente || '—') + (n.codigoCliente ? ' · ' + esc(n.codigoCliente) : '') + '</span></div>' +
      (staff ? '<div><small>COM</small><span>' + esc(n.comCodigo) + (n.comNombre ? ' · ' + esc(n.comNombre) : '') + '</span></div><div><small>Unidad</small><span>' + esc(n.unidad) + '</span></div>' : '') +
      '<div><small>Registrada</small><span>' + fecha(n.fechaRegistro) + '</span></div>' +
      (n.responsable ? '<div><small>Responsable</small><span>' + esc(n.responsable) + '</span></div>' : '') +
      '<div class="full"><small>Descripción</small><span class="texto-largo" style="font-weight:600">' + esc(n.descripcion) + '</span></div>' +
      (n.editada ? '<div class="full"><span class="marca-editada">✏️ Editada por el COM ' + n.ediciones + (n.ediciones === 1 ? ' vez' : ' veces') + ' · última: ' + fecha(n.fechaUltEdicion) + '</span></div>' : '') +
      (n.tieneFoto ? '<div class="full"><small>Foto</small><div id="fotoBox"><button class="btn btn-linea btn-chico" id="verFoto">📷 Ver foto</button></div></div>' : '') +
      '</div>';
  }
  // Visor de fotos: pantalla completa, zoom con botones / rueda del mouse / doble clic, y arrastrar para moverse
  function verFotoGrande(src, titulo) {
    var v = document.createElement('div'); v.className = 'visor';
    v.innerHTML = '<div class="visor-bar"><b>' + esc(titulo || 'Foto') + '</b><span class="sp"></span>' +
      '<button data-z="-1" title="Alejar">−</button><span class="visor-pct">100%</span><button data-z="1" title="Acercar">+</button>' +
      '<button data-z="0" title="Ajustar">⤢</button><button data-x title="Cerrar (Esc)">✕</button></div>' +
      '<div class="visor-area"><img src="' + src + '" alt="" draggable="false"></div>';
    document.body.appendChild(v);
    var img = $('img', v), area = $('.visor-area', v), z = 1, x = 0, y = 0, arr = null;
    function pintar() { img.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + z + ')'; $('.visor-pct', v).textContent = Math.round(z * 100) + '%'; area.classList.toggle('zoom', z > 1); }
    function zoom(f) { z = Math.max(1, Math.min(6, z * f)); if (z === 1) { x = 0; y = 0; } pintar(); }
    function cerrar() { v.remove(); document.removeEventListener('keydown', tecla, true); }
    function tecla(e) { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } else if (e.key === '+') zoom(1.25); else if (e.key === '-') zoom(0.8); }
    document.addEventListener('keydown', tecla, true);
    $$('[data-z]', v).forEach(function (b) { b.onclick = function () { var k = b.dataset.z; if (k === '0') { z = 1; x = 0; y = 0; pintar(); } else zoom(k === '1' ? 1.4 : 1 / 1.4); }; });
    $('[data-x]', v).onclick = cerrar;
    area.addEventListener('wheel', function (e) { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
    area.addEventListener('dblclick', function () { if (z > 1) { z = 1; x = 0; y = 0; pintar(); } else zoom(2.5); });
    area.addEventListener('pointerdown', function (e) { if (z <= 1) return; arr = { px: e.clientX, py: e.clientY, x: x, y: y }; area.setPointerCapture(e.pointerId); });
    area.addEventListener('pointermove', function (e) { if (!arr) return; x = arr.x + e.clientX - arr.px; y = arr.y + e.clientY - arr.py; pintar(); });
    area.addEventListener('pointerup', function () { arr = null; });
    area.addEventListener('click', function (e) { if (e.target === area && z === 1) cerrar(); });
  }
  function bindFoto(c, n) {
    var be = $('#verEvid', c);
    if (be) be.onclick = function () {
      be.disabled = true;
      apiCarga('foto', { id: n.id, cual: 'evidencia' }, 'Cargando evidencia…').then(function (src) {
        $('#evidBox', c).innerHTML = '<img class="foto-nov" src="' + src + '" alt="Evidencia de la respuesta ' + esc(n.id) + '"><div class="ayuda" style="font-size:12px;color:var(--gris)">🔍 Toca la imagen para verla en grande y hacer zoom.</div>';
        $('#evidBox img', c).onclick = function () { verFotoGrande(src, 'Evidencia · ' + n.id); };
      }).catch(function (e) { toast(e.message, true); be.disabled = false; });
    };
    var b = $('#verFoto', c); if (!b) return;
    b.onclick = function () {
      apiCarga('foto', { id: n.id }, 'Cargando foto…').then(function (src) {
        $('#fotoBox', c).innerHTML = '<img class="foto-nov" src="' + src + '" alt="Foto de la novedad ' + esc(n.id) + '"><div class="ayuda" style="font-size:12px;color:var(--gris)">🔍 Haz clic en la foto para verla en grande y hacer zoom.</div>';
        $('#fotoBox img', c).onclick = function () { verFotoGrande(src, 'Foto · ' + n.id); };
      }).catch(function (e) { toast(e.message, true); });
    };
  }
  function bloqueRespuesta(n) {
    if (!n.respuesta) return '';
    return '<div class="respuesta"><h4>💬 Respuesta de ' + esc(n.responsable) + (n.reabierta ? ' · revisión ' + n.revision : '') + '</h4><div class="texto-largo">' + esc(n.respuesta) + '</div>' +
      (n.tieneEvidencia ? '<div id="evidBox" style="margin-top:10px"><button class="btn btn-linea btn-chico" id="verEvid">📎 Ver evidencia</button></div>' : '') +
      '<div class="ayuda" style="margin-top:8px;font-size:12.5px;color:var(--gris)">' + fecha(n.fechaRespuesta) + ' · tiempo de respuesta: <b>' + horas(n.hRespuesta) + '</b></div></div>';
  }
  function bloqueCalif(n) {
    if (n.resuelta === null) return '';
    return '<div class="tarjeta cierre ' + (n.resuelta ? 'si' : 'no') + '"><div class="etq">¿Se resolvió la novedad? (respuesta del COM)</div>' +
      '<div class="cierre-res">' + (n.resuelta ? '✅ Sí, quedó resuelta' : '❌ No quedó resuelta') + '</div>' +
      (n.comentarioCalif ? '<div class="texto-largo" style="margin-top:6px">“' + esc(n.comentarioCalif) + '”</div>' : '') +
      '<div class="ayuda" style="margin-top:6px;font-size:12px;color:var(--gris)">' + fecha(n.fechaCalif) + '</div></div>';
  }
  // Aviso de caso reabierto: qué dijo el COM y su nueva evidencia
  function avisoReabierta(n) {
    if (!n.reabierta || !n.rondas.length) return '';
    var u = n.rondas[n.rondas.length - 1], i = n.rondas.length - 1;
    return '<div class="reab-aviso"><div class="reab-tit">↩ Caso reabierto · revisión ' + n.revision + '</div>' +
      '<div>El COM indicó que <b>no quedó resuelta</b> la respuesta anterior (' + fecha(u.fechaReapertura) + '):</div>' +
      '<div class="texto-largo reab-com">“' + esc(u.comentarioCom) + '”</div>' +
      '<button class="btn btn-linea btn-chico" data-rf="' + i + '|reapertura">📎 Ver nueva evidencia del COM</button><div class="rf-box"></div>' +
      '<div class="ayuda" style="font-size:12px;margin-top:6px">Revisa abajo la trazabilidad completa de las revisiones anteriores.</div></div>';
  }
  // Trazabilidad: cada revisión anterior (respuesta, evidencia, cuestionario) y cada reapertura del COM
  function bloqueTrazabilidad(n, staff) {
    if (!n.rondas || !n.rondas.length) return '';
    var html = n.rondas.map(function (r, i) {
      var cq = staff && r.cuestionario ? bloqueCuestionario({ cuestionario: r.cuestionario, tipo: n.tipo, motivo: n.motivo, resultadoSeguimiento: r.resultadoSeguimiento, fechaSeguimiento: r.fechaSeguimiento }) : '';
      return '<div class="tz-paso"><div class="tz-bola">' + (i + 1) + '</div><div class="tz-cuerpo">' +
        '<div class="tz-tit">Revisión ' + (i + 1) + ' <small>' + (i === 0 ? 'registrada' : 'reabierta') + ' ' + fecha(r.inicio) + '</small></div>' +
        (r.respuesta ? '<div class="tz-resp"><b>💬 ' + esc(r.responsable || 'Respuesta') + '</b> <small>' + fecha(r.fechaRespuesta) + '</small>' + (r.slaCumple === true ? ' <span class="sla ok">✓ en plazo</span>' : r.slaCumple === false ? ' <span class="sla fuera">✗ fuera de plazo</span>' : '') + '<div class="texto-largo">' + esc(r.respuesta) + '</div>' +
          (r.evidenciaId ? '<button class="btn btn-linea btn-chico" data-rf="' + i + '|evidencia">📎 Ver evidencia de la respuesta</button><div class="rf-box"></div>' : '') + '</div>' : '') +
        (cq ? '<details class="tz-cq"><summary>📋 Ver cuestionario de esta revisión</summary>' + cq + '</details>' : '') +
        '<div class="tz-reab"><b>↩ El COM reabrió el caso</b> <small>' + fecha(r.fechaReapertura) + '</small><div class="texto-largo">“' + esc(r.comentarioCom) + '”</div>' +
          (r.fotoReaperturaId ? '<button class="btn btn-linea btn-chico" data-rf="' + i + '|reapertura">📎 Ver evidencia enviada por el COM</button><div class="rf-box"></div>' : '') + '</div>' +
        '</div></div>';
    }).join('');
    return '<div class="tarjeta tz"><div class="etq" style="margin-bottom:10px">🧭 Trazabilidad del caso <span class="sub-cod">· ' + n.rondas.length + (n.rondas.length === 1 ? ' reapertura' : ' reaperturas') + '</span></div>' + html +
      '<div class="tz-paso actual"><div class="tz-bola">' + n.revision + '</div><div class="tz-cuerpo"><div class="tz-tit">Revisión ' + n.revision + ' (actual) <small>' + esc(n.estado) + '</small></div></div></div></div>';
  }
  function bindRondas(c, n) {
    $$('[data-rf]', c).forEach(function (b) {
      b.onclick = function () {
        var x = b.dataset.rf.split('|'), box = b.nextElementSibling; b.disabled = true;
        apiCarga('foto', { id: n.id, cual: 'ronda', i: Number(x[0]), k: x[1] }, 'Cargando imagen…').then(function (src) {
          var tit = (x[1] === 'reapertura' ? 'Evidencia del COM' : 'Evidencia de la respuesta') + ' · revisión ' + (Number(x[0]) + 1);
          box.innerHTML = '<img class="foto-nov" src="' + src + '" alt="' + esc(tit) + '">'; b.remove();
          $('img', box).onclick = function () { verFotoGrande(src, tit + ' · ' + n.id); };
        }).catch(function (e) { toast(e.message, true); b.disabled = false; });
      };
    });
  }
  function bloqueHistorial() { return '<details class="tarjeta" id="hist"><summary class="etq" style="cursor:pointer">🕓 Historial de cambios</summary><div class="historial" style="margin-top:12px">' + cargando() + '</div></details>'; }
  function cargarHistorial(c, id) {
    var d = $('#hist', c); if (!d) return;
    d.addEventListener('toggle', function () {
      if (!d.open || d.dataset.ok) return; d.dataset.ok = 1;
      api('historial', { id: id }).then(function (hs) {
        $('.historial', d).innerHTML = hs.map(function (h) {
          return '<div class="h"><div><b>' + esc(h.accion) + '</b> · ' + esc(h.actor) + '<small>' + fecha(h.fecha) + '</small>' + (h.detalle ? '<small>' + esc(h.detalle) + '</small>' : '') + '</div></div>';
        }).join('') || 'Sin registros.';
      }).catch(function (e) { $('.historial', d).textContent = e.message; });
    });
  }
  function reemplazar(n) { ST.novs = ST.novs.map(function (x) { return x.id === n.id ? n : x; }); }

  function detalleCom(id) {
    var n = ST.novs.filter(function (x) { return x.id === id; })[0]; if (!n) return;
    var califica = n.estado === E.RES;
    abrirModal('<h3>' + esc(n.id) + '</h3>' + pill(n.estado),
      '<div class="tarjeta">' + lineaTiempo(n) + bloquePlazo(n, false) + '</div>' +
      (n.enSeguimiento ? '<div class="seg-aviso com">🔁 <b>Se le hará seguimiento a tu novedad</b><br>Fecha de compromiso: <b>' + fmtDiaTxt(n.fechaCompromiso) + '</b>. Cuando se complete te avisaremos aquí para que confirmes si se resolvió.</div>' : '') +
      (n.reabierta && n.estado !== E.CER ? '<div class="reab-aviso com">↩ <b>Reabriste este caso</b> · revisión ' + n.revision + '. SAC o Cartera lo revisarán de nuevo con tu nueva evidencia.</div>' : '') +
      bloqueRespuesta(n) +
      (califica ? '<div class="tarjeta" style="text-align:center"><div class="etq" style="margin-bottom:10px;font-size:16px">¿Resolvimos tu novedad?</div>' +
        '<div class="sino"><button data-r="si" class="si">✅ Sí</button><button data-r="no" class="no">❌ No</button></div>' +
        '<textarea class="input oculto" id="ccal" placeholder="Comentario (opcional)" style="min-height:80px;margin:12px 0 0"></textarea>' +
        (n.puedeReabrir ? '<div class="reab-op oculto" id="reabOp"><div class="reab-op-tit">¿Quieres que revisemos tu caso de nuevo?</div>' +
          '<div class="ayuda">Adjunta una <b>nueva evidencia</b> y cuéntanos qué faltó: el caso se <b>reabre</b> y vuelve a SAC o Cartera. Si no adjuntas nada, la novedad se cierra como no resuelta.</div>' +
          htmlEvidencia('rp', '📎 Nueva evidencia <span class="sub-cod">· la verán SAC o Cartera</span>') + '</div>' : '') +
        '<button class="btn btn-oro btn-bloque oculto" id="bcal" style="margin-top:12px">Enviar y cerrar novedad</button></div>' : '') +
      bloqueCalif(n) + bloqueTrazabilidad(n, false) + bloqueDatos(n, false) +
      (n.puedeEditar ? '<button class="btn btn-linea btn-bloque" id="bedit">✏️ Editar (disponible hasta ' + fecha(n.editableHasta) + ')</button>' : '') +
      bloqueHistorial(),
      function (c) {
        cargarHistorial(c, n.id); bindFoto(c, n); bindRondas(c, n);
        if (califica) {
          var val = null, ta = $('#ccal', c), bt = $('#bcal', c), op = $('#reabOp', c), evRp = null;
          function textoBoton() {
            var reab = val === false && !!evRp;
            bt.textContent = reab ? '↩ Reabrir caso para nueva revisión' : val === false ? 'Cerrar como no resuelta' : 'Enviar y cerrar novedad';
            ta.placeholder = val ? 'Comentario (opcional)' : reab ? 'Cuéntanos qué faltó (obligatorio para reabrir)' : 'Comentario (opcional): ¿qué faltó?';
          }
          if (op) bindEvidencia(c, 'rp', null, function (d) { evRp = d; textoBoton(); });
          $$('[data-r]', c).forEach(function (b) {
            b.onclick = function () {
              val = b.dataset.r === 'si';
              $$('[data-r]', c).forEach(function (x) { x.classList.toggle('activo', x === b); });
              ta.classList.remove('oculto'); bt.classList.remove('oculto');
              if (op) op.classList.toggle('oculto', val);
              textoBoton();
            };
          });
          bt.onclick = function () {
            if (val === null) { toast('Responde si se resolvió: Sí o No.', true); return; }
            var reab = val === false && !!evRp;
            if (reab && ta.value.trim().length < 10) { ta.focus(); toast('Para reabrir, cuéntanos qué faltó (mínimo 10 caracteres).', true); return; }
            bt.disabled = true;
            apiCarga('calificar', { id: n.id, resuelta: val, comentario: ta.value, reabrir: reab, evidencia: reab ? { datos: evRp } : null },
              reab ? 'Subiendo evidencia y reabriendo el caso…' : 'Cerrando novedad…').then(function (r) {
              reemplazar(r); pintarBadge();
              toast(reab ? 'Caso reabierto. SAC o Cartera lo revisarán de nuevo.' : val ? '¡Qué bien! La novedad quedó cerrada como resuelta.' : 'Gracias. Quedó registrado que no se resolvió.');
              detalleCom(r.id); pintarListaNovs();
            }).catch(function (e) { toast(e.message, true); bt.disabled = false; });
          };
        }
        if (n.puedeEditar) $('#bedit', c).onclick = function () { editarCom(n); };
      });
    if ((n.estado === E.RES || n.estado === E.SEG) && !n.leidoCom) {
      n.leidoCom = true; pintarBadge(); pintarListaNovs();
      api('marcarLeida', { id: n.id }).catch(function () {});
    }
  }
  function editarCom(n) {
    abrirModal('<h3>Editar ' + esc(n.id) + '</h3>', '<div class="ayuda" style="color:var(--gris)">Quien responde verá que la novedad fue editada.</div><div class="tarjeta" id="cform">' + formHTML(n) + '</div>', function (c) {
      bindForm($('#cform', c), n, function (datos) {
        return apiCarga('editar', { id: n.id, datos: datos }, 'Guardando cambios…').then(function (r) { reemplazar(r); toast('Cambios guardados.'); detalleCom(r.id); pintarListaNovs(); });
      });
    });
  }

  /* =================== VISTA SAC / CARTERA / ADMIN =================== */
  var GRUPOS_ST = {
    pendientes: { t: 'Pendientes', f: function (n) { return n.estado === E.REG || n.segVencido; } },
    revision: { t: 'En revisión', f: function (n) { return n.estado === E.REV; } },
    seguimiento: { t: 'En seguimiento', f: function (n) { return n.estado === E.SEG; } },
    respondidas: { t: 'Respondidas', f: function (n) { return n.estado === E.RES; } },
    cerradas: { t: 'Cerradas', f: function (n) { return n.estado === E.CER; } },
    todas: { t: 'Todas', f: function () { return true; } }
  };
  function inicioStaff() {
    var u = ST.user;
    var area = u.rol === 'ADMIN' ? 'todas las novedades' : u.rol === 'SAC' ? 'documentos y entrega' : 'documentos y cartera';
    modoPortada(false); document.body.classList.add('modo-staff');
    $app.innerHTML = cabecera(u.nombre + ' · ' + area) + '<main class="contenedor ancho staff vista-in" id="vista">' + cargando('Cargando novedades…') + '</main>';
    bindSalir();
    refrescarStaff(true);
    clearInterval(ST.timer); ST.timer = setInterval(function () {
      var ae = document.activeElement, escribiendo = ae && ae.closest && ae.closest('#panelDet');
      if (!document.hidden && !$modal.innerHTML && !escribiendo) refrescarStaff();
    }, 60000);
  }
  function refrescarStaff(conAnillo) {
    var pr = conAnillo ? apiCarga('bandeja', null, 'Cargando novedades…') : api('bandeja');
    return pr.then(function (l) { ST.novs = l; pintarStaff(); }).catch(function (e) { toast(e.message, true); });
  }
  function promedio(arr) { return arr.length ? arr.reduce(function (a, b) { return a + b; }, 0) / arr.length : null; }
  function diaBogota(d) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d)); }
  var fmtDia = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short' });
  var COLOR_AREA = { ENTREGA: '#1747C9', CARTERA: '#C98A00', DOCUMENTOS: '#7C3AED' };
  var NOMBRE_AREA = { ENTREGA: 'SAC · Entrega', CARTERA: 'Cartera', DOCUMENTOS: 'Documentos' };

  // Barras horizontales: cuántas novedades por área
  function graficoAreas(base) {
    var tipos = ['ENTREGA', 'CARTERA', 'DOCUMENTOS'];
    var cuenta = {}; tipos.forEach(function (k) { cuenta[k] = 0; }); base.forEach(function (n) { if (cuenta[n.tipo] != null) cuenta[n.tipo]++; });
    var max = Math.max(1, Math.max.apply(null, tipos.map(function (k) { return cuenta[k]; })));
    return '<div class="graf tarjeta"><div class="graf-tit">Novedades por área</div><div class="barras">' + tipos.map(function (k) {
      var pct = base.length ? Math.round(cuenta[k] * 100 / base.length) : 0;
      return '<div class="barra-fila" title="' + NOMBRE_AREA[k] + ': ' + cuenta[k] + ' (' + pct + '%)"><span class="barra-lbl">' + ICONO[k] + ' ' + NOMBRE_AREA[k] + '</span>' +
        '<span class="barra-pista"><span class="barra" style="width:' + (cuenta[k] / max * 100) + '%;background:' + COLOR_AREA[k] + '"></span></span>' +
        '<span class="barra-val"><b>' + cuenta[k] + '</b> · ' + pct + '%</span></div>';
    }).join('') + '</div></div>';
  }

  // Cantidad de novedades por motivo, agrupadas por área (incluye motivos sin casos)
  function graficoMotivos(base) {
    var tipos = ['DOCUMENTOS', 'ENTREGA', 'CARTERA'];
    var grupos = tipos.map(function (k) {
      var sub = base.filter(function (n) { return n.tipo === k; });
      var filas = NovCore.MOTIVOS[k].map(function (m) { return { m: m, n: sub.filter(function (x) { return x.motivo === m; }).length }; })
        .sort(function (a, b) { return b.n - a.n; });
      return { k: k, tot: sub.length, filas: filas };
    });
    var max = Math.max(1, Math.max.apply(null, grupos.map(function (g) { return g.filas.length ? g.filas[0].n : 0; })));
    return '<div class="graf tarjeta"><div class="graf-tit">Novedades por motivo<span class="leyenda">' + base.length + ' casos · % dentro de cada área</span></div><div class="mot-grid">' +
      grupos.map(function (g) {
        return '<div class="mot-col"><div class="mot-tit"><i style="background:' + COLOR_AREA[g.k] + '"></i>' + ICONO[g.k] + ' ' + NOMBRE_AREA[g.k] + '<b>' + g.tot + '</b></div>' +
          g.filas.map(function (f) {
            var pct = g.tot ? Math.round(f.n * 100 / g.tot) : 0;
            return '<div class="cal-fila' + (f.n ? '' : ' cero') + '" title="' + esc(f.m) + ': ' + f.n + ' (' + pct + '% de ' + NOMBRE_AREA[g.k] + ')"><span class="cal-lbl">' + esc(f.m) + '</span>' +
              '<span class="cal-pista"><span class="cal-barra" style="width:' + (f.n / max * 100) + '%;background:' + COLOR_AREA[g.k] + '"></span></span><span class="cal-val"><b>' + f.n + '</b> · ' + pct + '%</span></div>';
          }).join('') + '</div>';
      }).join('') + '</div></div>';
  }

  // Tendencia diaria (últimos 14 días): cargadas vs resueltas (confirmadas "Sí" por el COM)
  function graficoTendencia(base) {
    var D = 14, dias = [], hoy = Date.now();
    for (var i = D - 1; i >= 0; i--) { var f = new Date(hoy - i * 864e5); dias.push({ k: diaBogota(f), f: f, c: 0, r: 0 }); }
    var idx = {}; dias.forEach(function (d, i) { idx[d.k] = i; });
    base.forEach(function (n) {
      var a = idx[diaBogota(n.fechaRegistro)]; if (a != null) dias[a].c++;
      if (n.resuelta === true && n.fechaCalif) { var b = idx[diaBogota(n.fechaCalif)]; if (b != null) dias[b].r++; }
    });
    var v = $('#vista'), anchoDisp = v ? v.clientWidth : 1200;
    // El gráfico se dibuja al ancho real disponible para que no se "infle" en monitores grandes
    var W = Math.max(560, Math.round(anchoDisp - 100)), H = 240, L = 34, R = 26, T = 14, B = 30;
    var max = Math.max(2, Math.max.apply(null, dias.map(function (d) { return Math.max(d.c, d.r); })));
    var paso = Math.ceil(max / 4); max = paso * 4;
    function x(i) { return L + i * (W - L - R) / (D - 1); }
    function y(v) { return T + (H - T - B) * (1 - v / max); }
    var grid = '', ejeX = '', hit = '';
    for (var g = 0; g <= max; g += paso) grid += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(g) + '" y2="' + y(g) + '" class="g-linea"/><text x="' + (L - 8) + '" y="' + (y(g) + 4) + '" class="g-txt" text-anchor="end">' + g + '</text>';
    dias.forEach(function (d, i) {
      if (i % 2 === (D - 1) % 2) ejeX += '<text x="' + x(i) + '" y="' + (H - 8) + '" class="g-txt" text-anchor="' + (i === D - 1 ? 'end' : 'middle') + '">' + fmtDia.format(d.f).replace('.', '') + '</text>';
      var w = (W - L - R) / (D - 1);
      hit += '<g class="g-dia"><rect x="' + (x(i) - w / 2) + '" y="' + T + '" width="' + w + '" height="' + (H - T - B) + '" fill="transparent"/>' +
        '<line x1="' + x(i) + '" x2="' + x(i) + '" y1="' + T + '" y2="' + (H - B) + '" class="g-cruz"/>' +
        '<title>' + fmtDia.format(d.f) + ': ' + d.c + ' cargadas · ' + d.r + ' resueltas</title></g>';
    });
    function serie(k, cls) {
      var pts = dias.map(function (d, i) { return x(i) + ',' + y(d[k]); }).join(' ');
      return '<polyline points="' + pts + '" class="' + cls + '"/>' + dias.map(function (d, i) { return '<circle cx="' + x(i) + '" cy="' + y(d[k]) + '" r="4" class="' + cls + '-p"/>'; }).join('');
    }
    var totC = dias.reduce(function (a, d) { return a + d.c; }, 0), totR = dias.reduce(function (a, d) { return a + d.r; }, 0);
    return '<div class="graf tarjeta"><div class="graf-tit">Tendencia diaria · últimos 14 días' +
      '<span class="leyenda"><i style="background:#1747C9"></i>Cargadas (' + totC + ')<i style="background:#0F9D8A"></i>Resueltas (' + totR + ')</span></div>' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" class="svg-tend" role="img" aria-label="Novedades cargadas y resueltas por día">' + grid + ejeX +
      serie('c', 's-carg') + serie('r', 's-res') + hit + '</svg></div>';
  }

  // Barras horizontales apiladas: estados por área, filtrable por fecha de registro
  // Estados exclusivos (cada novedad cae en uno solo)
  var ESTADOS_G = [[E.REG, 'Pendientes', '#D99A00'], [E.REV, 'En revisión', '#1747C9'], [E.SEG, 'En seguimiento', '#E0612B'], [E.RES, 'Respondidas', '#0F9D8A'], [E.CER, 'Cerradas', '#7C3AED']];
  function graficoEstados(base) {
    var d0 = ST.fDesde ? new Date(ST.fDesde + 'T00:00:00-05:00') : null, d1 = ST.fHasta ? new Date(ST.fHasta + 'T23:59:59-05:00') : null;
    var en = base.filter(function (n) { var f = new Date(n.fechaRegistro); return (!d0 || f >= d0) && (!d1 || f <= d1); });
    var filas = [['Total', null], ['SAC · Entrega', 'ENTREGA'], ['Cartera', 'CARTERA'], ['Documentos', 'DOCUMENTOS']];
    var datos = filas.map(function (f) {
      var sub = en.filter(function (n) { return !f[1] || n.tipo === f[1]; });
      return { lbl: f[0], tot: sub.length, c: ESTADOS_G.map(function (e) { return sub.filter(function (n) { return n.estado === e[0]; }).length; }) };
    });
    var max = Math.max(1, datos[0].tot);
    return '<div class="graf tarjeta"><div class="graf-tit">Novedades por estado' +
      '<span class="leyenda">' + ESTADOS_G.map(function (e) { return '<i style="background:' + e[2] + '"></i>' + e[1]; }).join('') + '</span></div>' +
      '<div class="fechas"><label>Desde <input type="date" class="input" id="fDesde" value="' + esc(ST.fDesde || '') + '"></label>' +
      '<label>Hasta <input type="date" class="input" id="fHasta" value="' + esc(ST.fHasta || '') + '"></label>' +
      '<button class="btn btn-linea btn-chico" data-rango="7">7 días</button><button class="btn btn-linea btn-chico" data-rango="30">30 días</button><button class="btn btn-linea btn-chico" data-rango="0">Todo</button></div>' +
      '<div class="apiladas">' + datos.map(function (d) {
        return '<div class="ap-fila"><span class="ap-lbl">' + esc(d.lbl) + '</span><span class="ap-pista">' +
          d.c.map(function (v, i) { return v ? '<span class="ap-seg" style="width:' + (v / max * 100) + '%;background:' + ESTADOS_G[i][2] + '" title="' + esc(d.lbl) + ' · ' + ESTADOS_G[i][1] + ': ' + v + '">' + (v / max > 0.06 ? v : '') + '</span>' : ''; }).join('') +
          '</span><span class="ap-tot">' + d.tot + '</span></div>';
      }).join('') + '</div></div>';
  }
  // Calidad de respuesta (del cuestionario): causa raíz, acción tomada y confirmación
  function graficoCalidad(base) {
    var con = base.filter(function (n) { return n.cuestionario; });
    function lista(titulo, campo, ops) {
      var cuenta = ops.map(function (o) { return { o: o, n: con.filter(function (x) { return x[campo] === o; }).length }; }).sort(function (a, b) { return b.n - a.n; });
      var max = Math.max(1, cuenta.length ? cuenta[0].n : 1);
      return '<div class="cal-col"><div class="cal-tit">' + titulo + '</div>' + cuenta.map(function (c) {
        var pct = con.length ? Math.round(c.n * 100 / con.length) : 0;
        return '<div class="cal-fila" title="' + esc(c.o) + ': ' + c.n + ' (' + pct + '%)"><span class="cal-lbl">' + esc(c.o) + '</span><span class="cal-pista"><span class="cal-barra" style="width:' + (c.n / max * 100) + '%"></span></span><span class="cal-val"><b>' + c.n + '</b> · ' + pct + '%</span></div>';
      }).join('') + '</div>';
    }
    return '<div class="graf tarjeta"><div class="graf-tit">Calidad de respuesta · según el cuestionario de SAC y Cartera<span class="leyenda">' + con.length + ' casos con cuestionario</span></div>' +
      (con.length ? '<div class="cal-grid">' + lista('Causa raíz', 'causaRaiz', NovCore.CAUSAS) + lista('Acción tomada', 'accionTomada', NovCore.ACCIONES) + lista('¿Se confirmó la novedad?', 'confirmada', ['Sí', 'Parcial', 'No']) + '</div>'
        : '<p class="ayuda" style="color:var(--gris);margin:0">Aún no hay casos respondidos con el cuestionario.</p>') + '</div>';
  }
  function bindFechas() {
    var a = $('#fDesde'), b = $('#fHasta'); if (!a) return;
    a.onchange = function () { ST.fDesde = a.value; pintarStaff(); };
    b.onchange = function () { ST.fHasta = b.value; pintarStaff(); };
    $$('[data-rango]').forEach(function (x) {
      x.onclick = function () {
        var dias = Number(x.dataset.rango);
        if (!dias) { ST.fDesde = ''; ST.fHasta = ''; }
        else { ST.fHasta = diaBogota(Date.now()); ST.fDesde = diaBogota(Date.now() - (dias - 1) * 864e5); }
        pintarStaff();
      };
    });
  }

  function pintarStaff() {
    var v = $('#vista'); if (!v) return;
    var admin = ST.user.rol === 'ADMIN';
    var tiposRol = admin ? ['DOCUMENTOS', 'ENTREGA', 'CARTERA'] : (ST.cat.rolTipos && ST.cat.rolTipos[ST.user.rol]) || [];
    // Base filtrada por unidad, COM y tipo: de aquí salen tarjetas, gráficos, contadores y tabla
    var all = ST.novs.filter(function (n) {
      return (!ST.stUnidad || n.unidad === ST.stUnidad) && (!ST.stCom || n.comCodigo === ST.stCom) && (!ST.stTipo || n.tipo === ST.stTipo);
    });
    var q = ST.stBuscar.toLowerCase();
    var lista = all.filter(GRUPOS_ST[ST.stFiltro].f).filter(function (n) {
      return (!q || (n.id + ' ' + n.nombreCliente + ' ' + n.codigoCliente + ' ' + n.comCodigo + ' ' + n.motivo + ' ' + n.descripcion).toLowerCase().indexOf(q) >= 0);
    });
    var comsUnidad = ST.cat.coms.filter(function (c) { return !ST.stUnidad || c.unidad === ST.stUnidad; });
    var selUnidad = '<select class="input" id="fu"><option value="">Todas las unidades</option>' + ST.cat.unidades.map(function (u) { return '<option' + (u === ST.stUnidad ? ' selected' : '') + '>' + esc(u) + '</option>'; }).join('') + '</select>';
    var selCom = '<select class="input" id="fc"><option value="">Todos los COM</option>' + comsUnidad.map(function (c) { return '<option value="' + esc(c.codigo) + '"' + (c.codigo === ST.stCom ? ' selected' : '') + '>' + esc(c.codigo + (c.nombre ? ' · ' + c.nombre : '')) + '</option>'; }).join('') + '</select>';
    var selTipo = '<select class="input" id="ft"><option value="">Todos los tipos</option>' + tiposRol.map(function (k) { return '<option value="' + k + '"' + (ST.stTipo === k ? ' selected' : '') + '>' + ICONO[k] + ' ' + esc(ST.cat.tipos[k]) + '</option>'; }).join('') + '</select>';
    var html = '';
    if (admin) {
      var pend = all.filter(GRUPOS_ST.pendientes.f);
      var masVieja = pend.reduce(function (m, n) { var f = n.fechaReapertura || n.fechaRegistro; return !m || f < m ? f : m; }, null);
      var tResp = promedio(all.filter(function (n) { return n.hRespuesta != null; }).map(function (n) { return n.hRespuesta; }));
      var cerr = all.filter(function (n) { return n.resuelta !== null; }), res = cerr.filter(function (n) { return n.resuelta; }).length;
      var pctRes = cerr.length ? Math.round(res * 100 / cerr.length) : null;
      var hace7 = Date.now() - 7 * 864e5;
      var carg7 = all.filter(function (n) { return new Date(n.fechaRegistro) >= hace7; }).length;
      var res7 = all.filter(function (n) { return n.resuelta === true && n.fechaCalif && new Date(n.fechaCalif) >= hace7; }).length;
      var segAll = all.filter(function (n) { return n.enSeguimiento; }).length, segV = all.filter(function (n) { return n.segVencido; }).length;
      var cta = function (k) { return all.filter(function (n) { return n.tipo === k; }).length; };
      var filtroTxt = [ST.stUnidad || 'Todas las unidades', ST.stCom || 'Todos los COM', ST.stTipo ? ST.cat.tipos[ST.stTipo] : 'Todos los tipos'].join(' · ');
      html += '<div class="filtros filtros-admin">' + selUnidad + selCom + selTipo +
        '<button class="btn btn-linea btn-chico" id="brf">↻ Actualizar</button>' +
        '<button class="btn btn-linea btn-chico" id="bing">👥 Ingresos</button>' +
        '<button class="btn btn-azul btn-chico" id="bcsv">⬇ Exportar CSV</button>' +
        '</div>' +
        '<div class="kpis-cab"><span class="marca"></span>Indicadores · <b>' + esc(filtroTxt) + '</b></div><div class="kpis">' +
        '<div class="kpi' + (pend.length ? ' alerta' : '') + '"><small>Pendientes</small><b>' + pend.length + '</b><span>' + (masVieja ? 'la más antigua ' + hace(masVieja) : 'al día ✓') + '</span></div>' +
        '<div class="kpi"><small>En revisión</small><b>' + all.filter(GRUPOS_ST.revision.f).length + '</b><span>casos tomados</span></div>' +
        '<div class="kpi"><small>Tiempo prom. respuesta</small><b>' + horas(tResp) + '</b><span>desde el registro o la reapertura</span></div>' +
        (function () {
          var resp = [], venc = all.filter(function (n) { return n.slaVencido; }).length;
          all.forEach(function (n) { if (n.slaCumple === true || n.slaCumple === false) resp.push(n.slaCumple); (n.rondas || []).forEach(function (r) { if (r.slaCumple === true || r.slaCumple === false) resp.push(r.slaCumple); }); });
          var ok = resp.filter(Boolean).length, pct = resp.length ? Math.round(ok * 100 / resp.length) : null;
          return '<div class="kpi' + (venc ? ' alerta' : '') + '"><small>En plazo (' + NovCore.SLA_DIAS + ' días hábiles)</small><b>' + (pct == null ? '–' : pct + '%') + '</b><span>' + ok + ' de ' + resp.length + ' respuestas · ' + (venc ? venc + ' vencida' + (venc > 1 ? 's' : '') + ' sin responder' : 'ninguna vencida ✓') + '</span></div>';
        })() +
        '<div class="kpi' + (pctRes !== null && pctRes < 80 ? ' alerta' : '') + '"><small>% Resueltas</small><b>' + (pctRes === null ? '—' : pctRes + '%') + '</b><span>' + res + ' de ' + cerr.length + ' cerradas por el COM</span></div>' +
        '<div class="kpi"><small>Total</small><b>' + all.length + '</b><span>novedades registradas</span></div>' +
        '<div class="kpi kpi-area"><small>Por área</small><div class="area-fila"><span><i style="background:#1747C9"></i>SAC</span><b>' + cta('ENTREGA') + '</b></div>' +
          '<div class="area-fila"><span><i style="background:#C98A00"></i>Cartera</span><b>' + cta('CARTERA') + '</b></div>' +
          '<div class="area-fila"><span><i style="background:#7C3AED"></i>Documentos</span><b>' + cta('DOCUMENTOS') + '</b></div></div>' +
        '<div class="kpi' + (segV ? ' alerta' : '') + '"><small>Seguimientos</small><b>' + segAll + '</b><span>' + (segV ? segV + ' vencidos' : 'ninguno vencido ✓') + '</span></div>' +
        (function () { var ra = all.filter(function (n) { return n.reabierta; }), abiertasR = ra.filter(function (n) { return n.estado !== E.CER; }).length;
          return '<div class="kpi' + (abiertasR ? ' alerta' : '') + '"><small>Reabiertas</small><b>' + ra.length + '</b><span>' + (ra.length ? abiertasR + ' en curso · ' + ra.reduce(function (a, n) { return a + n.reaperturas; }, 0) + ' reaperturas' : 'ningún caso reabierto ✓') + '</span></div>'; })() +
        '<div class="kpi"><small>Última semana</small><b>' + carg7 + ' <em>vs</em> ' + res7 + '</b><span>cargadas vs resueltas (7 días)</span></div></div>' +
        '<div class="graficos">' + graficoAreas(all) + graficoMotivos(all) + graficoTendencia(all) + graficoEstados(all) + graficoCalidad(all) + '</div>' +
        '<button class="btn btn-linea btn-bloque ver-tabla" id="bverTabla">' + (ST.tablaAbierta ? '▲ Ocultar tabla detalle' : '▼ Ver tabla detalle') + ' <span class="n">' + all.length + ' casos</span></button>';
    }
    if (admin) html += '<div class="tabla-plegable' + (ST.tablaAbierta ? '' : ' oculto') + '">';
    html += '<div class="segmento">' + Object.keys(GRUPOS_ST).map(function (k) {
        return '<button data-g="' + k + '" class="' + (ST.stFiltro === k ? 'activo' : '') + '">' + GRUPOS_ST[k].t + '<span class="n">' + all.filter(GRUPOS_ST[k].f).length + '</span></button>';
      }).join('') + '</div>' +
      '<div class="filtros"><input class="input" id="bst" placeholder="🔎 Buscar por NOV, cliente, COM, motivo…" value="' + esc(ST.stBuscar) + '">' +
      (admin ? '' : selUnidad + selTipo + '<button class="btn btn-linea btn-chico" id="brf">↻ Actualizar</button>') + '</div>' +
      '<div class="split"><div class="split-lista">' +
      (lista.length ? '<div class="tabla-wrap tabla-casos"><table><thead><tr><th>Novedad</th><th>Cliente y descripción</th><th>Tipo</th><th>COM</th><th>Estado</th><th>Tiempo</th></tr></thead><tbody>' +
        lista.map(filaStaff).join('') + '</tbody></table></div><div class="atajos">Clic en un caso para abrirlo en grande · con el caso abierto, ↑ ↓ pasan al anterior o siguiente · Esc cierra</div>' :
        '<div class="vacio tarjeta"><img src="assets/chigui.webp" alt=""><b>¡Todo al día!</b>No hay novedades en esta sección.</div>') +
      '</div></div>' + (admin ? '</div>' : '');
    ST.listaIds = lista.map(function (n) { return n.id; });
    v.innerHTML = html;
    $$('[data-g]').forEach(function (b) { b.onclick = function () { ST.stFiltro = b.dataset.g; pintarStaff(); }; });
    $('#bst').oninput = function (e) { ST.stBuscar = e.target.value; var p = e.target.selectionStart; pintarStaff(); var nb = $('#bst'); nb.focus(); nb.setSelectionRange(p, p); };
    $('#fu').onchange = function (e) {
      ST.stUnidad = e.target.value;
      if (ST.stCom && !ST.cat.coms.some(function (c) { return c.codigo === ST.stCom && (!ST.stUnidad || c.unidad === ST.stUnidad); })) ST.stCom = '';
      pintarStaff();
    };
    $('#ft').onchange = function (e) { ST.stTipo = e.target.value; pintarStaff(); };
    $('#brf').onclick = function () { refrescarStaff(true); };
    if (admin) {
      $('#fc').onchange = function (e) { ST.stCom = e.target.value; pintarStaff(); };
      bindFechas();
      $('#bverTabla').onclick = function () { ST.tablaAbierta = !ST.tablaAbierta; pintarStaff(); if (ST.tablaAbierta) $('.tabla-plegable').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      $('#bcsv').onclick = exportarCSV;
      $('#bing').onclick = verIngresos;
      var bcp = $('#bcp'), bbp = $('#bbp');
      if (bcp) bcp.onclick = function () {
        confirmar('Se van a crear 17 novedades de prueba en las 4 unidades, con COM y clientes reales, en todos los estados y con los 3 tipos. Los COM las verán en "Mis novedades" hasta que las borres.', 'Cargar datos de prueba').then(function (si) {
          if (!si) return;
          apiCarga('cargarPrueba', null, 'Cargando datos de prueba…').then(function (n) { toast(n + ' novedades de prueba cargadas.'); ST.stFiltro = 'todas'; refrescarStaff(true); }).catch(function (e) { toast(e.message, true); });
        });
      };
      if (bbp) bbp.onclick = function () {
        var n = ST.novs.filter(function (x) { return x.prueba; }).length;
        confirmar('Se van a borrar las ' + n + ' novedades marcadas como PRUEBA y su historial. Las novedades reales no se tocan. Esta acción no se puede deshacer.', 'Sí, borrar datos de prueba').then(function (si) {
          if (!si) return;
          apiCarga('borrarPrueba', null, 'Borrando datos de prueba…').then(function (c) { toast(c + ' novedades de prueba borradas.'); refrescarStaff(true); }).catch(function (e) { toast(e.message, true); });
        });
      };
    }
    $$('[data-nov]').forEach(function (tr) { tr.onclick = function () { detalleStaff(tr.dataset.nov); }; });
  }

  // Control de ingresos (solo Admin)
  function verIngresos() {
    apiCarga('ingresos', null, 'Cargando ingresos…').then(function (l) {
      abrirModal('<h3>👥 Control de ingresos</h3>',
        '<p class="ayuda" style="margin:0;color:var(--gris)">Últimos ' + l.length + ' intentos de ingreso (exitosos y fallidos).</p>' +
        '<div class="tabla-wrap"><table><thead><tr><th>Fecha</th><th>Perfil</th><th>Canal / usuario</th><th>Dispositivo</th><th>Resultado</th></tr></thead><tbody>' +
        l.map(function (i) {
          var ok = i.resultado === 'OK';
          return '<tr><td>' + fecha(i.fecha) + '</td><td>' + esc(i.perfil) + '</td><td><b>' + esc(i.usuario || '—') + '</b><div class="sub">' + esc(i.unidad) + '</div></td><td class="sub">' + esc(i.dispositivo) + '</td>' +
            '<td><span class="res ' + (ok ? 'si' : 'no') + '">' + (ok ? '✓ Ingresó' : '✗ ' + esc(i.resultado)) + '</span></td></tr>';
        }).join('') + '</tbody></table></div>');
    }).catch(function (e) { toast(e.message, true); });
  }
  // Claves por canal (solo Admin)
  // Claves de acceso de Gestión y Administración (solo Admin)
  function clavesCanal() {
    var us = [['admin', '🛡️ Administración']];
    abrirModal('<h3>🔑 Claves de acceso</h3>',
      '<p class="ayuda" style="margin:0;color:var(--gris)">Los COM entran sin clave (cada ingreso queda registrado en 👥 Ingresos). Aquí cambias tu clave de Administración. Las claves de SAC y Cartera solo se cambian desde soporte.</p>' +
      us.map(function (x) {
        return '<div class="tarjeta canal-fila"><div><b>' + x[1] + '</b><div class="sub">usuario: ' + x[0] + '</div></div>' +
          '<input class="input" type="text" placeholder="Nueva clave" data-cv="' + x[0] + '" autocomplete="off"><button class="btn btn-oro btn-chico" data-cg="' + x[0] + '">Guardar</button></div>';
      }).join(''), function (m) {
      $$('[data-cg]', m).forEach(function (b) {
        b.onclick = function () {
          var u = b.dataset.cg, inp = $$('[data-cv]', m).filter(function (x) { return x.dataset.cv === u; })[0];
          apiCarga('cambiarClave', { usuario: u, clave: inp.value.trim() }, 'Guardando clave…').then(function () { toast('Clave de ' + u + ' actualizada.'); inp.value = ''; }).catch(function (e) { toast(e.message, true); });
        };
      });
    });
  }

  function enPC() { return window.innerWidth >= 1100; }
  // En PC el detalle se abre en grande (casi pantalla completa, en dos columnas); en celular, como hoja normal
  function mostrarDetalle(titulo, cuerpo, alMontar) { abrirModal(titulo, cuerpo, alMontar, enPC() ? 'grande' : ''); }
  function cerrarPanel() { ST.selId = null; cerrarModal(); $$('tr.fila.sel').forEach(function (tr) { tr.classList.remove('sel'); }); }
  // Atajos de teclado en PC: ↑/↓ cambian de caso, Esc cierra el detalle
  document.addEventListener('keydown', function (e) {
    if (!ST.user || ST.user.rol === 'COM' || !$('.hoja.grande')) return;
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    var ids = ST.listaIds || []; if (!ids.length) return;
    e.preventDefault();
    var i = ids.indexOf(ST.selId), j = i < 0 ? 0 : Math.max(0, Math.min(ids.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
    detalleStaff(ids[j]);
    var tr = $('tr.fila.sel'); if (tr) tr.scrollIntoView({ block: 'nearest' });
  });
  function filaStaff(n) {
    var abierta = n.estado === E.REG || n.estado === E.REV;
    var t = abierta ? (Date.now() - new Date(n.fechaReapertura || n.fechaRegistro)) / 36e5 : n.hRespuesta; // en reabiertas cuenta desde la reapertura
    return '<tr class="fila' + (ST.selId === n.id ? ' sel' : '') + '" data-nov="' + esc(n.id) + '"><td><b>' + esc(n.id) + '</b>' + tagPrueba(n) + (n.editada ? ' <span class="marca-editada">editada</span>' : '') + (n.reabierta ? ' ' + marcaReab(n) : '') + '<div class="sub">' + fecha(n.fechaRegistro) + (n.reabierta ? '<br>↩ reabierta ' + fecha(n.fechaReapertura) : '') + '</div></td>' +
      '<td><b style="color:var(--azul-noche)">' + esc(n.nombreCliente || '—') + '</b>' + (n.tieneFoto ? ' 📷' : '') + '<div class="sub desc-1">' + esc(n.codigoCliente ? n.codigoCliente + ' · ' : '') + esc(n.descripcion) + '</div></td>' +
      '<td><span class="tipo-tag ' + esc(n.tipo) + '">' + esc(n.tipoNombre) + '</span><div class="sub">' + esc(n.motivo) + '</div></td>' +
      '<td>' + esc(n.comCodigo) + '<div class="sub">' + esc(n.unidad) + '</div></td>' +
      '<td>' + pill(n.estado) + (marcaSLA(n) && (n.estado === E.REG || n.estado === E.REV) ? '<div style="margin-top:4px">' + marcaSLA(n) + '</div>' : '') + (n.enSeguimiento ? '<div class="sub ' + (n.segVencido ? 'tiempo-alto' : '') + '">' + (n.segVencido ? '⚠ vencido ' : 'vence ') + fmtDiaTxt(n.fechaCompromiso) + '</div>' : '') + (n.resuelta !== null ? '<div style="margin-top:4px">' + marcaResuelta(n) + '</div>' : '') + '</td>' +
      '<td class="' + (n.slaVencido || n.slaCumple === false ? 'tiempo-alto' : '') + '">' + horas(t) + '<div class="sub">' + (abierta ? (n.reabierta ? 'desde reapertura' : 'abierta') : 'respuesta') + '</div></td></tr>';
  }
  /* ----- Cuestionario de calidad (SAC / Cartera) ----- */
  function respTxt(p, v) { return p.tipo === 'sn' ? (v === 'SI' ? 'Sí' : v === 'NO' ? 'No' : v) : p.tipo === 'fecha' ? fmtDiaTxt(v) : v; }
  function fmtDiaTxt(v) { return v ? fmtDia.format(new Date(v + 'T12:00:00-05:00')) : ''; }
  function campoQ(bloque, p, val) {
    var k = bloque + '.' + p.id, req = p.req ? ' <b class="req">*</b>' : '', ctl;
    if (p.tipo === 'sn') ctl = '<div class="sn-q"><button type="button" data-v="SI" class="' + (val === 'SI' ? 'activo' : '') + '">Sí</button><button type="button" data-v="NO" class="' + (val === 'NO' ? 'activo' : '') + '">No</button></div>';
    else if (p.tipo === 'lista') ctl = '<select class="input"><option value="">Selecciona…</option>' + p.ops.map(function (o) { return '<option' + (o === val ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
    else if (p.tipo === 'num') ctl = '<input class="input" type="number" inputmode="decimal" step="any" value="' + esc(val || '') + '">';
    else if (p.tipo === 'fecha') ctl = '<input class="input" type="date" value="' + esc(val || '') + '">';
    else ctl = '<input class="input" type="text" maxlength="300" value="' + esc(val || '') + '"' + (p.ayuda ? ' placeholder="' + esc(p.ayuda) + '"' : '') + '>';
    return '<div class="q" data-k="' + k + '"' + (p.si ? ' data-si="' + bloque + '.' + p.si.id + '=' + p.si.v + '"' : '') + '><label>' + esc(p.txt) + req + '</label>' + ctl + (p.ayuda ? '<small>' + esc(p.ayuda) + '</small>' : '') + '</div>';
  }
  // Evidencia opcional (cámara o galería) para las respuestas de SAC y Cartera
  function htmlEvidencia(pre, etiqueta) {
    return '<div class="campo evid"><span class="etq">' + (etiqueta || '📎 Evidencia (opcional) <span class="sub-cod">· la verá el COM</span>') + '</span><div class="foto-btns" id="' + pre + 'Btn">' +
      '<label class="foto-btn"><input type="file" id="' + pre + 'Cam" accept="image/*" capture="environment" hidden>📷 Tomar foto</label>' +
      '<label class="foto-btn"><input type="file" id="' + pre + 'Gal" accept="image/*" hidden>🖼️ Subir de galería</label></div><div id="' + pre + 'Prev"></div></div>';
  }
  function bindEvidencia(ctx, pre, inicial, alCambiar) {
    var btns = $('#' + pre + 'Btn', ctx), prev = $('#' + pre + 'Prev', ctx); if (!btns) return;
    function mostrar(d) {
      alCambiar(d);
      if (!d) { prev.innerHTML = ''; btns.classList.remove('oculto'); return; }
      prev.innerHTML = '<div class="foto-prev"><img src="' + d + '" alt="Evidencia adjunta"><button type="button" aria-label="Quitar evidencia">✕</button></div>';
      btns.classList.add('oculto');
      $('button', prev).onclick = function () { $$('input', btns).forEach(function (i) { i.value = ''; }); mostrar(null); };
      $('img', prev).onclick = function () { verFotoGrande(d, 'Evidencia adjunta'); };
    }
    $$('input', btns).forEach(function (inp) { inp.onchange = function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      comprimirFoto(f).then(mostrar).catch(function () { toast('No se pudo leer la imagen.', true); });
    }; });
    if (inicial) mostrar(inicial);
  }
  function formCuestionario(n) {
    var b = ST.cuestBorr[n.id] || (ST.cuestBorr[n.id] = { motivo: {}, comun: {}, resp: '' });
    return '<div class="tarjeta cuest" id="cuest">' +
      '<div class="paso-cab"><span class="paso-n">1</span><b>Preguntas del motivo</b><span class="paso-sub">' + (ICONO[n.tipo] || '') + ' ' + esc(n.motivo) + '</span></div>' +
      NovCore.preguntasDe(n.tipo, n.motivo).map(function (p) { return campoQ('motivo', p, b.motivo[p.id]); }).join('') +
      '<div class="paso-cab"><span class="paso-n">2</span><b>Paso común</b><span class="paso-sub">confirmación, causa, acción y seguimiento</span></div>' +
      NovCore.COMUN.map(function (p) { return campoQ('comun', p, b.comun[p.id]); }).join('') +
      '<div class="paso-cab"><span class="paso-n">3</span><b>Respuesta para el COM</b><span class="paso-sub">lo único que verá el COM</span></div>' +
      '<textarea class="input" id="resp" maxlength="3000" placeholder="Escribe la respuesta o solución… (Ctrl + Enter para enviar)">' + esc(b.resp) + '</textarea>' +
      htmlEvidencia('ev') +
      '<p class="ayuda" style="margin:8px 0 12px;font-size:12px;color:var(--gris)"><b class="req">*</b> Obligatorias. El cuestionario (pasos 1 y 2) solo lo ven SAC, Cartera y Administración.</p>' +
      '<button class="btn btn-oro btn-bloque" id="bresp">💬 Enviar respuesta</button></div>';
  }
  function bindCuestionario(c, n) {
    var b = ST.cuestBorr[n.id], box = $('#cuest', c);
    function val(k) { var x = k.split('.'); return b[x[0]][x[1]] || ''; }
    function poner(k, v) { var x = k.split('.'); if (v) b[x[0]][x[1]] = v; else delete b[x[0]][x[1]]; }
    function condiciones() {
      $$('.q[data-si]', box).forEach(function (q) { var x = q.dataset.si.split('='), on = val(x[0]) === x[1]; q.classList.toggle('oculto', !on); if (!on) poner(q.dataset.k, ''); });
    }
    $$('.q', box).forEach(function (q) {
      var k = q.dataset.k;
      $$('.sn-q button', q).forEach(function (bt) { bt.onclick = function () { poner(k, bt.dataset.v); $$('.sn-q button', q).forEach(function (x) { x.classList.toggle('activo', x === bt); }); q.classList.remove('falta'); condiciones(); }; });
      var inp = $('select, input', q); if (inp) inp.oninput = inp.onchange = function () {
        if (/\.rrn$/.test(k)) { var pos = inp.selectionStart; inp.value = inp.value.toUpperCase(); try { inp.setSelectionRange(pos, pos); } catch (e) {} }
        poner(k, inp.value.trim()); q.classList.remove('falta'); condiciones();
        if (k === 'comun.dt') buscarDT();
      };
    });
    condiciones();
    // DT → Responsable de Reparto según la asistencia
    var qdt = $('.q[data-k="comun.dt"]', box), tDT = null, rrDT = '';
    if (qdt) { qdt.insertAdjacentHTML('beforeend', '<div class="dt-info" id="dtInfo" aria-live="polite"></div>'); var idt = $('input', qdt); if (idt) { idt.setAttribute('inputmode', 'numeric'); idt.setAttribute('maxlength', '15'); } }
    function prellenarRR() {
      var q = $('.q[data-k="comun.rrn"]', box), i = q && $('input', q);
      if (rrDT && i && !i.value.trim() && val('comun.rr') === 'SI') { i.value = rrDT; poner('comun.rrn', rrDT); q.classList.remove('falta'); }
    }
    function buscarDT() {
      var info = $('#dtInfo', box), v = val('comun.dt').replace(/\D/g, ''); clearTimeout(tDT); rrDT = '';
      if (v.length < 6) { info.innerHTML = ''; return; }
      info.innerHTML = '<span class="dt-busca">Buscando el DT…</span>';
      tDT = setTimeout(function () {
        api('buscarDT', { dt: v }).then(function (r) {
          if (val('comun.dt').replace(/\D/g, '') !== v) return;
          if (!r.length) { info.innerHTML = '<span class="dt-no">No encontramos el DT ' + esc(v) + ' en la asistencia cargada.</span>'; return; }
          rrDT = r[0].rrSugerido;
          info.innerHTML = r.map(function (x) {
            return '<div class="dt-ok">🚚 RR: <b>' + esc(x.rr || 'Sin RR registrado') + '</b><small>' + esc(x.placa) + ' · ' + esc(String(x.fecha).slice(0, 10)) + '</small></div>';
          }).join('') + (r.length > 1 ? '<small class="dt-varios">Este DT aparece ' + r.length + ' veces; se muestra primero el más reciente.</small>' : '');
          prellenarRR();
        }).catch(function (e) { info.innerHTML = '<span class="dt-no">' + esc(e.message) + '</span>'; });
      }, 500);
    }
    $$('.q[data-k="comun.rr"] .sn-q button', box).forEach(function (bt) { bt.addEventListener('click', prellenarRR); });
    if (val('comun.dt')) buscarDT();
    var ta = $('#resp', box);
    ta.oninput = function () { b.resp = ta.value; };
    bindEvidencia(box, 'ev', b.evid, function (d) { b.evid = d; });
    ta.onkeydown = function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('#bresp', box).click(); } };
    $('#bresp', box).onclick = function () {
      var faltan = [];
      [['motivo', NovCore.preguntasDe(n.tipo, n.motivo)], ['comun', NovCore.COMUN]].forEach(function (par) {
        par[1].forEach(function (p) { var q = $('.q[data-k="' + par[0] + '.' + p.id + '"]', box); if (p.req && !q.classList.contains('oculto') && !b[par[0]][p.id]) { q.classList.add('falta'); faltan.push(q); } });
      });
      if (faltan.length) { faltan[0].scrollIntoView({ behavior: 'smooth', block: 'center' }); return toast('Faltan ' + faltan.length + ' preguntas obligatorias (marcadas en rojo).', true); }
      if (ta.value.trim().length < 5) { ta.focus(); return toast('Paso 3: escribe la respuesta para el COM.', true); }
      var bt = this; bt.disabled = true;
      apiCarga('responder', { id: n.id, respuesta: ta.value.trim(), cuestionario: { motivo: b.motivo, comun: b.comun }, evidencia: b.evid ? { datos: b.evid } : null }, b.evid ? 'Subiendo evidencia y enviando respuesta…' : 'Enviando respuesta…').then(function (r) {
        delete ST.cuestBorr[n.id]; reemplazar(r);
        toast(r.enSeguimiento ? 'Respuesta enviada. El caso queda en seguimiento hasta el ' + fmtDiaTxt(r.fechaCompromiso) + '.' : 'Respuesta enviada al COM.');
        detalleStaff(r.id); pintarStaff();
      }).catch(function (e) { toast(e.message, true); bt.disabled = false; });
    };
  }
  // Vista de solo lectura del cuestionario (SAC, Cartera y Administración)
  function bloqueCuestionario(n) {
    var cq = n.cuestionario; if (!cq) return '';
    var filas = function (preg, resp) { return preg.filter(function (p) { return resp && resp[p.id]; }).map(function (p) { return '<tr><td>' + esc(p.txt) + '</td><td><b>' + esc(respTxt(p, resp[p.id])) + '</b></td></tr>'; }).join(''); };
    return '<div class="tarjeta cuest-ver"><div class="etq" style="margin-bottom:8px">📋 Cuestionario de calidad <span class="sub-cod">· ' + esc(cq.por || '') + ' · ' + fecha(cq.fecha) + '</span></div>' +
      '<table class="tabla-cuest"><tbody><tr class="sep"><td colspan="2">1 · ' + esc(n.motivo) + '</td></tr>' + filas(NovCore.preguntasDe(n.tipo, n.motivo), cq.motivo) +
      '<tr class="sep"><td colspan="2">2 · Paso común</td></tr>' + filas(NovCore.COMUN, cq.comun) +
      (n.resultadoSeguimiento ? '<tr class="sep"><td colspan="2">Resultado del seguimiento · ' + fecha(n.fechaSeguimiento) + '</td></tr><tr><td colspan="2">' + esc(n.resultadoSeguimiento) + '</td></tr>' : '') +
      '</tbody></table></div>';
  }
  function avisoSeguimiento(n) {
    if (!n.enSeguimiento) return '';
    return '<div class="seg-aviso' + (n.segVencido ? ' vencido' : '') + '">🔁 <b>' + (n.segVencido ? 'Seguimiento vencido' : 'En seguimiento') + '</b> · fecha de compromiso: <b>' + fmtDiaTxt(n.fechaCompromiso) + '</b></div>';
  }
  function formSeguimiento(n) {
    return '<div class="tarjeta" id="fseg">' + avisoSeguimiento(n) +
      '<div class="campo" style="margin:12px 0"><label for="segRes">Resultado del seguimiento <b class="req">*</b></label><textarea class="input" id="segRes" maxlength="1000" placeholder="¿Qué se verificó o se hizo en el seguimiento?"></textarea></div>' +
      '<div class="campo" style="margin:0 0 12px"><label for="segResp">Respuesta final para el COM <b class="req">*</b></label><textarea class="input" id="segResp" maxlength="3000">' + esc(n.respuesta || '') + '</textarea></div>' +
      htmlEvidencia('sg') + (n.tieneEvidencia ? '<p class="ayuda" style="margin:-4px 0 12px;font-size:12px;color:var(--gris)">Ya hay una evidencia; si adjuntas otra, la reemplaza.</p>' : '') +
      '<button class="btn btn-oro btn-bloque" id="bseg">✅ Cerrar seguimiento y responder</button></div>';
  }

  function detalleStaff(id) {
    var n = ST.novs.filter(function (x) { return x.id === id; })[0]; if (!n) return;
    var abierta = n.estado === E.REG || n.estado === E.REV;
    var soloVer = ST.user.rol === 'ADMIN';
    ST.selId = id; $$('tr.fila').forEach(function (tr) { tr.classList.toggle('sel', tr.dataset.nov === id); });
    var pos = (ST.listaIds || []).indexOf(id), tot = (ST.listaIds || []).length;
    mostrarDetalle('<h3>' + esc(n.id) + '</h3>' + pill(n.estado) + tagPrueba(n) + (pos >= 0 && enPC() ? '<span class="det-nav"><button data-nav="-1" title="Anterior (↑)">‹</button>' + (pos + 1) + ' de ' + tot + '<button data-nav="1" title="Siguiente (↓)">›</button></span>' : ''),
      '<div class="det-grid"><div class="det-col">' +
      avisoReabierta(n) + '<div class="tarjeta">' + lineaTiempo(n) + bloquePlazo(n, true) + '</div>' + bloqueDatos(n, true) + bloqueRespuesta(n) + bloqueCalif(n) + bloqueCuestionario(n) + bloqueTrazabilidad(n, true) +
      '</div><div class="det-col">' +
      (soloVer ? '<div class="tarjeta ayuda" style="color:var(--gris)">👁️ Vista de consulta: Administración ve el caso, pero solo SAC o Cartera pueden tomarlo y responderlo.</div>' : '') +
      (!soloVer && n.estado === E.REG ? '<button class="btn btn-azul btn-bloque" id="btomar">🔍 Tomar caso (pasar a En revisión)</button>' : '') +
      (!soloVer && abierta ? formCuestionario(n) : '') +
      (!soloVer && n.enSeguimiento ? formSeguimiento(n) : '') +
      bloqueHistorial() +
      '</div></div>',
      function (c) {
        cargarHistorial(c, n.id); bindFoto(c, n); bindRondas(c, n);
        if (enPC()) {
          var h = $('#hist', c); if (h) h.open = true;
          var vf = $('#verFoto', c); if (vf) vf.click();
          $$('[data-nav]').forEach(function (b) { b.onclick = function () { var ids = ST.listaIds, j = ids.indexOf(n.id) + Number(b.dataset.nav); if (j >= 0 && j < ids.length) detalleStaff(ids[j]); }; });
        }
        var be = $('#belim', c);
        if (be) be.onclick = function () {
          confirmar('¿Eliminar ' + n.id + ' (' + (n.nombreCliente || n.codigoCliente) + ')? Desaparece de la app para todos y no se puede deshacer. En el historial queda registrado quién la eliminó.', 'Sí, eliminar').then(function (si) {
            if (!si) { detalleStaff(n.id); return; }
            apiCarga('eliminar', { id: n.id }, 'Eliminando novedad…').then(function () {
              ST.novs = ST.novs.filter(function (x) { return x.id !== n.id; }); pintarStaff(); toast(n.id + ' eliminada.');
            }).catch(function (e) { toast(e.message, true); });
          });
        };
        var bt = $('#btomar', c);
        if (bt) bt.onclick = function () {
          bt.disabled = true;
          apiCarga('tomar', { id: n.id }, 'Tomando caso…').then(function (r) { reemplazar(r); toast('Caso tomado: ahora está En revisión.'); detalleStaff(r.id); pintarStaff(); })
            .catch(function (e) { toast(e.message, true); bt.disabled = false; });
        };
        if (abierta && !soloVer) bindCuestionario(c, n);
        var evSeg = null; bindEvidencia(c, 'sg', null, function (d) { evSeg = d; });
        var bs = $('#bseg', c);
        if (bs) bs.onclick = function () {
          var res = $('#segRes', c).value.trim(), rf = $('#segResp', c).value.trim();
          if (res.length < 5) return toast('Escribe el resultado del seguimiento.', true);
          if (rf.length < 5) return toast('Escribe la respuesta final para el COM.', true);
          bs.disabled = true;
          apiCarga('cerrarSeguimiento', { id: n.id, resultado: res, respuesta: rf, evidencia: evSeg ? { datos: evSeg } : null }, evSeg ? 'Subiendo evidencia y cerrando…' : 'Cerrando seguimiento…').then(function (r) { reemplazar(r); toast('Seguimiento cerrado. El COM ya puede confirmar si se resolvió.'); detalleStaff(r.id); pintarStaff(); })
            .catch(function (e) { toast(e.message, true); bs.disabled = false; });
        };
      });
  }
  function exportarCSV() {
    var cols = NovCore.COLS.Novedades.filter(function (k) { return k !== 'cuestionario' && k !== 'rondas'; }).concat(['hToma', 'hRespuesta', 'cuestionarioDetalle', 'trazabilidad']);
    function trazaTxt(n) {
      return (n.rondas || []).map(function (r, i) { return 'Revisión ' + (i + 1) + ': ' + (r.responsable || '') + ' respondió ' + fecha(r.fechaRespuesta) + ' «' + (r.respuesta || '') + '» → COM reabrió ' + fecha(r.fechaReapertura) + ' «' + (r.comentarioCom || '') + '»'; }).join(' || ');
    }
    function detalleQ(n) {
      var cq = n.cuestionario; if (!cq) return '';
      var par = function (preg, r) { return preg.filter(function (p) { return r && r[p.id]; }).map(function (p) { return p.txt + ': ' + respTxt(p, r[p.id]); }); };
      return par(NovCore.preguntasDe(n.tipo, n.motivo), cq.motivo).concat(par(NovCore.COMUN, cq.comun)).join(' | ');
    }
    var lin = [cols.join(';')].concat(ST.novs.map(function (n) {
      return cols.map(function (k) { var v = k === 'cuestionarioDetalle' ? detalleQ(n) : k === 'trazabilidad' ? trazaTxt(n) : n[k] == null ? '' : n[k]; if (typeof v === 'number') v = String(Math.round(v * 100) / 100).replace('.', ','); else if (/^[=+\-@]/.test(String(v))) v = "'" + v; return '"' + String(v).replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"'; }).join(';');
    }));
    var blob = new Blob(['﻿' + lin.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'novedades_sac_' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
  }

  /* ---------------- Arranque con pantalla de carga ---------------- */
  function arrancar() {
    var cg = $('#cargador'), sol = $('#amSol'), txt = $('#amTxt');
    var p = 0, listo = false, fallo = null, ini = Date.now();
    (function paso() {
      p += (listo || fallo) ? (100 - p) * .2 + 1 : (90 - p) * .025;
      if (p > 100) p = 100;
      sol.style.bottom = (-150 + p * 3.7) + 'px';
      txt.textContent = 'AMANECIENDO EN EL LLANO… ' + Math.round(p) + '%';
      if (p >= 100 && Date.now() - ini > 1300) return terminar();
      requestAnimationFrame(paso);
    })();
    function terminar() {
      if (fallo) { cg.classList.add('fuera'); return errorInicio(fallo); }
      txt.className = 'am-t saludo'; txt.textContent = '¡' + FX.saludo() + '!';
      setTimeout(function () {
        if (leerSesion()) { if (ST.user.rol === 'COM') inicioCom(); else inicioStaff(); } else portada();
        cg.classList.add('fuera'); setTimeout(function () { cg.remove(); }, 700);
      }, 750);
    }
    api('catalogo').then(function (cat) { ST.cat = cat; listo = true; }).catch(function (e) { fallo = e; });
  }
  function errorInicio(e) {
    modoPortada(true);
    $app.innerHTML = fondoLlano() + '<main class="lp-ui"><div class="lp-form"><h2>No pudimos conectar</h2><p>' + esc(e.message) + '</p>' +
      '<button class="btn btn-oro btn-bloque" onclick="location.reload()">Reintentar</button></div></main>';
  }
  arrancar();
})();
