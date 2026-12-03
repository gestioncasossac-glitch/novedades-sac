/*
 * Novedades SAC · Gerencia Llanos
 * Motor de reglas de negocio. El MISMO código corre en:
 *  - Google Apps Script (backend real, sobre Google Sheets)
 *  - El navegador en "modo demo" (sobre localStorage)
 * Solo cambia el "store" (adaptador de datos) que se le entrega.
 */
var NovCore = (function () {
  var E = { REG: 'Registrada', REV: 'En revisión', RES: 'Respondida', CER: 'Cerrada' };
  var TIPOS = { ENTREGA: 'De la entrega', CARTERA: 'De cartera' };
  var MOTIVOS = {
    ENTREGA: ['Entrega incompleta', 'Faltante de producto', 'Producto averiado', 'Producto cambiado', 'Pedido no entregado', 'Otro'],
    CARTERA: ['Saldo no reconocido', 'Cobro de envase', 'Factura ya pagada', 'Pérdida de descuento', 'Bono perdido', 'Otro']
  };
  var ROL_TIPO = { SAC: 'ENTREGA', CARTERA: 'CARTERA' }; // qué tipo atiende cada rol
  var EDIT_HORAS = 24;
  var DT_REGEX = /^[A-Z0-9][A-Z0-9-]{3,19}$/; // ajustar cuando se confirme el formato del DT

  var COLS = {
    Novedades: ['id', 'fechaRegistro', 'unidad', 'comCodigo', 'comZona', 'comNombre', 'dt', 'codigoCliente', 'nombreCliente',
      'tipo', 'motivo', 'descripcion', 'estado', 'responsable', 'fechaToma', 'respuesta', 'fechaRespuesta',
      'resuelta', 'comentarioCalif', 'fechaCalif', 'editada', 'ediciones', 'fechaUltEdicion', 'leidoCom'],
    Historial: ['fecha', 'id', 'actor', 'accion', 'detalle'],
    COMs: ['unidad', 'codigo', 'zona', 'nombre', 'activo'],
    Usuarios: ['usuario', 'nombre', 'rol', 'claveHash', 'claveNueva', 'activo'],
    Clientes: ['codigo', 'nombre', 'unidad', 'comCodigo']
  };

  function err(msg, code) { var e = new Error(msg); e.code = code || 'ERROR'; return e; }
  function s(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function activo(r) { var a = s(r.activo).toUpperCase(); return a === '' || a === 'SI' || a === 'SÍ' || a === 'TRUE'; }
  function horasEntre(a, b) { return (new Date(b) - new Date(a)) / 36e5; }

  function create(S) {
    function iso() { return S.now().toISOString(); }
    function log(id, actor, accion, detalle) {
      S.append('Historial', { fecha: iso(), id: id, actor: actor, accion: accion, detalle: detalle || '' });
    }
    function sesion(req, roles) {
      var u = req.token ? S.sessGet(req.token) : null;
      if (!u) throw err('Tu sesión expiró. Ingresa de nuevo.', 'SESION');
      if (roles && roles.indexOf(u.rol) < 0) throw err('No tienes permiso para esta acción.', 'PERMISO');
      return u;
    }
    function nombreActor(u) { return u.rol === 'COM' ? (u.codigo + (u.nombre ? ' · ' + u.nombre : '')) : (u.nombre || u.usuario) + ' (' + u.rol + ')'; }
    function getNov(id) {
      var n = S.find('Novedades', 'id', s(id));
      if (!n) throw err('No se encontró la novedad ' + id + '.');
      return n;
    }
    function puedeVerStaff(u, n) { return u.rol === 'ADMIN' || ROL_TIPO[u.rol] === n.tipo; }
    function editableHasta(n) { return new Date(new Date(n.fechaRegistro).getTime() + EDIT_HORAS * 36e5).toISOString(); }
    function puedeEditar(n) {
      return (n.estado === E.REG || n.estado === E.REV) && S.now() < new Date(editableHasta(n));
    }
    function decorar(n) {
      var o = {}; for (var k in n) o[k] = n[k];
      o.tipoNombre = TIPOS[n.tipo] || n.tipo;
      o.editableHasta = editableHasta(n);
      o.puedeEditar = puedeEditar(n);
      var rs = s(n.resuelta).toUpperCase(); o.resuelta = rs === 'SI' ? true : rs === 'NO' ? false : null;
      o.ediciones = Number(n.ediciones || 0);
      o.editada = s(n.editada) === 'SI';
      o.leidoCom = s(n.leidoCom) === 'SI';
      o.hToma = n.fechaToma ? horasEntre(n.fechaRegistro, n.fechaToma) : null;
      o.hRespuesta = n.fechaRespuesta ? horasEntre(n.fechaRegistro, n.fechaRespuesta) : null;
      return o;
    }
    function validarNovedad(d) {
      var dt = s(d.dt).toUpperCase().replace(/\s+/g, '');
      if (!DT_REGEX.test(dt)) throw err('El DT no tiene un formato válido (solo letras, números y guiones, 4 a 20 caracteres).', 'VALIDACION');
      if (!TIPOS[d.tipo]) throw err('Selecciona el tipo de novedad.', 'VALIDACION');
      if (MOTIVOS[d.tipo].indexOf(d.motivo) < 0) throw err('Selecciona el motivo de la novedad.', 'VALIDACION');
      var desc = s(d.descripcion);
      if (desc.length < 10) throw err('Describe la novedad con un poco más de detalle (mínimo 10 caracteres).', 'VALIDACION');
      if (desc.length > 2000) throw err('La descripción es muy larga (máximo 2000 caracteres).', 'VALIDACION');
      return { dt: dt, codigoCliente: s(d.codigoCliente), nombreCliente: s(d.nombreCliente).slice(0, 120),
        tipo: d.tipo, motivo: d.motivo, descripcion: desc };
    }
    function siguienteId() {
      var max = 0;
      S.all('Novedades').forEach(function (r) { var m = /^NOV-(\d+)$/.exec(s(r.id)); if (m) max = Math.max(max, Number(m[1])); });
      return 'NOV-' + ('00000' + (max + 1)).slice(-6);
    }

    var A = {};

    A.catalogo = function () {
      var coms = S.all('COMs').filter(activo).map(function (c) {
        return { unidad: s(c.unidad), codigo: s(c.codigo), zona: s(c.zona), nombre: s(c.nombre) };
      });
      var unidades = []; coms.forEach(function (c) { if (unidades.indexOf(c.unidad) < 0) unidades.push(c.unidad); });
      return { unidades: unidades.sort(), coms: coms, tipos: TIPOS, motivos: MOTIVOS, editHoras: EDIT_HORAS, estados: E };
    };

    // Los COM ingresan sin clave: eligen unidad y código (decisión del negocio).
    A.loginCom = function (req) {
      var codigo = s(req.codigo);
      var c = S.find('COMs', 'codigo', codigo);
      if (!c || !activo(c)) throw err('COM no encontrado o inactivo.');
      var u = { rol: 'COM', codigo: codigo, unidad: s(c.unidad), zona: s(c.zona), nombre: s(c.nombre) };
      var t = S.newToken(); S.sessPut(t, u);
      return { token: t, usuario: u };
    };

    A.loginStaff = function (req) {
      var usuario = s(req.usuario).toLowerCase(), clave = s(req.clave);
      var r = S.find('Usuarios', 'usuario', usuario);
      if (!r || !activo(r)) throw err('Usuario o clave incorrectos.', 'AUTH');
      var h = S.hash('staff|' + usuario + '|' + clave);
      if (s(r.claveNueva)) {
        if (clave !== s(r.claveNueva)) throw err('Usuario o clave incorrectos.', 'AUTH');
        S.update('Usuarios', 'usuario', usuario, { claveHash: h, claveNueva: '' });
      } else if (s(r.claveHash) !== h) throw err('Usuario o clave incorrectos.', 'AUTH');
      var rol = s(r.rol).toUpperCase();
      if (['SAC', 'CARTERA', 'ADMIN'].indexOf(rol) < 0) throw err('El usuario no tiene un rol válido.');
      var u = { rol: rol, usuario: usuario, nombre: s(r.nombre) || usuario };
      var t = S.newToken(); S.sessPut(t, u);
      return { token: t, usuario: u };
    };

    A.yo = function (req) { return sesion(req); };

    A.cliente = function (req) {
      sesion(req);
      var c = S.find('Clientes', 'codigo', s(req.codigo));
      return c ? { codigo: s(c.codigo), nombre: s(c.nombre), unidad: s(c.unidad), comCodigo: s(c.comCodigo) } : null;
    };

    A.crear = function (req) {
      var u = sesion(req, ['COM']);
      var d = validarNovedad(req.datos || {});
      var abiertas = S.all('Novedades').filter(function (n) { return s(n.dt) === d.dt && n.estado !== E.CER; });
      if (abiertas.length && !req.confirmarDuplicado) {
        var e = err('Ya existe una novedad abierta para el DT ' + d.dt + ' (' + abiertas.map(function (n) { return n.id; }).join(', ') + '). ¿Quieres registrarla de todas formas?', 'DUPLICADO');
        throw e;
      }
      var n = {
        id: siguienteId(), fechaRegistro: iso(), unidad: u.unidad, comCodigo: u.codigo, comZona: u.zona, comNombre: u.nombre,
        dt: d.dt, codigoCliente: d.codigoCliente, nombreCliente: d.nombreCliente, tipo: d.tipo, motivo: d.motivo,
        descripcion: d.descripcion, estado: E.REG, responsable: '', fechaToma: '', respuesta: '', fechaRespuesta: '',
        resuelta: '', comentarioCalif: '', fechaCalif: '', editada: '', ediciones: '0', fechaUltEdicion: '', leidoCom: 'SI'
      };
      S.append('Novedades', n);
      log(n.id, nombreActor(u), 'Registrada', TIPOS[n.tipo] + ' · ' + n.motivo + (abiertas.length ? ' · registrada pese a duplicado' : ''));
      return decorar(n);
    };

    A.misNovedades = function (req) {
      var u = sesion(req, ['COM']);
      return S.all('Novedades').filter(function (n) { return s(n.comCodigo) === u.codigo; })
        .map(decorar).sort(function (a, b) { return a.fechaRegistro < b.fechaRegistro ? 1 : -1; });
    };

    A.editar = function (req) {
      var u = sesion(req, ['COM']);
      var n = getNov(req.id);
      if (s(n.comCodigo) !== u.codigo) throw err('Solo puedes editar tus novedades.', 'PERMISO');
      if (!puedeEditar(n)) throw err('Esta novedad ya no se puede editar (pasaron ' + EDIT_HORAS + ' h o ya fue respondida).', 'BLOQUEADA');
      var d = validarNovedad(req.datos || {});
      var cambios = [], patch = {};
      ['dt', 'codigoCliente', 'nombreCliente', 'tipo', 'motivo', 'descripcion'].forEach(function (k) {
        if (s(n[k]) !== d[k]) { patch[k] = d[k]; cambios.push(k + ': "' + s(n[k]).slice(0, 60) + '" → "' + d[k].slice(0, 60) + '"'); }
      });
      if (!cambios.length) return decorar(n);
      if (patch.tipo && n.estado === E.REV) { patch.estado = E.REG; patch.responsable = ''; patch.fechaToma = ''; }
      patch.editada = 'SI'; patch.ediciones = String(Number(n.ediciones || 0) + 1); patch.fechaUltEdicion = iso();
      S.update('Novedades', 'id', n.id, patch);
      log(n.id, nombreActor(u), 'Editada por el COM', cambios.join(' | '));
      for (var k in patch) n[k] = patch[k];
      return decorar(n);
    };

    A.marcarLeida = function (req) {
      var u = sesion(req, ['COM']);
      var n = getNov(req.id);
      if (s(n.comCodigo) !== u.codigo) throw err('No permitido.', 'PERMISO');
      if (s(n.leidoCom) !== 'SI') S.update('Novedades', 'id', n.id, { leidoCom: 'SI' });
      return true;
    };

    // El COM confirma si su novedad quedó resuelta (Sí / No). Con cualquiera de las dos se cierra.
    A.calificar = function (req) {
      var u = sesion(req, ['COM']);
      var n = getNov(req.id);
      if (s(n.comCodigo) !== u.codigo) throw err('Solo puedes cerrar tus novedades.', 'PERMISO');
      if (n.estado !== E.RES) throw err('Solo se pueden cerrar novedades respondidas.');
      if (req.resuelta !== true && req.resuelta !== false) throw err('Indica si tu novedad quedó resuelta.', 'VALIDACION');
      var com = s(req.comentario).slice(0, 500);
      if (!req.resuelta && com.length < 5) throw err('Cuéntanos qué faltó para resolver tu novedad.', 'VALIDACION');
      var patch = { resuelta: req.resuelta ? 'SI' : 'NO', comentarioCalif: com, fechaCalif: iso(), estado: E.CER, leidoCom: 'SI' };
      S.update('Novedades', 'id', n.id, patch);
      log(n.id, nombreActor(u), req.resuelta ? 'Cerrada · Resuelta' : 'Cerrada · No resuelta', com);
      for (var k in patch) n[k] = patch[k];
      return decorar(n);
    };

    A.bandeja = function (req) {
      var u = sesion(req, ['SAC', 'CARTERA', 'ADMIN']);
      return S.all('Novedades').filter(function (n) { return puedeVerStaff(u, n); })
        .map(decorar).sort(function (a, b) { return a.fechaRegistro < b.fechaRegistro ? 1 : -1; });
    };

    A.tomar = function (req) {
      var u = sesion(req, ['SAC', 'CARTERA', 'ADMIN']);
      var n = getNov(req.id);
      if (!puedeVerStaff(u, n)) throw err('Esta novedad no corresponde a tu área.', 'PERMISO');
      if (n.estado !== E.REG) return decorar(n);
      var patch = { estado: E.REV, responsable: u.nombre, fechaToma: iso() };
      S.update('Novedades', 'id', n.id, patch);
      log(n.id, nombreActor(u), 'En revisión', '');
      for (var k in patch) n[k] = patch[k];
      return decorar(n);
    };

    A.responder = function (req) {
      var u = sesion(req, ['SAC', 'CARTERA', 'ADMIN']);
      var n = getNov(req.id);
      if (!puedeVerStaff(u, n)) throw err('Esta novedad no corresponde a tu área.', 'PERMISO');
      if (n.estado !== E.REG && n.estado !== E.REV) throw err('Esta novedad ya fue respondida.');
      var r = s(req.respuesta);
      if (r.length < 5) throw err('Escribe la respuesta.', 'VALIDACION');
      var t = iso();
      var patch = { estado: E.RES, respuesta: r.slice(0, 3000), responsable: u.nombre, fechaRespuesta: t, leidoCom: '' };
      if (!s(n.fechaToma)) patch.fechaToma = t;
      S.update('Novedades', 'id', n.id, patch);
      log(n.id, nombreActor(u), 'Respondida', '');
      for (var k in patch) n[k] = patch[k];
      return decorar(n);
    };

    A.historial = function (req) {
      var u = sesion(req);
      var n = getNov(req.id);
      if (u.rol === 'COM' ? s(n.comCodigo) !== u.codigo : !puedeVerStaff(u, n)) throw err('No permitido.', 'PERMISO');
      return S.all('Historial').filter(function (h) { return s(h.id) === n.id; })
        .sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });
    };

    var ESCRITURA = { loginCom: 1, loginStaff: 1, crear: 1, editar: 1, marcarLeida: 1, calificar: 1, tomar: 1, responder: 1 };

    return {
      handle: function (req) {
        try {
          var fn = A[req && req.action];
          if (!fn) throw err('Acción no válida.');
          var data = ESCRITURA[req.action] ? S.withLock(function () { return fn(req); }) : fn(req);
          return { ok: true, data: data };
        } catch (e) {
          return { ok: false, error: e.message || String(e), code: e.code || 'ERROR' };
        }
      }
    };
  }

  return { create: create, COLS: COLS, ESTADOS: E, TIPOS: TIPOS, MOTIVOS: MOTIVOS };
})();

if (typeof module !== 'undefined') module.exports = NovCore;
/* ===================== ADAPTADOR GOOGLE SHEETS ===================== */
/* Pega TODO este archivo (Code.gs) en Extensiones → Apps Script de la hoja. */

var TEXTO = '@'; // formato texto plano para que Sheets no convierta fechas ni códigos

function hoja_(nombre) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(nombre);
  if (!sh) {
    sh = ss.insertSheet(nombre);
    sh.getRange(1, 1, 1, NovCore.COLS[nombre].length).setValues([NovCore.COLS[nombre]]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:Z').setNumberFormat(TEXTO);
  }
  return sh;
}

function SheetStore_() {
  var cache = {};
  function tabla(nombre) {
    if (cache[nombre]) return cache[nombre];
    var sh = hoja_(nombre);
    var vals = sh.getDataRange().getDisplayValues();
    var head = vals[0].map(function (h) { return String(h).trim(); });
    // Migración automática: si el código usa una columna que la hoja no tiene, se agrega al final
    var faltan = (NovCore.COLS[nombre] || []).filter(function (h) { return head.indexOf(h) < 0; });
    if (faltan.length) {
      var c0 = head.length + 1;
      sh.getRange(1, c0, 1, faltan.length).setValues([faltan]).setFontWeight('bold');
      sh.getRange(1, c0, sh.getMaxRows(), faltan.length).setNumberFormat(TEXTO);
      head = head.concat(faltan);
    }
    var rows = [];
    for (var i = 1; i < vals.length; i++) {
      var o = {}; var vacia = true;
      for (var j = 0; j < head.length; j++) { if (head[j]) { var v = vals[i][j] === undefined ? '' : vals[i][j]; o[head[j]] = v; if (v !== '') vacia = false; } }
      if (!vacia) { o.__row = i + 1; rows.push(o); }
    }
    cache[nombre] = { sh: sh, head: head, rows: rows };
    return cache[nombre];
  }
  function limpio(o) { var r = {}; for (var k in o) if (k !== '__row') r[k] = o[k]; return r; }
  return {
    all: function (t) { return tabla(t).rows.map(limpio); },
    find: function (t, campo, valor) {
      // Clientes tiene miles de filas: se busca directo en la columna, sin leer toda la hoja
      if (t === 'Clientes' && !cache[t]) {
        var sh = hoja_(t), last = sh.getLastRow(), nc = sh.getLastColumn();
        if (last < 2 || !String(valor)) return null;
        var head = sh.getRange(1, 1, 1, nc).getDisplayValues()[0].map(function (h) { return String(h).trim(); });
        var c = head.indexOf(campo); if (c < 0) return null;
        var cell = sh.getRange(2, c + 1, last - 1, 1).createTextFinder(String(valor)).matchEntireCell(true).findNext();
        if (!cell) return null;
        var fila = sh.getRange(cell.getRow(), 1, 1, nc).getDisplayValues()[0], o = {};
        head.forEach(function (h, j) { if (h) o[h] = fila[j]; });
        return o;
      }
      var T = tabla(t);
      for (var i = 0; i < T.rows.length; i++) if (String(T.rows[i][campo]).trim() === String(valor)) return limpio(T.rows[i]);
      return null;
    },
    append: function (t, obj) {
      var T = tabla(t);
      var fila = T.head.map(function (h) { return obj[h] === undefined ? '' : String(obj[h]); });
      var r = T.sh.getLastRow() + 1;
      T.sh.getRange(r, 1, 1, fila.length).setNumberFormat(TEXTO).setValues([fila]);
      var o = {}; for (var k in obj) o[k] = String(obj[k]); o.__row = r; T.rows.push(o);
    },
    update: function (t, campo, valor, patch) {
      var T = tabla(t);
      for (var i = 0; i < T.rows.length; i++) {
        if (String(T.rows[i][campo]).trim() === String(valor)) {
          for (var k in patch) {
            var c = T.head.indexOf(k);
            if (c >= 0) { T.sh.getRange(T.rows[i].__row, c + 1).setNumberFormat(TEXTO).setValue(String(patch[k])); T.rows[i][k] = String(patch[k]); }
          }
          return;
        }
      }
      throw new Error('Registro no encontrado: ' + valor);
    },
    now: function () { return new Date(); },
    hash: function (txt) {
      var sal = PropertiesService.getScriptProperties().getProperty('SAL');
      if (!sal) { sal = Utilities.getUuid(); PropertiesService.getScriptProperties().setProperty('SAL', sal); }
      return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sal + '|' + txt, Utilities.Charset.UTF_8)
        .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
    },
    newToken: function () { return Utilities.getUuid() + Utilities.getUuid(); },
    sessGet: function (t) { var v = CacheService.getScriptCache().get('s_' + t); return v ? JSON.parse(v) : null; },
    sessPut: function (t, u) { CacheService.getScriptCache().put('s_' + t, JSON.stringify(u), 21600); }, // 6 horas
    withLock: function (fn) {
      var lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try { return fn(); } finally { lock.releaseLock(); }
    }
  };
}

function doPost(e) {
  var req = {};
  try { req = JSON.parse(e.postData.contents); } catch (x) {}
  var res = NovCore.create(SheetStore_()).handle(req);
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'Novedades SAC · Gerencia Llanos' }))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Ejecuta esta función UNA vez desde el editor: crea las hojas que falten y pide los permisos. */
function configurar() {
  Object.keys(NovCore.COLS).forEach(function (n) { hoja_(n).getRange('A:Z').setNumberFormat(TEXTO); });
  SpreadsheetApp.getActive().toast('Hojas listas. Ahora: Implementar → Nueva implementación → Aplicación web.', 'Novedades SAC', 10);
}
