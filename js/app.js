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
    stFiltro: 'pendientes', stUnidad: '', stTipo: '', stBuscar: '',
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
  function estrellasTxt(n) { return '★★★★★'.slice(0, n) + '<span style="color:#CBD5E1">' + '★★★★★'.slice(n) + '</span>'; }
  function toast(msg, error) {
    var t = document.createElement('div'); t.className = 'toast' + (error ? ' error' : ''); t.textContent = msg;
    $toast.appendChild(t); setTimeout(function () { t.remove(); }, 4200);
  }
  function cargando() { return '<div class="cargando"><div class="rueda"></div></div>'; }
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
    ST.user = null; ST.token = null; ST.novs = []; clearInterval(ST.timer); cerrarModal(); portada();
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
  function abrirModal(titulo, cuerpo, alMontar) {
    $modal.innerHTML = '<div class="velo"><div class="hoja" role="dialog" aria-modal="true"><div class="cab">' + titulo +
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

  /* ---------------- Portada ---------------- */
  function portada() {
    $app.innerHTML = '<section class="portada">' +
      (API.demo ? '<span class="demo-tag">MODO DEMO</span>' : '') +
      '<img class="escudo" src="assets/escudo.webp" alt="Escudo Gerencia Llanos">' +
      '<div class="cinta">Novedades SAC</div>' +
      '<div class="sub">CD Villavicencio · Gerencia Llanos</div>' +
      '<div class="acciones">' +
      '<button class="btn btn-oro" data-ir="com">🚚 Soy COM · Reportar novedad</button>' +
      '<button class="btn btn-blanco" data-ir="staff">🗂️ SAC · Cartera · Admin</button></div>' +
      '<div class="burbuja">¡Reporta tu novedad en menos de un minuto!</div>' +
      '<img class="chigui" src="assets/chigui.webp" alt="Chigüi">' +
      '</section>';
    $('[data-ir=com]').onclick = loginCom;
    $('[data-ir=staff]').onclick = loginStaff;
  }

  /* ---------------- Ingreso COM (sin clave) ---------------- */
  function loginCom() {
    var ultimo = null; try { ultimo = JSON.parse(localStorage.getItem('nov_ultimoCom')); } catch (e) {}
    var cat = ST.cat;
    if (!ST.unidadSel && ultimo) ST.unidadSel = ultimo.unidad;
    $app.innerHTML = '<header class="cabecera"><div class="fila"><img src="assets/escudo.webp" alt=""><div><h1>Novedades SAC</h1><div class="quien">Ingreso de COM</div></div><div class="sp"></div><button class="salir" data-volver>← Inicio</button></div><div class="soga"></div></header>' +
      '<main class="contenedor">' +
      (ultimo ? '<button class="btn btn-azul btn-bloque" data-ultimo style="margin-bottom:18px">Continuar como ' + esc(ultimo.codigo) + ' · ' + esc(ultimo.unidad) + ' →</button>' : '') +
      '<div class="titulo-sec"><span class="marca"></span><h2>1. Tu unidad de negocio</h2></div>' +
      '<div class="chips" style="margin-bottom:22px">' + cat.unidades.map(function (u) {
        return '<button class="chip' + (ST.unidadSel === u ? ' activo' : '') + '" data-unidad="' + esc(u) + '">' + esc(u) + '</button>';
      }).join('') + '</div>' +
      '<div id="paso2"></div></main>';
    $('[data-volver]').onclick = portada;
    if (ultimo) $('[data-ultimo]').onclick = function () { entrarCom(ultimo.codigo); };
    $$('[data-unidad]').forEach(function (b) { b.onclick = function () { ST.unidadSel = b.dataset.unidad; ST.comBuscarLista = ''; loginCom(); }; });
    if (ST.unidadSel) pintarListaCom();
  }
  function pintarListaCom() {
    var p = $('#paso2');
    p.innerHTML = '<div class="titulo-sec"><span class="marca"></span><h2>2. ¿Quién eres?</h2></div>' +
      '<input class="input buscador" id="bcom" placeholder="Buscar por código o zona…" value="' + esc(ST.comBuscarLista) + '">' +
      '<div class="lista-com" id="lcom"></div>';
    function pintar() {
      var q = ST.comBuscarLista.toLowerCase();
      var lista = ST.cat.coms.filter(function (c) { return c.unidad === ST.unidadSel && (c.codigo + ' ' + c.zona + ' ' + c.nombre).toLowerCase().indexOf(q) >= 0; });
      $('#lcom').innerHTML = lista.map(function (c) {
        return '<button class="item-com" data-com="' + esc(c.codigo) + '"><span class="av">' + esc(c.codigo.slice(-3)) + '</span><span><b>' + esc(c.nombre || c.codigo) + '</b><small>' + esc(c.nombre ? c.codigo + ' · ' : '') + esc(c.zona) + '</small></span></button>';
      }).join('') || '<div class="vacio">No hay COM que coincidan.</div>';
      $$('[data-com]').forEach(function (b) { b.onclick = function () { entrarCom(b.dataset.com); }; });
    }
    $('#bcom').oninput = function (e) { ST.comBuscarLista = e.target.value; pintar(); };
    pintar();
  }
  function entrarCom(codigo) {
    api('loginCom', { codigo: codigo }).then(function (r) {
      guardarSesion(r);
      localStorage.setItem('nov_ultimoCom', JSON.stringify({ codigo: r.usuario.codigo, unidad: r.usuario.unidad }));
      ST.comTab = 'nueva'; inicioCom();
    }).catch(function (e) { toast(e.message, true); });
  }

  /* ---------------- Ingreso SAC / Cartera / Admin ---------------- */
  function loginStaff() {
    $app.innerHTML = '<section class="portada" style="justify-content:center">' +
      '<img class="escudo" src="assets/escudo.webp" alt="" style="width:150px">' +
      '<div class="cinta" style="font-size:24px">Gestión de novedades</div>' +
      '<form class="tarjeta" id="fst" style="width:min(380px,100%);margin-top:18px;text-align:left">' +
      '<div class="campo"><label for="us">Usuario</label><input class="input" id="us" autocomplete="username" autocapitalize="none" required></div>' +
      '<div class="campo"><label for="cl">Clave</label><input class="input" id="cl" type="password" autocomplete="current-password" required></div>' +
      '<button class="btn btn-oro btn-bloque" type="submit">Ingresar</button>' +
      (API.demo ? '<p class="campo ayuda" style="margin:12px 0 0;text-align:center">Demo: usuario <b>sac</b>, <b>cartera</b> o <b>admin</b> · clave <b>demo</b></p>' : '') +
      '<button type="button" class="btn btn-linea btn-bloque" data-volver style="margin-top:10px">← Volver</button></form></section>';
    $('[data-volver]').onclick = portada;
    $('#fst').onsubmit = function (e) {
      e.preventDefault();
      var b = $('#fst [type=submit]'); b.disabled = true;
      api('loginStaff', { usuario: $('#us').value, clave: $('#cl').value }).then(function (r) {
        guardarSesion(r); ST.stFiltro = 'pendientes'; inicioStaff();
      }).catch(function (e) { toast(e.message, true); b.disabled = false; });
    };
  }

  /* =================== VISTA COM =================== */
  function inicioCom() {
    var u = ST.user;
    $app.innerHTML = cabecera(u.codigo + ' · ' + u.unidad) + '<main class="contenedor" id="vista"></main>' +
      '<nav class="nav-inf"><button data-tab="nueva"><span class="i">📝</span>Nueva novedad</button>' +
      '<button data-tab="lista"><span class="i">📋</span>Mis novedades<span class="badge" id="badge"></span></button></nav>';
    bindSalir();
    $$('[data-tab]').forEach(function (b) { b.onclick = function () { ST.comTab = b.dataset.tab; pintarCom(); }; });
    pintarCom();
    refrescarCom();
    clearInterval(ST.timer); ST.timer = setInterval(function () { if (!$modal.innerHTML) refrescarCom(); }, 60000);
  }
  function refrescarCom() {
    return api('misNovedades').then(function (l) { ST.novs = l; pintarBadge(); if (ST.comTab === 'lista' && !$modal.innerHTML) pintarListaNovs(); }).catch(function () {});
  }
  function pintarBadge() {
    var n = ST.novs.filter(function (x) { return x.estado === E.RES && !x.leidoCom; }).length;
    var b = $('#badge'); if (b) b.innerHTML = n ? '<span class="punto-nuevo">' + n + '</span>' : '';
  }
  function pintarCom() {
    $$('[data-tab]').forEach(function (b) { b.classList.toggle('activo', b.dataset.tab === ST.comTab); });
    if (ST.comTab === 'nueva') pintarNueva(); else pintarListaNovs();
    window.scrollTo(0, 0);
  }

  /* ----- Formulario (crear / editar) ----- */
  function formHTML(n) {
    n = n || {};
    return '<form id="fnov" novalidate>' +
      '<div class="campo"><label for="dt">DT *</label><input class="input mayus" id="dt" maxlength="20" placeholder="Ej: DT-48211" value="' + esc(n.dt) + '" autocomplete="off"><span class="error-campo" id="e-dt"></span></div>' +
      '<div class="campo"><label for="cc">Código del cliente</label><input class="input" id="cc" inputmode="numeric" placeholder="Ej: 13173850" value="' + esc(n.codigoCliente) + '" autocomplete="off"><span id="cli-info" class="ayuda">Si lo escribes, buscamos el nombre del negocio automáticamente.</span></div>' +
      '<div class="campo"><label for="nc">Nombre del cliente / negocio</label><input class="input" id="nc" maxlength="120" value="' + esc(n.nombreCliente) + '"></div>' +
      '<div class="campo"><span class="etq">Tipo de novedad *</span><div class="tipos">' +
      '<button type="button" class="tipo ENTREGA" data-tipo="ENTREGA"><span class="ico">🚚</span><b>De la entrega</b><small>Entregas incompletas, faltantes, averías…</small></button>' +
      '<button type="button" class="tipo CARTERA" data-tipo="CARTERA"><span class="ico">💰</span><b>De cartera</b><small>Saldos, envase, facturas pagadas, descuentos, bonos…</small></button>' +
      '</div></div>' +
      '<div class="campo" id="c-motivo"></div>' +
      '<div class="campo"><label for="desc">Descripción de la novedad *</label><div class="dictado"><textarea class="input" id="desc" maxlength="2000" placeholder="Cuéntanos qué pasó…">' + esc(n.descripcion) + '</textarea>' +
      '<button type="button" class="mic" id="mic" title="Dictar por voz" aria-label="Dictar por voz">🎤</button></div>' +
      '<span class="ayuda" id="mic-ayuda">🎤 Toca el micrófono para dictar. También puedes usar el micrófono de tu teclado.</span></div>' +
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
    $('#dt', ctx).oninput = function (e) { e.target.value = e.target.value.toUpperCase().replace(/\s/g, ''); $('#e-dt', ctx).textContent = ''; };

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
      var datos = { dt: $('#dt', ctx).value.trim(), codigoCliente: $('#cc', ctx).value.trim(), nombreCliente: $('#nc', ctx).value.trim(),
        tipo: f.tipo, motivo: f.motivo, descripcion: ta.value.trim() };
      if (!datos.dt) { $('#e-dt', ctx).textContent = 'El DT es obligatorio.'; $('#dt', ctx).focus(); return; }
      if (!datos.tipo) return toast('Selecciona el tipo de novedad.', true);
      if (!datos.motivo) return toast('Selecciona el motivo.', true);
      if (datos.descripcion.length < 10) { toast('Describe la novedad con un poco más de detalle.', true); ta.focus(); return; }
      var b = $('#enviar', ctx); b.disabled = true; b.textContent = 'Enviando…';
      alEnviar(datos).catch(function (er) { toast(er.message, true); }).then(function () { if (b.isConnected) { b.disabled = false; b.textContent = n.id ? 'Guardar cambios' : 'Registrar novedad'; } });
    };
  }

  function pintarNueva() {
    var v = $('#vista');
    v.innerHTML = '<div class="titulo-sec"><span class="marca"></span><h2>Nueva novedad</h2></div><div class="tarjeta" id="cform">' + formHTML() + '</div>';
    bindForm($('#cform'), null, function (datos) {
      function enviar(conf) {
        return api('crear', { datos: datos, confirmarDuplicado: conf }).then(function (n) {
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
    abrirModal('<h3>¡Listo!</h3>', '<div class="exito"><img src="assets/chigui.webp" alt=""><h2>Novedad registrada</h2>' +
      '<div class="idgrande">' + esc(n.id) + '</div><p style="margin:0 0 16px;color:var(--gris)">' + esc(n.tipoNombre) + ' · ' + esc(n.motivo) + '<br>Te avisaremos aquí cuando tenga respuesta.</p>' +
      '<div style="display:grid;gap:10px"><button class="btn btn-oro" data-otra>Registrar otra</button><button class="btn btn-linea" data-ver>Ver mis novedades</button></div></div>', function (c) {
      $('[data-otra]', c).onclick = function () { cerrarModal(); pintarNueva(); };
      $('[data-ver]', c).onclick = function () { cerrarModal(); ST.comTab = 'lista'; pintarCom(); };
    });
  }

  /* ----- Mis novedades ----- */
  var GRUPOS_COM = {
    curso: { t: 'En curso', f: function (n) { return n.estado === E.REG || n.estado === E.REV; } },
    resp: { t: 'Respondidas', f: function (n) { return n.estado === E.RES; } },
    cerr: { t: 'Cerradas', f: function (n) { return n.estado === E.CER; } },
    todas: { t: 'Todas', f: function () { return true; } }
  };
  function pintarListaNovs() {
    var v = $('#vista'); if (!v) return;
    var q = ST.comBuscar.toLowerCase();
    var lista = ST.novs.filter(GRUPOS_COM[ST.comFiltro].f).filter(function (n) {
      return !q || (n.id + ' ' + n.dt + ' ' + n.nombreCliente + ' ' + n.codigoCliente + ' ' + n.descripcion).toLowerCase().indexOf(q) >= 0;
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
  }
  function tarjetaNov(n) {
    var nuevo = n.estado === E.RES && !n.leidoCom;
    return '<button class="nov ' + esc(n.tipo) + '" data-nov="' + esc(n.id) + '">' +
      (nuevo ? '<span class="nuevo punto-nuevo">Respuesta nueva</span>' : '') +
      '<div class="arriba"><span class="id">' + esc(n.id) + '</span>' + (nuevo ? '' : pill(n.estado)) + '</div>' +
      '<div><span class="dt">' + esc(n.dt) + '</span> · ' + esc(n.nombreCliente || 'Sin cliente') + '</div>' +
      '<div class="desc">' + esc(n.descripcion) + '</div>' +
      '<div class="meta"><span>' + (n.tipo === 'ENTREGA' ? '🚚' : '💰') + ' ' + esc(n.motivo) + '</span><span>🕒 ' + fecha(n.fechaRegistro) + '</span>' +
      (n.editada ? '<span class="marca-editada">Editada</span>' : '') + (n.estrellas ? '<span class="estrellas-fijas">' + estrellasTxt(n.estrellas) + '</span>' : '') + '</div></button>';
  }

  function lineaTiempo(n) {
    var pasos = [['📝', 'Registrada', n.fechaRegistro], ['🔍', 'En revisión', n.fechaToma], ['💬', 'Respondida', n.fechaRespuesta], ['⭐', 'Cerrada', n.fechaCalif]];
    return '<div class="linea-tiempo">' + pasos.map(function (p) {
      return '<div class="paso' + (p[2] ? ' hecho' : '') + '"><div class="bola">' + p[0] + '</div>' + p[1] + '<small>' + (p[2] ? fecha(p[2]) : '') + '</small></div>';
    }).join('') + '</div>';
  }
  function bloqueDatos(n, staff) {
    return '<div class="tarjeta datos">' +
      '<div><small>DT</small><span>' + esc(n.dt) + '</span></div>' +
      '<div><small>Tipo</small><span><span class="tipo-tag ' + esc(n.tipo) + '">' + esc(n.tipoNombre) + '</span></span></div>' +
      '<div><small>Motivo</small><span>' + esc(n.motivo) + '</span></div>' +
      '<div><small>Cliente</small><span>' + esc(n.nombreCliente || '—') + (n.codigoCliente ? ' · ' + esc(n.codigoCliente) : '') + '</span></div>' +
      (staff ? '<div><small>COM</small><span>' + esc(n.comCodigo) + (n.comNombre ? ' · ' + esc(n.comNombre) : '') + '</span></div><div><small>Unidad</small><span>' + esc(n.unidad) + '</span></div>' : '') +
      '<div><small>Registrada</small><span>' + fecha(n.fechaRegistro) + '</span></div>' +
      (n.responsable ? '<div><small>Responsable</small><span>' + esc(n.responsable) + '</span></div>' : '') +
      '<div class="full"><small>Descripción</small><span class="texto-largo" style="font-weight:600">' + esc(n.descripcion) + '</span></div>' +
      (n.editada ? '<div class="full"><span class="marca-editada">✏️ Editada por el COM ' + n.ediciones + (n.ediciones === 1 ? ' vez' : ' veces') + ' · última: ' + fecha(n.fechaUltEdicion) + '</span></div>' : '') +
      '</div>';
  }
  function bloqueRespuesta(n) {
    if (!n.respuesta) return '';
    return '<div class="respuesta"><h4>💬 Respuesta de ' + esc(n.responsable) + '</h4><div class="texto-largo">' + esc(n.respuesta) + '</div>' +
      '<div class="ayuda" style="margin-top:8px;font-size:12.5px;color:var(--gris)">' + fecha(n.fechaRespuesta) + ' · tiempo de respuesta: <b>' + horas(n.hRespuesta) + '</b></div></div>';
  }
  function bloqueCalif(n) {
    if (!n.estrellas) return '';
    return '<div class="tarjeta" style="text-align:center"><div class="etq">Calificación del COM</div><div class="estrellas-fijas" style="font-size:28px">' + estrellasTxt(n.estrellas) + '</div>' +
      (n.comentarioCalif ? '<div class="texto-largo" style="margin-top:6px">“' + esc(n.comentarioCalif) + '”</div>' : '') + '</div>';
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
      '<div class="tarjeta">' + lineaTiempo(n) + '</div>' + bloqueRespuesta(n) +
      (califica ? '<div class="tarjeta" style="text-align:center"><div class="etq" style="margin-bottom:8px">¿Cómo calificas esta respuesta?</div>' +
        '<div class="estrellas" id="est">' + [1, 2, 3, 4, 5].map(function (i) { return '<button data-e="' + i + '" aria-label="' + i + ' estrellas">★</button>'; }).join('') + '</div>' +
        '<textarea class="input" id="ccal" placeholder="Comentario (opcional)" style="min-height:70px;margin:12px 0"></textarea>' +
        '<button class="btn btn-oro btn-bloque" id="bcal" disabled>Calificar y cerrar</button></div>' : '') +
      bloqueCalif(n) + bloqueDatos(n, false) +
      (n.puedeEditar ? '<button class="btn btn-linea btn-bloque" id="bedit">✏️ Editar (disponible hasta ' + fecha(n.editableHasta) + ')</button>' : '') +
      bloqueHistorial(),
      function (c) {
        cargarHistorial(c, n.id);
        if (califica) {
          var val = 0;
          $$('[data-e]', c).forEach(function (b) { b.onclick = function () { val = +b.dataset.e; $$('[data-e]', c).forEach(function (x) { x.classList.toggle('on', +x.dataset.e <= val); }); $('#bcal', c).disabled = false; }; });
          $('#bcal', c).onclick = function () {
            this.disabled = true;
            api('calificar', { id: n.id, estrellas: val, comentario: $('#ccal', c).value }).then(function (r) {
              reemplazar(r); pintarBadge(); toast('¡Gracias por calificar! La novedad quedó cerrada.'); detalleCom(r.id); pintarListaNovs();
            }).catch(function (e) { toast(e.message, true); $('#bcal', c).disabled = false; });
          };
        }
        if (n.puedeEditar) $('#bedit', c).onclick = function () { editarCom(n); };
      });
    if (n.estado === E.RES && !n.leidoCom) {
      n.leidoCom = true; pintarBadge(); pintarListaNovs();
      api('marcarLeida', { id: n.id }).catch(function () {});
    }
  }
  function editarCom(n) {
    abrirModal('<h3>Editar ' + esc(n.id) + '</h3>', '<div class="ayuda" style="color:var(--gris)">Quien responde verá que la novedad fue editada.</div><div class="tarjeta" id="cform">' + formHTML(n) + '</div>', function (c) {
      bindForm($('#cform', c), n, function (datos) {
        return api('editar', { id: n.id, datos: datos }).then(function (r) { reemplazar(r); toast('Cambios guardados.'); detalleCom(r.id); pintarListaNovs(); });
      });
    });
  }

  /* =================== VISTA SAC / CARTERA / ADMIN =================== */
  var GRUPOS_ST = {
    pendientes: { t: 'Pendientes', f: function (n) { return n.estado === E.REG; } },
    revision: { t: 'En revisión', f: function (n) { return n.estado === E.REV; } },
    respondidas: { t: 'Respondidas', f: function (n) { return n.estado === E.RES; } },
    cerradas: { t: 'Cerradas', f: function (n) { return n.estado === E.CER; } },
    todas: { t: 'Todas', f: function () { return true; } }
  };
  function inicioStaff() {
    var u = ST.user;
    var area = u.rol === 'ADMIN' ? 'Administrador · todas las novedades' : u.rol === 'SAC' ? 'Servicio al Cliente · novedades de entrega' : 'Cartera · novedades de cartera';
    $app.innerHTML = cabecera(u.nombre + ' · ' + area) + '<main class="contenedor ancho" id="vista">' + cargando() + '</main>';
    bindSalir();
    refrescarStaff();
    clearInterval(ST.timer); ST.timer = setInterval(function () { if (!$modal.innerHTML) refrescarStaff(); }, 60000);
  }
  function refrescarStaff() {
    return api('bandeja').then(function (l) { ST.novs = l; pintarStaff(); }).catch(function (e) { toast(e.message, true); });
  }
  function promedio(arr) { return arr.length ? arr.reduce(function (a, b) { return a + b; }, 0) / arr.length : null; }
  function pintarStaff() {
    var v = $('#vista'); if (!v) return;
    var all = ST.novs, admin = ST.user.rol === 'ADMIN';
    var pend = all.filter(GRUPOS_ST.pendientes.f);
    var masVieja = pend.reduce(function (m, n) { return !m || n.fechaRegistro < m ? n.fechaRegistro : m; }, null);
    var tResp = promedio(all.filter(function (n) { return n.hRespuesta != null; }).map(function (n) { return n.hRespuesta; }));
    var cal = promedio(all.filter(function (n) { return n.estrellas; }).map(function (n) { return n.estrellas; }));
    var q = ST.stBuscar.toLowerCase();
    var lista = all.filter(GRUPOS_ST[ST.stFiltro].f).filter(function (n) {
      return (!ST.stUnidad || n.unidad === ST.stUnidad) && (!ST.stTipo || n.tipo === ST.stTipo) &&
        (!q || (n.id + ' ' + n.dt + ' ' + n.nombreCliente + ' ' + n.codigoCliente + ' ' + n.comCodigo + ' ' + n.descripcion).toLowerCase().indexOf(q) >= 0);
    });
    v.innerHTML =
      '<div class="kpis">' +
      '<div class="kpi' + (pend.length ? ' alerta' : '') + '"><small>Pendientes</small><b>' + pend.length + '</b><span>' + (masVieja ? 'la más antigua ' + hace(masVieja) : 'al día ✓') + '</span></div>' +
      '<div class="kpi"><small>En revisión</small><b>' + all.filter(GRUPOS_ST.revision.f).length + '</b><span>casos tomados</span></div>' +
      '<div class="kpi"><small>Tiempo prom. respuesta</small><b>' + horas(tResp) + '</b><span>desde el registro</span></div>' +
      '<div class="kpi"><small>Calificación prom.</small><b>' + (cal ? cal.toFixed(1) + ' ★' : '—') + '</b><span>' + all.filter(function (n) { return n.estrellas; }).length + ' calificadas</span></div>' +
      '<div class="kpi"><small>Total</small><b>' + all.length + '</b><span>novedades registradas</span></div></div>' +
      '<div class="segmento">' + Object.keys(GRUPOS_ST).map(function (k) {
        return '<button data-g="' + k + '" class="' + (ST.stFiltro === k ? 'activo' : '') + '">' + GRUPOS_ST[k].t + '<span class="n">' + all.filter(GRUPOS_ST[k].f).length + '</span></button>';
      }).join('') + '</div>' +
      '<div class="filtros"><input class="input" id="bst" placeholder="🔎 Buscar por NOV, DT, cliente, COM…" value="' + esc(ST.stBuscar) + '">' +
      '<select class="input" id="fu"><option value="">Todas las unidades</option>' + ST.cat.unidades.map(function (u) { return '<option' + (u === ST.stUnidad ? ' selected' : '') + '>' + esc(u) + '</option>'; }).join('') + '</select>' +
      (admin ? '<select class="input" id="ft"><option value="">Todos los tipos</option><option value="ENTREGA"' + (ST.stTipo === 'ENTREGA' ? ' selected' : '') + '>De la entrega</option><option value="CARTERA"' + (ST.stTipo === 'CARTERA' ? ' selected' : '') + '>De cartera</option></select>' : '') +
      '<button class="btn btn-linea btn-chico" id="brf">↻ Actualizar</button>' +
      (admin ? '<button class="btn btn-azul btn-chico" id="bcsv">⬇ Exportar CSV</button>' : '') + '</div>' +
      (lista.length ? '<div class="tabla-wrap"><table><thead><tr><th>Novedad</th><th>DT / Cliente</th><th>Tipo</th><th>COM</th><th>Estado</th><th>Tiempo</th></tr></thead><tbody>' +
        lista.map(filaStaff).join('') + '</tbody></table></div>' :
        '<div class="vacio tarjeta"><img src="assets/chigui.webp" alt=""><b>¡Todo al día!</b>No hay novedades en esta sección.</div>');
    $$('[data-g]').forEach(function (b) { b.onclick = function () { ST.stFiltro = b.dataset.g; pintarStaff(); }; });
    $('#bst').oninput = function (e) { ST.stBuscar = e.target.value; var p = e.target.selectionStart; pintarStaff(); var nb = $('#bst'); nb.focus(); nb.setSelectionRange(p, p); };
    $('#fu').onchange = function (e) { ST.stUnidad = e.target.value; pintarStaff(); };
    if (admin) { $('#ft').onchange = function (e) { ST.stTipo = e.target.value; pintarStaff(); }; $('#bcsv').onclick = exportarCSV; }
    $('#brf').onclick = refrescarStaff;
    $$('[data-nov]').forEach(function (tr) { tr.onclick = function () { detalleStaff(tr.dataset.nov); }; });
  }
  function filaStaff(n) {
    var abierta = n.estado === E.REG || n.estado === E.REV;
    var t = abierta ? (Date.now() - new Date(n.fechaRegistro)) / 36e5 : n.hRespuesta;
    return '<tr class="fila" data-nov="' + esc(n.id) + '"><td><b>' + esc(n.id) + '</b>' + (n.editada ? ' <span class="marca-editada">editada</span>' : '') + '<div class="sub">' + fecha(n.fechaRegistro) + '</div></td>' +
      '<td><b style="color:var(--azul)">' + esc(n.dt) + '</b><div class="sub">' + esc(n.nombreCliente || '—') + '</div></td>' +
      '<td><span class="tipo-tag ' + esc(n.tipo) + '">' + esc(n.tipoNombre) + '</span><div class="sub">' + esc(n.motivo) + '</div></td>' +
      '<td>' + esc(n.comCodigo) + '<div class="sub">' + esc(n.unidad) + '</div></td>' +
      '<td>' + pill(n.estado) + (n.estrellas ? '<div class="estrellas-fijas" style="font-size:13px">' + estrellasTxt(n.estrellas) + '</div>' : '') + '</td>' +
      '<td class="' + (t > 24 ? 'tiempo-alto' : '') + '">' + horas(t) + '<div class="sub">' + (abierta ? 'abierta' : 'respuesta') + '</div></td></tr>';
  }
  function detalleStaff(id) {
    var n = ST.novs.filter(function (x) { return x.id === id; })[0]; if (!n) return;
    var abierta = n.estado === E.REG || n.estado === E.REV;
    abrirModal('<h3>' + esc(n.id) + '</h3>' + pill(n.estado),
      '<div class="tarjeta">' + lineaTiempo(n) + '</div>' + bloqueDatos(n, true) + bloqueRespuesta(n) + bloqueCalif(n) +
      (abierta ? '<div class="tarjeta">' +
        (n.estado === E.REG ? '<button class="btn btn-azul btn-bloque" id="btomar" style="margin-bottom:14px">🔍 Tomar caso (pasar a En revisión)</button>' : '') +
        '<div class="campo" style="margin:0 0 12px"><label for="resp">Respuesta para el COM</label><textarea class="input" id="resp" maxlength="3000" placeholder="Escribe la respuesta o solución…"></textarea></div>' +
        '<button class="btn btn-oro btn-bloque" id="bresp">💬 Enviar respuesta</button></div>' : '') +
      bloqueHistorial(),
      function (c) {
        cargarHistorial(c, n.id);
        if (!abierta) return;
        var bt = $('#btomar', c);
        if (bt) bt.onclick = function () {
          bt.disabled = true;
          api('tomar', { id: n.id }).then(function (r) { reemplazar(r); toast('Caso tomado: ahora está En revisión.'); detalleStaff(r.id); pintarStaff(); })
            .catch(function (e) { toast(e.message, true); bt.disabled = false; });
        };
        $('#bresp', c).onclick = function () {
          var txt = $('#resp', c).value.trim();
          if (txt.length < 5) return toast('Escribe la respuesta.', true);
          var b = this; b.disabled = true;
          api('responder', { id: n.id, respuesta: txt }).then(function (r) { reemplazar(r); toast('Respuesta enviada al COM.'); detalleStaff(r.id); pintarStaff(); })
            .catch(function (e) { toast(e.message, true); b.disabled = false; });
        };
      });
  }
  function exportarCSV() {
    var cols = NovCore.COLS.Novedades.concat(['hToma', 'hRespuesta']);
    var lin = [cols.join(';')].concat(ST.novs.map(function (n) {
      return cols.map(function (k) { var v = n[k] == null ? '' : n[k]; if (typeof v === 'number') v = String(Math.round(v * 100) / 100).replace('.', ','); return '"' + String(v).replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"'; }).join(';');
    }));
    var blob = new Blob(['﻿' + lin.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'novedades_sac_' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
  }

  /* ---------------- Arranque ---------------- */
  function arrancar() {
    $app.innerHTML = '<section class="portada" style="justify-content:center"><img class="escudo" src="assets/escudo.webp" alt="">' + cargando() + '</section>';
    api('catalogo').then(function (cat) {
      ST.cat = cat;
      if (leerSesion()) { if (ST.user.rol === 'COM') inicioCom(); else inicioStaff(); }
      else portada();
    }).catch(function (e) {
      $app.innerHTML = '<section class="portada" style="justify-content:center"><img class="escudo" src="assets/escudo.webp" alt=""><div class="tarjeta" style="max-width:360px">' +
        '<b>No pudimos conectar con el servidor.</b><p>' + esc(e.message) + '</p><button class="btn btn-oro btn-bloque" onclick="location.reload()">Reintentar</button></div></section>';
    });
  }
  arrancar();
})();
