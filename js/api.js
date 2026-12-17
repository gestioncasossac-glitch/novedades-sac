/* Capa de conexión: backend real (Apps Script) o modo demo local (mismo motor NovCore). */
var API = (function () {
  var URL_API = (window.NOV_CONFIG && window.NOV_CONFIG.API_URL || '').trim();
  var DEMO = !URL_API;

  /* ---------- Modo demo: datos ficticios en este navegador ---------- */
  var KEY = 'novsac_demo_v4';
  function semilla() {
    var ahora = Date.now(), h = 36e5;
    function f(horas) { return new Date(ahora - horas * h).toISOString(); }
    var unidades = ['Ariari', 'Metro Centro', 'Metro Norte', 'Metro Sur'];
    var coms = [];
    unidades.forEach(function (u, i) {
      [1, 2, 3].forEach(function (k) {
        coms.push({ unidad: u, codigo: 'COMDEMO' + (i + 1) + k, zona: 'Zona demo ' + u + ' ' + k, nombre: '', activo: 'SI' });
      });
    });
    var base = { unidad: 'Metro Centro', comCodigo: 'COMDEMO21', comZona: 'Zona demo Metro Centro 1', comNombre: '', responsable: '',
      fechaToma: '', respuesta: '', fechaRespuesta: '', resuelta: '', comentarioCalif: '', fechaCalif: '', editada: '', ediciones: '0', fechaUltEdicion: '', leidoCom: 'SI' };
    function nov(o) { var r = {}; for (var k in base) r[k] = base[k]; for (var j in o) r[j] = o[j]; return r; }
    return {
      COMs: coms,
      Usuarios: [
        { usuario: 'sac', nombre: 'Servicio al Cliente', rol: 'SAC', claveHash: '', claveNueva: 'demo', activo: 'SI' },
        { usuario: 'cartera', nombre: 'Cartera', rol: 'CARTERA', claveHash: '', claveNueva: 'demo', activo: 'SI' },
        { usuario: 'admin', nombre: 'Administrador', rol: 'ADMIN', claveHash: '', claveNueva: 'demo', activo: 'SI' }
      ],
      Canales: unidades.map(function (u) { return { unidad: u, claveHash: '', claveNueva: 'demo', activo: 'SI' }; }),
      Ingresos: [],
      Fotos: {},
      DTs: [{ dt: '8000000001', fecha: '2026-12-01', placa: 'ABC123', rr: 'PEREZ GOMEZ JUAN CARLOS' }, { dt: '8000000002', fecha: '2026-12-02', placa: 'XYZ987', rr: 'RAMIREZ SOTO ANDRES' }],
      Clientes: [
        { codigo: '10000001', nombre: 'Tienda El Llanero', unidad: 'Metro Centro', comCodigo: 'COMDEMO21' },
        { codigo: '10000002', nombre: 'Minimercado La Palma', unidad: 'Metro Sur', comCodigo: 'COMDEMO41' },
        { codigo: '10000003', nombre: 'Estadero El Joropo', unidad: 'Ariari', comCodigo: 'COMDEMO11' }
      ],
      Novedades: [
        nov({ id: 'NOV-000001', fechaRegistro: f(70), dt: 'DT-48211', codigoCliente: '10000001', nombreCliente: 'Tienda El Llanero', tipo: 'ENTREGA', motivo: 'Faltante de producto',
          descripcion: 'Faltaron 2 canastas de Águila 330 ml. El cliente firmó el remisorio con la observación.', estado: 'Cerrada', responsable: 'Servicio al Cliente',
          fechaToma: f(68), respuesta: 'Se programó la reposición de las 2 canastas para la ruta del día siguiente.', fechaRespuesta: f(64), resuelta: 'SI', comentarioCalif: '¡Muy rápido!', fechaCalif: f(60) }),
        nov({ id: 'NOV-000002', fechaRegistro: f(26), dt: 'DT-48377', codigoCliente: '10000001', nombreCliente: 'Tienda El Llanero', tipo: 'CARTERA', motivo: 'Cobro de envase',
          descripcion: 'Al cliente le aparece un cobro de envase que ya había devuelto en la entrega anterior.', estado: 'Respondida', responsable: 'Cartera',
          fechaToma: f(20), respuesta: 'Se validó la devolución del envase y se anuló el cobro. El saldo queda en cero.', fechaRespuesta: f(5), leidoCom: '' }),
        nov({ id: 'NOV-000003', fechaRegistro: f(6), dt: 'DT-48502', codigoCliente: '', nombreCliente: 'Granero San José', tipo: 'ENTREGA', motivo: 'Entrega incompleta',
          descripcion: 'El pedido llegó sin la referencia Pony Malta 1.5 L, el conductor dice que no venía en el cargue.', estado: 'En revisión', responsable: 'Servicio al Cliente', fechaToma: f(4) }),
        nov({ id: 'NOV-000004', fechaRegistro: f(1), dt: 'DT-48590', codigoCliente: '10000002', nombreCliente: 'Minimercado La Palma', unidad: 'Metro Sur', comCodigo: 'COMDEMO41', comZona: 'Zona demo Metro Sur 1',
          tipo: 'CARTERA', motivo: 'Pérdida de descuento', descripcion: 'El cliente pagó a tiempo pero en la factura no se le aplicó el descuento por pronto pago.', estado: 'Registrada' })
      ],
      Historial: [
        { fecha: f(70), id: 'NOV-000001', actor: 'COMDEMO21', accion: 'Registrada', detalle: 'De la entrega · Faltante de producto' },
        { fecha: f(68), id: 'NOV-000001', actor: 'Servicio al Cliente (SAC)', accion: 'En revisión', detalle: '' },
        { fecha: f(64), id: 'NOV-000001', actor: 'Servicio al Cliente (SAC)', accion: 'Respondida', detalle: '' },
        { fecha: f(60), id: 'NOV-000001', actor: 'COMDEMO21', accion: 'Cerrada · Resuelta', detalle: '¡Muy rápido!' },
        { fecha: f(26), id: 'NOV-000002', actor: 'COMDEMO21', accion: 'Registrada', detalle: 'De cartera · Cobro de envase' },
        { fecha: f(5), id: 'NOV-000002', actor: 'Cartera (CARTERA)', accion: 'Respondida', detalle: '' },
        { fecha: f(6), id: 'NOV-000003', actor: 'COMDEMO21', accion: 'Registrada', detalle: 'De la entrega · Entrega incompleta' },
        { fecha: f(4), id: 'NOV-000003', actor: 'Servicio al Cliente (SAC)', accion: 'En revisión', detalle: '' },
        { fecha: f(1), id: 'NOV-000004', actor: 'COMDEMO41', accion: 'Registrada', detalle: 'De cartera · Pérdida de descuento' }
      ],
      _ses: {}
    };
  }
  function cargar() {
    try { var d = JSON.parse(localStorage.getItem(KEY)); if (d && d.COMs) return d; } catch (e) {}
    var s = semilla(); guardar(s); return s;
  }
  function guardar(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
  function copia(o) { return o ? JSON.parse(JSON.stringify(o)) : null; }
  function fnv(t) { var h = 2166136261; for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16); }
  function storeDemo() {
    var D = cargar();
    return {
      all: function (t) { if (t === 'DTs' && !D.DTs) D.DTs = [{ dt: '8000000001', fecha: '2026-12-01', placa: 'ABC123', rr: 'PEREZ GOMEZ JUAN CARLOS' }]; return copia(D[t] || []); },
      find: function (t, c, v) { var r = (D[t] || []).filter(function (x) { return String(x[c]).trim() === String(v); })[0]; return copia(r); },
      append: function (t, o) { (D[t] = D[t] || []).push(copia(o)); guardar(D); },
      update: function (t, c, v, p) { var r = (D[t] || []).filter(function (x) { return String(x[c]).trim() === String(v); })[0]; if (!r) throw new Error('No encontrado'); for (var k in p) r[k] = String(p[k]); guardar(D); },
      removeWhere: function (t, fn) { var antes = (D[t] || []).length; D[t] = (D[t] || []).filter(function (x) { return !fn(copia(x)); }); guardar(D); return antes - D[t].length; },
      now: function () { return new Date(); },
      hash: function (t) { return fnv('demo|' + t); },
      newToken: function () { return Math.random().toString(36).slice(2) + Date.now().toString(36); },
      sessGet: function (t) { return D._ses[t] || null; },
      sessPut: function (t, u) { D._ses[t] = u; guardar(D); },
      saveFoto: function (id, b64) { D.Fotos = D.Fotos || {}; D.Fotos['f' + id] = b64; guardar(D); return 'f' + id; },
      borrarFoto: function (fid) { if (D.Fotos) { delete D.Fotos[fid]; guardar(D); } },
      getFoto: function (fid) { return (D.Fotos || {})[fid] || ''; },
      withLock: function (fn) { return fn(); }
    };
  }

  function call(action, payload) {
    var req = payload || {}; req.action = action;
    if (DEMO) {
      return new Promise(function (ok) { setTimeout(function () { ok(NovCore.create(storeDemo()).handle(req)); }, 180); }).then(desempacar);
    }
    return enviar(req, LECTURA[action] ? 2 : 1);
  }
  // Las consultas se reintentan solas ante fallas pasajeras; las escrituras no (para no duplicar)
  var LECTURA = { catalogo: 1, cliente: 1, misNovedades: 1, bandeja: 1, historial: 1, foto: 1, ingresos: 1, yo: 1 };
  function enviar(req, intentos) {
    var ctl = window.AbortController ? new AbortController() : null, tmr = ctl ? setTimeout(function () { ctl.abort(); }, 60000) : null;
    return fetch(URL_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        return r.text().then(function (t) {
          try { return JSON.parse(t); } catch (e) { return { ok: false, error: 'El servidor no respondió bien. Intenta de nuevo en un momento.', code: 'SERVIDOR' }; }
        });
      }, function (e) {
        return { ok: false, code: 'RED', error: e && e.name === 'AbortError' ? 'La conexión está muy lenta y la solicitud tardó demasiado. Intenta de nuevo.' : 'Sin conexión. Revisa tu internet e intenta de nuevo.' };
      })
      .then(function (res) {
        if (tmr) clearTimeout(tmr);
        var pasajero = res && !res.ok && (res.code === 'RED' || res.code === 'SERVIDOR' || res.code === 'OCUPADO');
        if (pasajero && intentos > 1) return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return enviar(req, intentos - 1); });
        return desempacar(res);
      });
  }
  function desempacar(res) {
    if (res && res.ok) return res.data;
    var e = new Error((res && res.error) || 'Error inesperado.'); e.code = res && res.code; throw e;
  }
  function reiniciarDemo() { localStorage.removeItem(KEY); }

  return { call: call, demo: DEMO, reiniciarDemo: reiniciarDemo };
})();
