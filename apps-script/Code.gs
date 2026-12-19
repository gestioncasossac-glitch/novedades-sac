/*
 * Novedades SAC · Gerencia Llanos
 * Motor de reglas de negocio. El MISMO código corre en:
 *  - Google Apps Script (backend real, sobre Google Sheets)
 *  - El navegador en "modo demo" (sobre localStorage)
 * Solo cambia el "store" (adaptador de datos) que se le entrega.
 */
var NovCore = (function () {
  var E = { REG: 'Registrada', REV: 'En revisión', SEG: 'En seguimiento', RES: 'Respondida', CER: 'Cerrada' };
  // Orden de los tipos = orden en pantalla (Documentos primero por ser sensible)
  var TIPOS = { DOCUMENTOS: 'Documentos', ENTREGA: 'De la entrega', CARTERA: 'De cartera' };
  var MOTIVOS = {
    DOCUMENTOS: ['Factura no entregada', 'Factura con error', 'Remisión o soporte faltante', 'Firma o sello faltante', 'Documento extraviado', 'Otro'],
    ENTREGA: ['Entrega incompleta', 'Faltante de producto', 'Producto averiado', 'Producto cambiado', 'Pedido no entregado', 'Otro'],
    CARTERA: ['Saldo no reconocido', 'Cobro de envase', 'Factura ya pagada', 'Pago de crédito', 'Pérdida de descuento', 'Bono perdido', 'Otro']
  };
  var ROL_TIPOS = { SAC: ['ENTREGA', 'DOCUMENTOS'], CARTERA: ['CARTERA', 'DOCUMENTOS'] }; // qué tipos atiende cada rol
  // ---------- Cuestionario de calidad de respuesta (lo llenan SAC/Cartera; el COM no lo ve) ----------
  // tipo: sn (Sí/No) · lista · num · fecha · texto ; req = obligatoria ; si = {id, v} pregunta condicional
  function q(id, txt, tipo, req, ops, si, ayuda) { return { id: id, txt: txt, tipo: tipo, req: !!req, ops: ops || null, si: si || null, ayuda: ayuda || '' }; }
  var GESTION = [q('gest', 'Describe la gestión realizada', 'texto', 1)];
  var CUESTIONARIO = {
    DOCUMENTOS: {
      'Factura no entregada': [q('fg', '¿La factura está generada en el sistema?', 'sn', 1), q('nf', 'Número de factura', 'texto', 1, null, { id: 'fg', v: 'SI' }),
        q('me', '¿Por qué medio se envía?', 'lista', 1, ['Física con el próximo despacho', 'Correo', 'WhatsApp'], { id: 'fg', v: 'SI' }), q('co', '¿El cliente tiene correo registrado?', 'sn', 0)],
      'Factura con error': [q('de', '¿Qué dato está errado?', 'lista', 1, ['NIT', 'Razón social', 'Valores', 'Productos', 'Fecha', 'Otro']), q('ar', '¿Se anuló y se reemitió la factura?', 'sn', 1),
        q('nn', 'Número de la nueva factura', 'texto', 1, null, { id: 'ar', v: 'SI' }), q('or', '¿Dónde se originó el error?', 'lista', 1, ['Comercial', 'Facturación', 'Sistema'])],
      'Remisión o soporte faltante': [q('df', '¿Qué documento falta?', 'lista', 1, ['Remisión', 'Soporte de entrega', 'Certificado', 'Otro']), q('cs', '¿Se encontró copia en el sistema?', 'sn', 1),
        q('me', '¿Por qué medio se envió?', 'lista', 1, ['Correo', 'WhatsApp', 'Físico'], { id: 'cs', v: 'SI' })],
      'Firma o sello faltante': [q('qf', '¿Quién debía firmar o sellar?', 'lista', 1, ['Conductor', 'Cliente', 'Auxiliar']), q('gf', '¿Se gestionó la firma o el sello?', 'sn', 1), q('rec', '¿El documento se puede recuperar?', 'sn', 0)],
      'Documento extraviado': [q('dn', '¿Dónde se extravió?', 'lista', 1, ['Ruta', 'CD', 'Cliente', 'Desconocido']), q('re', '¿Se puede reimprimir o reemitir?', 'sn', 1), q('ic', '¿Tiene impacto en cartera?', 'sn', 1)],
      'Otro': GESTION
    },
    ENTREGA: {
      'Entrega incompleta': [q('vc', '¿Se verificó contra el cargue o el picking?', 'sn', 1), q('ref', 'Referencias y cantidades faltantes', 'texto', 1),
        q('or', '¿Dónde se originó el faltante?', 'lista', 1, ['Alistamiento', 'Cargue', 'Ruta', 'Sistema']), q('fr', '¿Cuándo se repone?', 'fecha', 0)],
      'Faltante de producto': [q('rf', '¿El cliente firmó el remisorio con la observación?', 'sn', 1), q('cant', 'Cantidad faltante', 'num', 1), q('vc', '¿Se validó con el conductor?', 'sn', 1),
        q('sol', '¿Cómo se soluciona?', 'lista', 1, ['Reposición', 'Nota crédito'])],
      'Producto averiado': [q('ta', 'Tipo de avería', 'lista', 1, ['Rotura', 'Golpe', 'Derrame', 'Vencido', 'Otro']), q('cant', 'Cantidad afectada', 'num', 1), q('rec', '¿Se recoge el producto averiado?', 'sn', 1),
        q('don', '¿Dónde ocurrió la avería?', 'lista', 1, ['Transporte', 'Bodega', 'Cliente'])],
      'Producto cambiado': [q('pe', 'Producto pedido vs. producto entregado', 'texto', 1), q('ac', '¿El cliente aceptó el producto?', 'sn', 1),
        q('sol', '¿Cómo se soluciona?', 'lista', 1, ['Cambio de producto', 'Ajuste de factura']), q('or', '¿Dónde se originó el error?', 'lista', 1, ['Toma de pedido', 'Alistamiento', 'Cargue'])],
      'Pedido no entregado': [q('cc', '¿Se confirmó la razón con el conductor?', 'sn', 1), q('raz', 'Razón', 'lista', 1, ['Cliente cerrado', 'Sin dinero', 'Fuera de ruta', 'Tiempo', 'Rechazo', 'Otro']),
        q('rp', '¿Se reprograma?', 'sn', 1), q('rpf', 'Fecha de reprogramación', 'fecha', 1, null, { id: 'rp', v: 'SI' }), q('fe', '¿El pedido figura como entregado en el sistema?', 'sn', 1)],
      'Otro': GESTION
    },
    CARTERA: {
      'Saldo no reconocido': [q('ec', '¿Se revisó el estado de cuenta?', 'sn', 1), q('cor', '¿A qué corresponde el saldo?', 'lista', 1, ['Factura', 'Envase', 'Nota débito', 'Error']),
        q('sp', '¿El cliente tiene soporte de pago?', 'sn', 1), q('aj', '¿Se ajustó el saldo?', 'sn', 1)],
      'Cobro de envase': [q('cant', 'Cantidad de canastas o envase en disputa', 'num', 1), q('dv', '¿Se verificó la devolución en el sistema?', 'sn', 1), q('pr', '¿Hay préstamo autorizado?', 'sn', 1), q('an', '¿Se anula el cobro?', 'sn', 1)],
      'Factura ya pagada': [q('mp', 'Medio de pago', 'lista', 1, ['Efectivo', 'Transferencia', 'Consignación', 'Otro']), q('sp', '¿El cliente envió soporte?', 'sn', 1), q('eb', '¿El pago se encontró en bancos?', 'sn', 1), q('ap', '¿Se aplicó el pago?', 'sn', 1)],
      'Pago de crédito': [q('val', 'Valor abonado ($)', 'num', 1), q('fp', 'Fecha del pago', 'fecha', 1), q('ap', '¿El pago se encontró y se aplicó al crédito?', 'sn', 1), q('cu', '¿El cupo quedó actualizado?', 'sn', 1)],
      'Pérdida de descuento': [q('td', 'Tipo de descuento', 'lista', 1, ['Pronto pago', 'Volumen', 'Promoción', 'Otro']), q('cc', '¿El cliente cumplía las condiciones?', 'sn', 1), q('nc', '¿Se reconoce con nota crédito?', 'sn', 1), q('val', 'Valor reconocido ($)', 'num', 1, null, { id: 'nc', v: 'SI' })],
      'Bono perdido': [q('tb', 'Tipo de bono', 'lista', 1, ['Cumplimiento', 'Temporada', 'Fidelización', 'Otro']), q('va', '¿Se validó que aplica?', 'sn', 1),
        q('ca', '¿Cómo se aplica?', 'lista', 1, ['Nota crédito', 'Próxima factura', 'No aplica']), q('val', 'Valor ($)', 'num', 0)],
      'Otro': GESTION
    }
  };
  var CAUSAS = ['Cargue o alistamiento', 'Transporte o conductor', 'Facturación', 'Sistema', 'Comercial (COM)', 'Cliente', 'Otra'];
  var ACCIONES = ['Reposición', 'Nota crédito', 'Ajuste en sistema', 'Reenvío de documento', 'Recogida', 'No procede', 'Otra'];
  var COMUN = [q('conf', '¿Se confirmó la novedad?', 'lista', 1, ['Sí', 'No', 'Parcial']),
    q('dt', 'DT de la novedad', 'texto', 0, null, null, 'Opcional · al escribirlo te mostramos el Responsable de Reparto (RR) de ese viaje'),
    q('rr', '¿El responsable es el Responsable de Reparto (RR)?', 'sn', 1),
    q('rrn', 'Nombre del Responsable de Reparto', 'texto', 1, null, { id: 'rr', v: 'SI' }, 'PRIMER APELLIDO PRIMER NOMBRE, todo en mayúscula · ej: GARCIA JUAN'),
    q('causa', 'Causa raíz', 'lista', 1, CAUSAS), q('accion', 'Acción tomada', 'lista', 1, ACCIONES),
    q('seg', '¿Requiere seguimiento?', 'sn', 1), q('segFecha', 'Fecha de compromiso del seguimiento', 'fecha', 1, null, { id: 'seg', v: 'SI' })];
  // Toda lista con opción "Otro"/"Otra" pide a continuación cuál (texto obligatorio solo si se elige esa opción)
  function conCual(preg) {
    var out = [];
    preg.forEach(function (p) {
      out.push(p);
      var otra = p.tipo === 'lista' && p.ops ? p.ops.filter(function (o) { return o === 'Otro' || o === 'Otra'; })[0] : null;
      if (otra) out.push(q(p.id + 'Cual', '¿Cuál ' + otra.toLowerCase() + '? Especifica', 'texto', 1, null, { id: p.id, v: otra }));
    });
    return out;
  }
  Object.keys(CUESTIONARIO).forEach(function (t) { Object.keys(CUESTIONARIO[t]).forEach(function (m) { CUESTIONARIO[t][m] = conCual(CUESTIONARIO[t][m]); }); });
  COMUN = conCual(COMUN);
  function preguntasDe(tipo, motivo) { return ((CUESTIONARIO[tipo] || {})[motivo]) || GESTION; }
  // Valida un bloque de respuestas contra sus preguntas; devuelve las respuestas limpias
  function validarBloque(preg, resp, nombre) {
    resp = resp || {}; var out = {};
    preg.forEach(function (p) {
      if (p.si && s(resp[p.si.id]) !== p.si.v) return;          // condicional que no aplica
      var v = s(resp[p.id]);
      if (!v) { if (p.req) throw err(nombre + ': falta responder "' + p.txt + '".', 'VALIDACION'); return; }
      if (p.tipo === 'sn' && v !== 'SI' && v !== 'NO') throw err(nombre + ': "' + p.txt + '" debe ser Sí o No.', 'VALIDACION');
      if (p.tipo === 'lista' && p.ops.indexOf(v) < 0) throw err(nombre + ': opción no válida en "' + p.txt + '".', 'VALIDACION');
      if (p.tipo === 'num' && !/^-?\d+([.,]\d+)?$/.test(v)) throw err(nombre + ': "' + p.txt + '" debe ser un número.', 'VALIDACION');
      if (p.tipo === 'fecha' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw err(nombre + ': "' + p.txt + '" debe ser una fecha.', 'VALIDACION');
      if (p.id === 'rrn') {
        v = v.toUpperCase().replace(/\s+/g, ' ');
        if (!/^[A-ZÁÉÍÓÚÑÜ]+( [A-ZÁÉÍÓÚÑÜ]+)+$/.test(v)) throw err(nombre + ': escribe el nombre del Responsable de Reparto como PRIMER APELLIDO PRIMER NOMBRE, en mayúscula (ej: GARCIA JUAN).', 'VALIDACION');
      }
      out[p.id] = v.slice(0, 300);
    });
    return out;
  }
  var EDIT_HORAS = 6; // el COM edita solo mientras está Registrada y dentro de estas horas

  var COLS = {
    Novedades: ['id', 'fechaRegistro', 'unidad', 'comCodigo', 'comZona', 'comNombre', 'dt', 'codigoCliente', 'nombreCliente',
      'tipo', 'motivo', 'descripcion', 'estado', 'responsable', 'fechaToma', 'respuesta', 'fechaRespuesta',
      'resuelta', 'comentarioCalif', 'fechaCalif', 'editada', 'ediciones', 'fechaUltEdicion', 'leidoCom', 'prueba', 'fotoId',
      'cuestionario', 'causaRaiz', 'accionTomada', 'confirmada', 'fechaCompromiso', 'resultadoSeguimiento', 'fechaSeguimiento', 'evidenciaId', 'reaperturas', 'fechaReapertura', 'rondas'],
    Historial: ['fecha', 'id', 'actor', 'accion', 'detalle'],
    COMs: ['unidad', 'codigo', 'zona', 'nombre', 'activo'],
    Usuarios: ['usuario', 'nombre', 'rol', 'claveHash', 'claveNueva', 'activo'],
    Clientes: ['codigo', 'nombre', 'unidad', 'comCodigo'],
    DTs: ['dt', 'fecha', 'placa', 'rr'],
    Canales: ['unidad', 'claveHash', 'claveNueva', 'activo'],
    Ingresos: ['fecha', 'perfil', 'unidad', 'usuario', 'dispositivo', 'resultado']
  };

  function err(msg, code) { var e = new Error(msg); e.code = code || 'ERROR'; return e; }
  function s(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function activo(r) { var a = s(r.activo).toUpperCase(); return a === '' || a === 'SI' || a === 'SÍ' || a === 'TRUE'; }
  function horasEntre(a, b) { return (new Date(b) - new Date(a)) / 36e5; }

  // ---------- Plazo de respuesta: 3 días hábiles (lun-vie sin festivos de Colombia) ----------
  var SLA_DIAS = 3, DIA = 864e5, TZ_MS = 5 * 36e5; // Bogotá = UTC-5 todo el año
  function ymd(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function diaLocal(v) { var t = new Date(v).getTime() - TZ_MS; return t - ((t % DIA) + DIA) % DIA; } // medianoche local, como UTC
  var _fest = {};
  function festivosCO(y) {
    if (_fest[y]) return _fest[y];
    // Domingo de Pascua (algoritmo de Meeus)
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1, pascua = Date.UTC(y, mes - 1, dia);
    function lunes(ms) { var w = new Date(ms).getUTCDay(); return w === 1 ? ms : ms + ((8 - w) % 7) * DIA; } // Ley Emiliani
    var set = {};
    [[0, 1], [4, 1], [6, 20], [7, 7], [11, 8], [11, 25]].forEach(function (x) { set[ymd(Date.UTC(y, x[0], x[1]))] = 1; });
    [[0, 6], [2, 19], [5, 29], [7, 15], [9, 12], [10, 1], [10, 11]].forEach(function (x) { set[ymd(lunes(Date.UTC(y, x[0], x[1])))] = 1; });
    [-3, -2].forEach(function (o) { set[ymd(pascua + o * DIA)] = 1; });            // Jueves y Viernes Santo
    [43, 64, 71].forEach(function (o) { set[ymd(pascua + o * DIA)] = 1; });        // Ascensión, Corpus, Sagrado Corazón (lunes)
    return (_fest[y] = set);
  }
  function esHabil(dms) { var w = new Date(dms).getUTCDay(); return w !== 0 && w !== 6 && !festivosCO(new Date(dms).getUTCFullYear())[ymd(dms)]; }
  // Vence al final del 3.er día hábil siguiente al día de inicio (registro o reapertura)
  function limiteSLA(inicio) {
    if (!inicio) return '';
    var d = diaLocal(inicio), n = 0;
    while (n < SLA_DIAS) { d += DIA; if (esHabil(d)) n++; }
    return new Date(d + DIA - 1000 + TZ_MS).toISOString();
  }
  function habilesHasta(desdeMs, limiteIso) { // días hábiles que quedan entre hoy y el día límite (incluido)
    var d = diaLocal(desdeMs), fin = diaLocal(limiteIso), n = 0;
    while (d < fin) { d += DIA; if (esHabil(d)) n++; }
    return n;
  }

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
    // Imágenes: se valida tipo y peso antes de guardar (evita archivos gigantes o que no sean imagen)
    var FOTO_MAX = 2800000; // ~2 MB de imagen; la app la comprime a ~0,2-0,4 MB
    function validarFoto(d) {
      d = String(d || '');
      if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(d)) throw err('El archivo adjunto no es una imagen válida.', 'VALIDACION');
      if (d.length > FOTO_MAX) throw err('La imagen es muy pesada. Toma la foto de nuevo o elige otra.', 'VALIDACION');
      return d;
    }
    function fotoDe(f, nombre) {
      if (!f) return '';
      if (f.fileId) return s(f.fileId);          // ya guardada antes de entrar al candado
      return f.datos ? S.saveFoto(nombre, validarFoto(f.datos)) : '';
    }
    // "ROJAS DIAZ JULIAN DAVID" → "ROJAS JULIAN" (primer apellido + primer nombre); SAC/Cartera pueden corregirlo
    function nombreCorto(full) {
      var w = s(full).toUpperCase().split(/\s+/).filter(String);
      return w.length >= 3 ? w[0] + ' ' + w[2] : w.join(' ');
    }
    function getNov(id) {
      var n = S.find('Novedades', 'id', s(id));
      if (!n) throw err('No se encontró la novedad ' + id + '.');
      return n;
    }
    function puedeVerStaff(u, n) { return u.rol === 'ADMIN' || (ROL_TIPOS[u.rol] || []).indexOf(n.tipo) >= 0; }
    function ingreso(perfil, unidad, usuario, disp, resultado) {
      S.append('Ingresos', { fecha: iso(), perfil: perfil, unidad: unidad || '', usuario: usuario || '', dispositivo: s(disp).slice(0, 160), resultado: resultado });
    }
    function editableHasta(n) { return new Date(new Date(n.fechaRegistro).getTime() + EDIT_HORAS * 36e5).toISOString(); }
    function puedeEditar(n) {
      return n.estado === E.REG && !Number(n.reaperturas || 0) && S.now() < new Date(editableHasta(n));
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
      o.prueba = s(n.prueba) === 'SI';
      o.tieneFoto = !!s(n.fotoId);
      o.tieneEvidencia = !!s(n.evidenciaId);
      // En un caso reabierto, los tiempos de la revisión actual cuentan desde la reapertura
      var ini = s(n.fechaReapertura) || n.fechaRegistro;
      o.hToma = n.fechaToma ? horasEntre(ini, n.fechaToma) : null;
      o.hRespuesta = n.fechaRespuesta ? horasEntre(ini, n.fechaRespuesta) : null;
      o.slaLimite = limiteSLA(ini);
      if (n.fechaRespuesta) { o.slaCumple = new Date(n.fechaRespuesta) <= new Date(o.slaLimite); }
      else if (n.estado === E.REG || n.estado === E.REV) {
        var ahora = S.now().getTime();
        o.slaVencido = ahora > new Date(o.slaLimite).getTime();
        o.slaRestan = o.slaVencido ? 0 : habilesHasta(ahora, o.slaLimite); // 0 = vence hoy
      }
      o.reaperturas = Number(n.reaperturas || 0);
      o.reabierta = o.reaperturas > 0;
      o.revision = o.reaperturas + 1;
      try { o.rondas = s(n.rondas) ? JSON.parse(n.rondas) : []; } catch (e) { o.rondas = []; }
      o.rondas.forEach(function (r) { r.slaLimite = limiteSLA(r.inicio); r.slaCumple = r.fechaRespuesta ? new Date(r.fechaRespuesta) <= new Date(r.slaLimite) : null; });
      o.puedeReabrir = n.estado === E.RES && o.reaperturas < MAX_REAP;
      try { o.cuestionario = s(n.cuestionario) ? JSON.parse(n.cuestionario) : null; } catch (e) { o.cuestionario = null; }
      o.enSeguimiento = n.estado === E.SEG;
      o.segVencido = o.enSeguimiento && !!s(n.fechaCompromiso) && hoyBogota() >= s(n.fechaCompromiso);
      return o;
    }
    function hoyBogota() { return new Date(S.now().getTime() - 5 * 36e5).toISOString().slice(0, 10); }
    // Lo que ve el COM: sin el cuestionario interno ni los datos de calidad
    function paraCom(o) {
      ['cuestionario', 'causaRaiz', 'accionTomada', 'confirmada', 'resultadoSeguimiento'].forEach(function (k) { delete o[k]; });
      o.rondas = (o.rondas || []).map(function (r) { var c = {}; for (var k in r) if (k !== 'cuestionario' && k !== 'resultadoSeguimiento') c[k] = r[k]; return c; });
      return o;
    }
    function validarNovedad(d) {
      var cod = s(d.codigoCliente).replace(/\D/g, ''), nom = s(d.nombreCliente).slice(0, 120);
      if (!cod && !nom) throw err('Escribe el código o el nombre del cliente.', 'VALIDACION');
      if (!TIPOS[d.tipo]) throw err('Selecciona el tipo de novedad.', 'VALIDACION');
      if (MOTIVOS[d.tipo].indexOf(d.motivo) < 0) throw err('Selecciona el motivo de la novedad.', 'VALIDACION');
      var desc = s(d.descripcion);
      if (desc.length < 10) throw err('Describe la novedad con un poco más de detalle (mínimo 10 caracteres).', 'VALIDACION');
      if (desc.length > 2000) throw err('La descripción es muy larga (máximo 2000 caracteres).', 'VALIDACION');
      return { codigoCliente: cod, nombreCliente: nom, tipo: d.tipo, motivo: d.motivo, descripcion: desc };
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
      return { unidades: unidades.sort(), coms: coms, tipos: TIPOS, motivos: MOTIVOS, editHoras: EDIT_HORAS, estados: E, rolTipos: ROL_TIPOS };
    };

    // Cada canal (unidad) tiene su clave. El COM escribe la clave de su canal y luego elige su COM.
    function validarCanal(unidad, clave, disp, quien) {
      var c = S.find('Canales', 'unidad', unidad);
      if (!c || !activo(c)) { ingreso('COM', unidad, quien, disp, 'Canal sin clave'); throw err('Este canal no tiene clave configurada. Avisa al administrador.', 'AUTH'); }
      var h = S.hash('canal|' + unidad + '|' + clave);
      if (s(c.claveNueva)) {
        if (clave !== s(c.claveNueva)) { ingreso('COM', unidad, quien, disp, 'Clave incorrecta'); throw err('Clave del canal incorrecta.', 'AUTH'); }
        S.update('Canales', 'unidad', unidad, { claveHash: h, claveNueva: '' });
      } else if (s(c.claveHash) !== h) { ingreso('COM', unidad, quien, disp, 'Clave incorrecta'); throw err('Clave del canal incorrecta.', 'AUTH'); }
    }
    A.verificarCanal = function (req) { validarCanal(s(req.unidad), s(req.clave), req.dispositivo, ''); return true; };
    A.loginCom = function (req) {
      var codigo = s(req.codigo), unidad = s(req.unidad);
      var c = S.find('COMs', 'codigo', codigo);
      if (!c || !activo(c)) throw err('COM no encontrado o inactivo.');
      if (s(c.unidad) !== unidad) throw err('Ese COM no pertenece al canal ' + unidad + '.', 'PERMISO');
      // Sin clave: el COM elige su canal y su COM (cada ingreso queda registrado)
      var u = { rol: 'COM', codigo: codigo, unidad: s(c.unidad), zona: s(c.zona), nombre: s(c.nombre) };
      var t = S.newToken(); S.sessPut(t, u);
      ingreso('COM', unidad, codigo, req.dispositivo, 'OK');
      return { token: t, usuario: u };
    };

    A.loginStaff = function (req) {
      var usuario = s(req.usuario).toLowerCase(), clave = s(req.clave);
      var r = S.find('Usuarios', 'usuario', usuario);
      if (!r || !activo(r)) { ingreso('STAFF', '', usuario, req.dispositivo, 'Usuario inválido'); throw err('Usuario o clave incorrectos.', 'AUTH'); }
      var h = S.hash('staff|' + usuario + '|' + clave);
      if (s(r.claveNueva)) {
        if (clave !== s(r.claveNueva)) { ingreso(s(r.rol), '', usuario, req.dispositivo, 'Clave incorrecta'); throw err('Clave incorrecta.', 'AUTH'); }
        S.update('Usuarios', 'usuario', usuario, { claveHash: h, claveNueva: '' });
      } else if (s(r.claveHash) !== h) { ingreso(s(r.rol), '', usuario, req.dispositivo, 'Clave incorrecta'); throw err('Clave incorrecta.', 'AUTH'); }
      var rol = s(r.rol).toUpperCase();
      if (['SAC', 'CARTERA', 'ADMIN'].indexOf(rol) < 0) throw err('El usuario no tiene un rol válido.');
      var u = { rol: rol, usuario: usuario, nombre: s(r.nombre) || usuario };
      var t = S.newToken(); S.sessPut(t, u);
      ingreso(rol, '', usuario, req.dispositivo, 'OK');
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
      // Aviso de posible duplicado: mismo cliente y mismo tipo con una novedad aún abierta
      var abiertas = !d.codigoCliente ? [] : S.all('Novedades').filter(function (n) { return s(n.codigoCliente) === d.codigoCliente && n.tipo === d.tipo && n.estado !== E.CER; });
      if (abiertas.length && !req.confirmarDuplicado) {
        throw err('Este cliente ya tiene una novedad ' + TIPOS[d.tipo] + ' abierta (' + abiertas.map(function (n) { return n.id; }).join(', ') + '). ¿Quieres registrarla de todas formas?', 'DUPLICADO');
      }
      var nuevoId = siguienteId(), fotoId = '';
      fotoId = fotoDe(req.foto, nuevoId);
      var n = {
        id: nuevoId, fechaRegistro: iso(), unidad: u.unidad, comCodigo: u.codigo, comZona: u.zona, comNombre: u.nombre,
        dt: '', codigoCliente: d.codigoCliente, nombreCliente: d.nombreCliente, tipo: d.tipo, motivo: d.motivo,
        descripcion: d.descripcion, estado: E.REG, responsable: '', fechaToma: '', respuesta: '', fechaRespuesta: '',
        resuelta: '', comentarioCalif: '', fechaCalif: '', editada: '', ediciones: '0', fechaUltEdicion: '', leidoCom: 'SI', prueba: '', fotoId: fotoId
      };
      S.append('Novedades', n);
      log(n.id, nombreActor(u), 'Registrada', TIPOS[n.tipo] + ' · ' + n.motivo + (fotoId ? ' · con foto' : '') + (abiertas.length ? ' · registrada pese a duplicado' : ''));
      return decorar(n);
    };

    A.misNovedades = function (req) {
      var u = sesion(req, ['COM']);
      return S.all('Novedades').filter(function (n) { return s(n.comCodigo) === u.codigo; })
        .map(decorar).map(paraCom).sort(function (a, b) { return a.fechaRegistro < b.fechaRegistro ? 1 : -1; });
    };

    A.editar = function (req) {
      var u = sesion(req, ['COM']);
      var n = getNov(req.id);
      if (s(n.comCodigo) !== u.codigo) throw err('Solo puedes editar tus novedades.', 'PERMISO');
      if (!puedeEditar(n)) throw err('Esta novedad ya no se puede editar: pasaron ' + EDIT_HORAS + ' h o ya está en revisión.', 'BLOQUEADA');
      var d = validarNovedad(req.datos || {});
      var cambios = [], patch = {};
      ['codigoCliente', 'nombreCliente', 'tipo', 'motivo', 'descripcion'].forEach(function (k) {
        if (s(n[k]) !== d[k]) { patch[k] = d[k]; cambios.push(k + ': "' + s(n[k]).slice(0, 60) + '" → "' + d[k].slice(0, 60) + '"'); }
      });
      if (!cambios.length) return decorar(n);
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

    // El COM confirma si su novedad quedó resuelta (Sí / No).
    // Sí → se cierra. No → se cierra, o si el COM adjunta nueva evidencia + comentario, se REABRE y vuelve a la cola.
    A.calificar = function (req) {
      var u = sesion(req, ['COM']);
      var n = getNov(req.id);
      if (s(n.comCodigo) !== u.codigo) throw err('Solo puedes cerrar tus novedades.', 'PERMISO');
      if (n.estado !== E.RES) throw err('Solo se pueden cerrar novedades respondidas.');
      if (req.resuelta !== true && req.resuelta !== false) throw err('Indica si tu novedad quedó resuelta.', 'VALIDACION');
      var com = s(req.comentario).slice(0, 500);
      if (req.resuelta === false && req.reabrir) return reabrir(u, n, com, req.evidencia);
      var patch = { resuelta: req.resuelta ? 'SI' : 'NO', comentarioCalif: com, fechaCalif: iso(), estado: E.CER, leidoCom: 'SI' };
      S.update('Novedades', 'id', n.id, patch);
      log(n.id, nombreActor(u), req.resuelta ? 'Cerrada · Resuelta' : 'Cerrada · No resuelta', com);
      for (var k in patch) n[k] = patch[k];
      return paraCom(decorar(n));
    };

    var MAX_REAP = 5; // tope de reaperturas por novedad
    function reabrir(u, n, com, evid) {
      var reap = Number(n.reaperturas || 0);
      if (reap >= MAX_REAP) throw err('Esta novedad ya se reabrió ' + MAX_REAP + ' veces. Ciérrala y registra una nueva si hace falta.', 'VALIDACION');
      if (com.length < 10) throw err('Cuéntanos qué faltó (mínimo 10 caracteres) para revisar de nuevo tu novedad.', 'VALIDACION');
      var fid = fotoDe(evid, n.id + '-reapertura-' + (reap + 1));
      if (!fid) throw err('Adjunta la nueva evidencia (foto) para reabrir el caso.', 'VALIDACION');
      var rondas = []; try { rondas = s(n.rondas) ? JSON.parse(n.rondas) : []; } catch (e) { rondas = []; }
      var t = iso(), cq = null; try { cq = s(n.cuestionario) ? JSON.parse(n.cuestionario) : null; } catch (e) {}
      // Se guarda la revisión que termina, tal como quedó, para la trazabilidad
      rondas.push({ revision: reap + 1, inicio: s(n.fechaReapertura) || s(n.fechaRegistro), responsable: s(n.responsable), fechaToma: s(n.fechaToma),
        respuesta: s(n.respuesta), fechaRespuesta: s(n.fechaRespuesta), evidenciaId: s(n.evidenciaId), cuestionario: cq,
        resultadoSeguimiento: s(n.resultadoSeguimiento), fechaSeguimiento: s(n.fechaSeguimiento),
        comentarioCom: com, fechaReapertura: t, fotoReaperturaId: fid });
      var patch = { estado: E.REG, reaperturas: String(reap + 1), fechaReapertura: t, rondas: JSON.stringify(rondas), leidoCom: 'SI',
        responsable: '', fechaToma: '', respuesta: '', fechaRespuesta: '', evidenciaId: '', cuestionario: '', causaRaiz: '', accionTomada: '',
        confirmada: '', fechaCompromiso: '', resultadoSeguimiento: '', fechaSeguimiento: '', resuelta: '', comentarioCalif: '', fechaCalif: '' };
      S.update('Novedades', 'id', n.id, patch);
      log(n.id, nombreActor(u), 'Reabierta · revisión ' + (reap + 2), com + ' · con nueva evidencia');
      for (var k in patch) n[k] = patch[k];
      return paraCom(decorar(n));
    }

    A.bandeja = function (req) {
      var u = sesion(req, ['SAC', 'CARTERA', 'ADMIN']);
      return S.all('Novedades').filter(function (n) { return puedeVerStaff(u, n); })
        .map(decorar).sort(function (a, b) { return a.fechaRegistro < b.fechaRegistro ? 1 : -1; });
    };

    // Busca en la asistencia (pestaña DTs) quién fue el Responsable de Reparto de un DT
    A.buscarDT = function (req) {
      sesion(req, ['SAC', 'CARTERA', 'ADMIN']);
      var v = s(req.dt).replace(/\D/g, '');
      if (v.length < 6) throw err('Escribe el número de DT completo.', 'VALIDACION');
      var regs = S.findAll ? S.findAll('DTs', 'dt', v) : S.all('DTs').filter(function (r) { return s(r.dt) === v; });
      return regs.map(function (r) { return { dt: s(r.dt), fecha: s(r.fecha), placa: s(r.placa), rr: s(r.rr).toUpperCase(), rrSugerido: nombreCorto(r.rr) }; })
        .sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    };

    A.tomar = function (req) {
      var u = sesion(req, ['SAC', 'CARTERA']);
      var n = getNov(req.id);
      if (!puedeVerStaff(u, n)) throw err('Esta novedad no corresponde a tu área.', 'PERMISO');
      if (n.estado !== E.REG) return decorar(n);
      var patch = { estado: E.REV, responsable: u.nombre, fechaToma: iso() };
      S.update('Novedades', 'id', n.id, patch);
      log(n.id, nombreActor(u), 'En revisión', '');
      for (var k in patch) n[k] = patch[k];
      return decorar(n);
    };

    // Respuesta con cuestionario: paso 1 (motivo) + paso 2 (común) + respuesta para el COM
    A.responder = function (req) {
      var u = sesion(req, ['SAC', 'CARTERA']);
      var n = getNov(req.id);
      if (!puedeVerStaff(u, n)) throw err('Esta novedad no corresponde a tu área.', 'PERMISO');
      if (n.estado !== E.REG && n.estado !== E.REV) throw err('Esta novedad ya fue respondida.');
      var c = req.cuestionario || {};
      var m = validarBloque(preguntasDe(n.tipo, n.motivo), c.motivo, 'Paso 1');
      var cm = validarBloque(COMUN, c.comun, 'Paso 2');
      if (cm.dt && !/^\d{6,15}$/.test(cm.dt)) throw err('Paso 2: el DT debe tener solo números.', 'VALIDACION');
      var r = s(req.respuesta);
      if (r.length < 5) throw err('Paso 3: escribe la respuesta para el COM.', 'VALIDACION');
      var seg = cm.seg === 'SI', t = iso();
      if (seg && cm.segFecha < hoyBogota()) throw err('Paso 2: la fecha de compromiso no puede ser anterior a hoy.', 'VALIDACION');
      var cuest = { motivo: m, comun: cm, por: u.nombre, fecha: t };
      var patch = { estado: seg ? E.SEG : E.RES, respuesta: r.slice(0, 3000), responsable: u.nombre, fechaRespuesta: t, leidoCom: '',
        cuestionario: JSON.stringify(cuest), causaRaiz: cm.causa, accionTomada: cm.accion, confirmada: cm.conf, fechaCompromiso: seg ? cm.segFecha : '' };
      if (!s(n.fechaToma)) patch.fechaToma = t;
      if (cm.dt) patch.dt = cm.dt;
      var ev = fotoDe(req.evidencia, n.id + '-evidencia'); if (ev) patch.evidenciaId = ev;
      S.update('Novedades', 'id', n.id, patch);
      log(n.id, nombreActor(u), seg ? 'Respondida · en seguimiento' : 'Respondida', 'Causa: ' + cm.causa + ' · Acción: ' + cm.accion + (seg ? ' · compromiso ' + cm.segFecha : '') + (patch.evidenciaId ? ' · con evidencia' : ''));
      for (var k in patch) n[k] = patch[k];
      return decorar(n);
    };

    // Cierre del seguimiento: resultado + respuesta final; pasa a Respondida para que el COM confirme
    A.cerrarSeguimiento = function (req) {
      var u = sesion(req, ['SAC', 'CARTERA']);
      var n = getNov(req.id);
      if (!puedeVerStaff(u, n)) throw err('Esta novedad no corresponde a tu área.', 'PERMISO');
      if (n.estado !== E.SEG) throw err('Esta novedad no está en seguimiento.');
      var res = s(req.resultado), r = s(req.respuesta);
      if (res.length < 5) throw err('Escribe el resultado del seguimiento.', 'VALIDACION');
      if (r.length < 5) throw err('Escribe la respuesta final para el COM.', 'VALIDACION');
      var patch = { estado: E.RES, resultadoSeguimiento: res.slice(0, 1000), respuesta: r.slice(0, 3000), fechaSeguimiento: iso(), leidoCom: '' };
      var ev = fotoDe(req.evidencia, n.id + '-evidencia-seg'); if (ev) patch.evidenciaId = ev;
      var evViejo = ev ? s(n.evidenciaId) : '';
      S.update('Novedades', 'id', n.id, patch);
      if (evViejo && S.borrarFoto) S.borrarFoto(evViejo); // la evidencia reemplazada no se queda ocupando espacio
      log(n.id, nombreActor(u), 'Seguimiento cerrado', res.slice(0, 120) + (patch.evidenciaId ? ' · con evidencia' : ''));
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

    /* ---------- Fotos: solo el COM dueño, el área que la atiende y el Admin ---------- */
    A.foto = function (req) {
      var u = sesion(req);
      var n = getNov(req.id);
      if (u.rol === 'COM' ? s(n.comCodigo) !== u.codigo : !puedeVerStaff(u, n)) throw err('No permitido.', 'PERMISO');
      if (req.cual === 'ronda') {
        var rs = []; try { rs = JSON.parse(s(n.rondas) || '[]'); } catch (e) {}
        var r = rs[Number(req.i)], fid = r && (req.k === 'reapertura' ? r.fotoReaperturaId : r.evidenciaId);
        if (!fid) throw err('No hay imagen para mostrar.');
        return S.getFoto(fid);
      }
      if (req.cual === 'evidencia') {
        if (!s(n.evidenciaId)) throw err('Esta respuesta no tiene evidencia.');
        return S.getFoto(s(n.evidenciaId));
      }
      if (!s(n.fotoId)) throw err('Esta novedad no tiene foto.');
      return S.getFoto(s(n.fotoId));
    };

    /* ---------- Control de ingresos y claves de canal (Admin) ---------- */
    A.ingresos = function (req) {
      sesion(req, ['ADMIN']);
      return S.all('Ingresos').sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }).slice(0, 300);
    };
    A.cambiarClave = function (req) {
      var u = sesion(req, ['ADMIN']);
      throw err('Las claves solo las cambia el responsable de la app.', 'PERMISO');
      var usuario = s(req.usuario).toLowerCase(), clave = s(req.clave);
      if (usuario !== 'admin' || !S.find('Usuarios', 'usuario', usuario)) throw err('Administración solo puede cambiar su propia clave.', 'PERMISO');
      if (clave.length < 6) throw err('La clave debe tener al menos 6 caracteres.', 'VALIDACION');
      S.update('Usuarios', 'usuario', usuario, { claveHash: S.hash('staff|' + usuario + '|' + clave), claveNueva: '' });
      log('', nombreActor(u), 'Clave de usuario cambiada', usuario);
      return true;
    };
    A.canales = function (req) {
      sesion(req, ['ADMIN']);
      var conf = {}; S.all('Canales').forEach(function (c) { conf[s(c.unidad)] = !!(s(c.claveHash) || s(c.claveNueva)) && activo(c); });
      return A.catalogo().unidades.map(function (u) { return { unidad: u, configurado: !!conf[u] }; });
    };
    A.claveCanal = function (req) {
      var u = sesion(req, ['ADMIN']);
      throw err('Administración es solo de consulta.', 'PERMISO');
      var unidad = s(req.unidad), clave = s(req.clave);
      if (A.catalogo().unidades.indexOf(unidad) < 0) throw err('Canal no válido.');
      if (clave.length < 4) throw err('La clave debe tener al menos 4 caracteres.', 'VALIDACION');
      var h = S.hash('canal|' + unidad + '|' + clave);
      if (S.find('Canales', 'unidad', unidad)) S.update('Canales', 'unidad', unidad, { claveHash: h, claveNueva: '', activo: 'SI' });
      else S.append('Canales', { unidad: unidad, claveHash: h, claveNueva: '', activo: 'SI' });
      log('', nombreActor(u), 'Clave de canal actualizada', unidad);
      return true;
    };

    /* ---------- Administración: eliminar y datos de prueba ---------- */
    A.eliminar = function (req) {
      var u = sesion(req, ['ADMIN']);
      throw err('Administración es solo de consulta.', 'PERMISO');
      var n = getNov(req.id);
      S.removeWhere('Novedades', function (x) { return s(x.id) === n.id; });
      log(n.id, nombreActor(u), 'Eliminada', (n.nombreCliente || n.codigoCliente) + ' · ' + (TIPOS[n.tipo] || n.tipo) + ' · ' + n.motivo + ' · COM ' + n.comCodigo);
      return true;
    };

    A.borrarPrueba = function (req) {
      var u = sesion(req, ['ADMIN']);
      throw err('Administración es solo de consulta.', 'PERMISO');
      var ids = {};
      S.all('Novedades').forEach(function (n) { if (s(n.prueba) === 'SI') ids[s(n.id)] = 1; });
      var cant = S.removeWhere('Novedades', function (n) { return s(n.prueba) === 'SI'; });
      S.removeWhere('Historial', function (h) { return ids[s(h.id)]; });
      log('', nombreActor(u), 'Datos de prueba borrados', cant + ' novedades');
      return cant;
    };

    A.cargarPrueba = function (req) {
      var u = sesion(req, ['ADMIN']);
      throw err('Administración es solo de consulta.', 'PERMISO');
      if (S.all('Novedades').some(function (n) { return s(n.prueba) === 'SI'; })) throw err('Ya hay datos de prueba cargados. Bórralos primero.');
      var coms = S.all('COMs').filter(activo), porUnidad = {};
      coms.forEach(function (c) { (porUnidad[s(c.unidad)] = porUnidad[s(c.unidad)] || []).push(c); });
      var elegidos = [];
      Object.keys(porUnidad).sort().forEach(function (k) { elegidos = elegidos.concat(porUnidad[k].slice(0, 2)); });
      if (!elegidos.length) throw err('No hay COM activos para generar datos de prueba.');
      var clientes = {};
      S.all('Clientes').forEach(function (c) { var k = s(c.comCodigo); if (!clientes[k]) clientes[k] = []; if (clientes[k].length < 3) clientes[k].push(c); });
      var ahora = S.now().getTime();
      function f(h) { return h == null ? '' : new Date(ahora - h * 36e5).toISOString(); }
      var RESP = { ENTREGA: 'Servicio al Cliente', CARTERA: 'Cartera', DOCUMENTOS: 'Servicio al Cliente' };
      // [tipo, motivo, estado, hRegistro, hToma, hRespuesta, hCierre, resuelta, editada, descripción, respuesta, comentario]
      var P = [
        ['DOCUMENTOS', 'Factura no entregada', E.REG, 2, null, null, null, '', 0, 'El cliente no recibió la factura física del pedido y la necesita para su contabilidad.'],
        ['CARTERA', 'Cobro de envase', E.REG, 30, null, null, null, '', 0, 'Al cliente le cobran 3 canastas de envase que ya devolvió en la entrega anterior.'],
        ['ENTREGA', 'Pedido no entregado', E.REG, 50, null, null, null, '', 0, 'El pedido no llegó. El cliente dice que el camión no pasó y el sistema lo muestra como entregado.'],
        ['DOCUMENTOS', 'Factura con error', E.REV, 5, 3, null, null, '', 0, 'La factura salió con el NIT equivocado y el cliente no la puede radicar.'],
        ['CARTERA', 'Factura ya pagada', E.REV, 26, 20, null, null, '', 1, 'El cliente pagó la factura por transferencia el lunes y le sigue apareciendo pendiente. Tiene el soporte.'],
        ['ENTREGA', 'Entrega incompleta', E.RES, 28, 26, 22, null, '', 0, 'Faltó la referencia Pony Malta 1.5 L completa. El conductor dice que no venía en el cargue.', 'Se confirmó el faltante en el cargue. La reposición sale en la ruta de mañana en la mañana.'],
        ['CARTERA', 'Pago de crédito', E.RES, 10, 9, 6, null, '', 0, 'El cliente abonó a su crédito y el pago no se ve reflejado en el estado de cuenta.', 'Se aplicó el abono al crédito. El saldo ya está actualizado.'],
        ['ENTREGA', 'Producto averiado', E.RES, 40, 38, 30, null, '', 0, 'Una paca de Costeña lata llegó con varias latas golpeadas y derramadas.', 'Se generó la devolución de 12 latas y se reponen en la siguiente visita.'],
        ['ENTREGA', 'Faltante de producto', E.CER, 96, 95, 92, 72, 'SI', 0, 'Faltó una canasta de Póker. El cliente la tenía en el pedido y no llegó.', 'Se repuso la canasta en la ruta del día siguiente.', '¡Gracias, ya me llegó!'],
        ['CARTERA', 'Pérdida de descuento', E.CER, 80, 75, 50, 30, 'SI', 0, 'El cliente pagó a tiempo pero no le reconocieron el descuento por pronto pago.', 'Se reconoció el descuento con nota crédito.', ''],
        ['CARTERA', 'Saldo no reconocido', E.CER, 120, 100, 70, 48, 'NO', 0, 'Al cliente le aparece un saldo que no reconoce de hace dos meses.', 'El saldo corresponde a la factura de septiembre que no tiene pago registrado.', 'El cliente tiene el recibo de pago, todavía no está resuelto.'],
        ['DOCUMENTOS', 'Remisión o soporte faltante', E.CER, 70, 68, 60, 50, 'SI', 1, 'Falta la remisión firmada del pedido de la semana pasada.', 'Se envió copia de la remisión firmada al cliente.', ''],
        ['ENTREGA', 'Entrega incompleta', E.CER, 60, 58, 40, 20, 'NO', 0, 'Faltaron 4 pacas de agua Zalva del pedido.', 'Se programó la reposición.', 'La reposición no llegó en la fecha programada.'],
        ['CARTERA', 'Cobro de envase', E.CER, 140, 130, 110, 100, 'SI', 0, 'Le cobraron envase de 2 canastas que estaban en préstamo autorizado.', 'Se anuló el cobro del envase.', 'Perfecto.'],
        ['CARTERA', 'Bono perdido', E.REG, 1, null, null, null, '', 0, 'El cliente reclama el bono de cumplimiento del mes pasado que no le aparece.'],
        ['ENTREGA', 'Pedido no entregado', E.SEG, 60, 55, 50, null, '', 0, 'El pedido no se entregó porque el camión no alcanzó a llegar en el horario.', 'Se reprogramó la entrega. Te avisaremos cuando se confirme.', '', -1],
        ['CARTERA', 'Saldo no reconocido', E.SEG, 20, 18, 15, null, '', 0, 'El cliente no reconoce un saldo de una nota débito.', 'Estamos validando la nota débito con facturación.', '', 3]
      ];
      // Respuestas de ejemplo para el cuestionario de las novedades ya respondidas
      function auto(preg, i) {
        var o = {};
        preg.forEach(function (p) {
          if (p.si) return;
          o[p.id] = p.tipo === 'sn' ? (i % 3 ? 'SI' : 'NO') : p.tipo === 'lista' ? p.ops[i % p.ops.length] : p.tipo === 'num' ? String(2 + i % 5) : p.tipo === 'fecha' ? f(-24).slice(0, 10) : 'Dato de prueba';
        });
        return o;
      }
      var max = 0;
      S.all('Novedades').forEach(function (r) { var m = /^NOV-(\d+)$/.exec(s(r.id)); if (m) max = Math.max(max, Number(m[1])); });
      var creadas = 0;
      P.forEach(function (x, i) {
        var c = elegidos[i % elegidos.length], cl = (clientes[s(c.codigo)] || [])[i % 3] || null;
        var id = 'NOV-' + ('00000' + (++max)).slice(-6);
        var n = {
          id: id, fechaRegistro: f(x[3]), unidad: s(c.unidad), comCodigo: s(c.codigo), comZona: s(c.zona), comNombre: s(c.nombre),
          dt: '', codigoCliente: cl ? s(cl.codigo) : '', nombreCliente: cl ? s(cl.nombre) : 'Cliente de prueba',
          tipo: x[0], motivo: x[1], descripcion: x[9], estado: x[2], responsable: x[4] != null ? RESP[x[0]] : '',
          fechaToma: f(x[4]), respuesta: x[10] || '', fechaRespuesta: f(x[5]), resuelta: x[7], comentarioCalif: x[11] || '', fechaCalif: f(x[6]),
          editada: x[8] ? 'SI' : '', ediciones: String(x[8]), fechaUltEdicion: x[8] ? f(x[3] - 1) : '', leidoCom: x[2] === E.RES && i % 2 === 0 ? '' : 'SI', prueba: 'SI', fotoId: '',
          cuestionario: '', causaRaiz: '', accionTomada: '', confirmada: '', fechaCompromiso: '', resultadoSeguimiento: '', fechaSeguimiento: ''
        };
        if (x[5] != null) {
          var seg = x[2] === E.SEG, cm = { conf: ['Sí', 'Sí', 'Parcial', 'No'][i % 4], causa: CAUSAS[i % CAUSAS.length], accion: ACCIONES[i % ACCIONES.length], seg: seg ? 'SI' : 'NO' };
          if (seg) cm.segFecha = f(-24 * x[12]).slice(0, 10);
          n.cuestionario = JSON.stringify({ motivo: auto(preguntasDe(x[0], x[1]), i), comun: cm, por: RESP[x[0]], fecha: n.fechaRespuesta });
          n.causaRaiz = cm.causa; n.accionTomada = cm.accion; n.confirmada = cm.conf; n.fechaCompromiso = seg ? cm.segFecha : '';
        }
        S.append('Novedades', n);
        var com = s(c.codigo), st = RESP[x[0]] + ' (' + (x[0] === 'CARTERA' ? 'CARTERA' : 'SAC') + ')';
        S.append('Historial', { fecha: n.fechaRegistro, id: id, actor: com, accion: 'Registrada', detalle: TIPOS[x[0]] + ' · ' + x[1] + ' · PRUEBA' });
        if (x[8]) S.append('Historial', { fecha: n.fechaUltEdicion, id: id, actor: com, accion: 'Editada por el COM', detalle: 'descripcion actualizada' });
        if (x[4] != null) S.append('Historial', { fecha: n.fechaToma, id: id, actor: st, accion: 'En revisión', detalle: '' });
        if (x[5] != null) S.append('Historial', { fecha: n.fechaRespuesta, id: id, actor: st, accion: x[2] === E.SEG ? 'Respondida · en seguimiento' : 'Respondida', detalle: 'Causa: ' + n.causaRaiz + ' · Acción: ' + n.accionTomada });
        if (x[6] != null) S.append('Historial', { fecha: n.fechaCalif, id: id, actor: com, accion: x[7] === 'SI' ? 'Cerrada · Resuelta' : 'Cerrada · No resuelta', detalle: x[11] || '' });
        creadas++;
      });
      log('', nombreActor(u), 'Datos de prueba cargados', creadas + ' novedades');
      return creadas;
    };

    var ESCRITURA = { loginCom: 1, loginStaff: 1, crear: 1, editar: 1, marcarLeida: 1, calificar: 1, tomar: 1, responder: 1, eliminar: 1, borrarPrueba: 1, cargarPrueba: 1, verificarCanal: 1, claveCanal: 1, cerrarSeguimiento: 1, cambiarClave: 1 };

    // Las imágenes se suben a Drive ANTES de tomar el candado de escritura, para no frenar a los demás usuarios
    var CON_FOTO = { crear: ['foto', ['COM']], calificar: ['evidencia', ['COM']], responder: ['evidencia', ['SAC', 'CARTERA']], cerrarSeguimiento: ['evidencia', ['SAC', 'CARTERA']] };

    return {
      handle: function (req) {
        var pre = '';
        try {
          req = req || {};
          var fn = A[req.action];
          if (!fn) throw err('Acción no válida.');
          var cf = CON_FOTO[req.action], adj = cf && req[cf[0]];
          if (adj && adj.datos) {
            sesion(req, cf[1]);
            pre = S.saveFoto(req.action + '-' + iso().replace(/[:.]/g, ''), validarFoto(adj.datos));
            req[cf[0]] = { fileId: pre };
          }
          var data = ESCRITURA[req.action] ? S.withLock(function () { return fn(req); }) : fn(req);
          return { ok: true, data: data };
        } catch (e) {
          if (pre && S.borrarFoto) { try { S.borrarFoto(pre); } catch (x) {} } // si la operación falla, no deja la imagen huérfana
          return { ok: false, error: e.message || String(e), code: e.code || 'ERROR' };
        }
      }
    };
  }

  return { create: create, COLS: COLS, ESTADOS: E, TIPOS: TIPOS, MOTIVOS: MOTIVOS, CUESTIONARIO: CUESTIONARIO, SLA_DIAS: SLA_DIAS, limiteSLA: limiteSLA, festivosCO: festivosCO, COMUN: COMUN, preguntasDe: preguntasDe, CAUSAS: CAUSAS, ACCIONES: ACCIONES };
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
