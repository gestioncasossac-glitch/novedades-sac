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
    // Búsqueda exacta en una columna sin leer toda la hoja (para tablas grandes como DTs)
    findAll: function (t, campo, valor) {
      var sh = hoja_(t), last = sh.getLastRow(), nc = sh.getLastColumn();
      if (last < 2 || !String(valor)) return [];
      var head = sh.getRange(1, 1, 1, nc).getDisplayValues()[0].map(function (h) { return String(h).trim(); });
      var c = head.indexOf(campo); if (c < 0) return [];
      return sh.getRange(2, c + 1, last - 1, 1).createTextFinder(String(valor)).matchEntireCell(true).findAll().map(function (cell) {
        var fila = sh.getRange(cell.getRow(), 1, 1, nc).getDisplayValues()[0], o = {};
        head.forEach(function (h, j) { if (h) o[h] = fila[j]; });
        return o;
      });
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
    removeWhere: function (t, fn) {
      var T = tabla(t);
      var filas = T.rows.filter(function (r) { return fn(limpio(r)); }).map(function (r) { return r.__row; }).sort(function (a, b) { return b - a; });
      filas.forEach(function (r) { T.sh.deleteRow(r); });
      delete cache[t];
      return filas.length;
    },
    // Fotos: se guardan en una carpeta privada de Drive; la app las pide por la API (no quedan públicas)
    saveFoto: function (id, base64) {
      var props = PropertiesService.getScriptProperties(), fid = props.getProperty('CARPETA_FOTOS'), carpeta = null;
      if (fid) { try { carpeta = DriveApp.getFolderById(fid); } catch (e) { carpeta = null; } }
      if (!carpeta) { carpeta = DriveApp.createFolder('Novedades SAC · Fotos'); props.setProperty('CARPETA_FOTOS', carpeta.getId()); }
      var limpio = String(base64).replace(/^data:image\/\w+;base64,/, '');
      var blob = Utilities.newBlob(Utilities.base64Decode(limpio), 'image/jpeg', id + '.jpg');
      return carpeta.createFile(blob).getId();
    },
    borrarFoto: function (fileId) { try { DriveApp.getFileById(fileId).setTrashed(true); } catch (e) {} },
    getFoto: function (fileId) {
      var b = DriveApp.getFileById(fileId).getBlob();
      return 'data:' + (b.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(b.getBytes());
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
      if (!lock.tryLock(25000)) { var e = new Error('La app está atendiendo muchas solicitudes. Intenta de nuevo en unos segundos.'); e.code = 'OCUPADO'; throw e; }
      try { return fn(); } finally { lock.releaseLock(); }
    }
  };
}

function doPost(e) {
  var res;
  try {
    var req = {};
    try { req = JSON.parse(e.postData.contents); } catch (x) {}
    res = NovCore.create(SheetStore_()).handle(req);
  } catch (x) {
    // Pase lo que pase, la app siempre recibe una respuesta JSON (nunca una página de error)
    res = { ok: false, error: 'El servidor tuvo un problema temporal. Intenta de nuevo.', code: 'SERVIDOR' };
    try { console.error(x && x.stack || x); } catch (y) {}
  }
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

/** SOLO ANTES DEL LANZAMIENTO: deja vacías las hojas Novedades e Historial (conserva los encabezados).
 *  Se ejecuta a mano desde el editor; la app web no puede llamarla. */
function vaciarNovedadesEHistorial() {
  ['Novedades', 'Historial'].forEach(function (n) { var sh = hoja_(n), last = sh.getLastRow(); if (last > 1) sh.deleteRows(2, last - 1); });
  SpreadsheetApp.getActive().toast('Novedades e Historial quedaron vacíos.', 'Novedades SAC', 8);
}

// Arranque en limpio para producción: vacía Novedades, Historial e Ingresos y manda a la papelera
// las fotos/evidencias de Drive. Conserva COMs, Clientes, Canales y Usuarios. Ejecutar a mano desde el editor.
function reiniciarParaProduccion() {
  var filas = {};
  ['Novedades', 'Historial', 'Ingresos'].forEach(function (n) { var sh = hoja_(n), last = sh.getLastRow(); filas[n] = Math.max(0, last - 1); if (last > 1) sh.deleteRows(2, last - 1); });
  var fotos = 0, fid = PropertiesService.getScriptProperties().getProperty('CARPETA_FOTOS');
  if (fid) { var it = DriveApp.getFolderById(fid).getFiles(); while (it.hasNext()) { it.next().setTrashed(true); fotos++; } }
  var r = 'Borrado: ' + JSON.stringify(filas) + ' · fotos a la papelera: ' + fotos;
  Logger.log(r);
  return r;
}

// Cambio de claves de SAC, Cartera o Administración: solo desde este editor (la app ya no lo permite).
function fijarClaveStaff_(usuario, clave) {
  if (['sac', 'cartera', 'admin'].indexOf(usuario) < 0 || String(clave).length < 6) throw new Error('Usuario o clave no válidos.');
  var S = SheetStore_();
  S.update('Usuarios', 'usuario', usuario, { claveHash: S.hash('staff|' + usuario + '|' + clave), claveNueva: '' });
  return usuario + ': clave actualizada';
}

// Diagnóstico de almacenamiento: ejecutar a mano desde el editor y ver el registro de ejecución
function estadoAlmacenamiento() {
  var mb = function (b) { return Math.round(b / 1048576 * 10) / 10 + ' MB'; };
  var r = { driveUsado: mb(DriveApp.getStorageUsed()), driveLimite: mb(DriveApp.getStorageLimit()) };
  var fid = PropertiesService.getScriptProperties().getProperty('CARPETA_FOTOS'), n = 0, bytes = 0, mayor = 0;
  if (fid) { var it = DriveApp.getFolderById(fid).getFiles(); while (it.hasNext()) { var f = it.next(); if (f.isTrashed()) continue; n++; bytes += f.getSize(); mayor = Math.max(mayor, f.getSize()); } }
  r.fotos = n; r.fotosPeso = mb(bytes); r.fotoPromedio = n ? Math.round(bytes / n / 1024) + ' KB' : '-'; r.fotoMayor = Math.round(mayor / 1024) + ' KB';
  var ss = SpreadsheetApp.getActive(), celdas = 0;
  r.hojas = ss.getSheets().map(function (sh) { celdas += sh.getMaxRows() * sh.getMaxColumns(); return sh.getName() + ': ' + Math.max(0, sh.getLastRow() - 1) + ' filas'; }).join(' · ');
  r.celdas = celdas + ' de 10.000.000';
  Logger.log(JSON.stringify(r, null, 1));
  return r;
}

// Carga la asistencia (DT → RR) en la pestaña DTs. Recibe filas [dt, fecha, placa, rr]; reemplaza lo que haya.
function cargarDTs_(filas) {
  var sh = hoja_('DTs');
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
  sh.getRange(2, 1, filas.length, 4).setNumberFormat(TEXTO).setValues(filas.map(function (f) { return f.map(String); }));
  return 'DTs cargados: ' + filas.length;
}
