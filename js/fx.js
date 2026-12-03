/* Efectos visuales de la app (portada, cargas y transiciones) */
var FX = (function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Registra un listener en window que se elimina solo cuando el elemento sale de la página
  function escuchar(el, evento, fn) {
    function h(e) { if (!el.isConnected) { window.removeEventListener(evento, h); return; } fn(e); }
    window.addEventListener(evento, h);
  }

  // Inclinación 3D con el mouse o el giroscopio del celular
  function tilt(el, max) {
    if (!el || reduce) return;
    max = max || 14;
    var raf = null, tx = 0, ty = 0;
    function aplicar() { raf = null; el.style.transform = 'perspective(900px) rotateX(' + ty + 'deg) rotateY(' + tx + 'deg)'; }
    function mover(x, y) { tx = x * max; ty = -y * max; if (!raf) raf = requestAnimationFrame(aplicar); }
    escuchar(el, 'pointermove', function (e) { mover(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); });
    escuchar(el, 'deviceorientation', function (e) { if (e.gamma == null) return; mover(Math.max(-1, Math.min(1, e.gamma / 30)), Math.max(-1, Math.min(1, (e.beta - 45) / 30))); });
  }

  // Parallax por capas: data-depth
  function parallax(capas) {
    if (reduce || !capas.length) return;
    escuchar(capas[0], 'pointermove', function (e) {
      var x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
      capas.forEach(function (c) { var d = +c.dataset.depth || .02; c.style.transform = 'translate3d(' + (-x * d * 400) + 'px,' + (-y * d * 160) + 'px,0)'; });
    });
  }

  // Luciérnagas / partículas de luz
  function luciernagas(canvas, n, color) {
    if (!canvas || reduce) return;
    var ctx = canvas.getContext('2d'), w, h, ps = [];
    function size() { w = canvas.width = canvas.offsetWidth * devicePixelRatio; h = canvas.height = canvas.offsetHeight * devicePixelRatio; }
    size(); escuchar(canvas, 'resize', size);
    for (var i = 0; i < (n || 30); i++) ps.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.8 + .6, v: Math.random() * .0006 + .0002, f: Math.random() * 6.28 });
    (function loop(t) {
      if (!canvas.isConnected) return;
      ctx.clearRect(0, 0, w, h);
      ps.forEach(function (p) {
        p.y -= p.v; p.x += Math.sin(t / 2000 + p.f) * .0004; if (p.y < -.02) { p.y = 1.02; p.x = Math.random(); }
        var a = .35 + .65 * Math.abs(Math.sin(t / 900 + p.f)), r = p.r * devicePixelRatio;
        var g = ctx.createRadialGradient(p.x * w, p.y * h, 0, p.x * w, p.y * h, r * 6);
        g.addColorStop(0, 'rgba(' + color + ',' + a + ')'); g.addColorStop(1, 'rgba(' + color + ',0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x * w, p.y * h, r * 6, 0, 6.28); ctx.fill();
      });
      requestAnimationFrame(loop);
    })(0);
  }

  // Botones "magnéticos" (solo en computador)
  function magnetico(els) {
    if (reduce || !matchMedia('(hover:hover)').matches) return;
    els.forEach(function (b) {
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); b.style.transform = 'translate(' + ((e.clientX - r.left) / r.width - .5) * 10 + 'px,' + ((e.clientY - r.top) / r.height - .5) * 8 + 'px)'; });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
  }

  // Transición entre pantallas: un círculo blanco con centro dorado se expande desde el punto tocado
  function transicion(e, alCubrir) {
    if (reduce) { alCubrir(); return; }
    var x = e && e.clientX != null ? e.clientX : innerWidth / 2, y = e && e.clientY != null ? e.clientY : innerHeight / 2;
    var c = document.createElement('div'); c.className = 'trans';
    c.style.setProperty('--cx', x + 'px'); c.style.setProperty('--cy', y + 'px');
    document.body.appendChild(c);
    setTimeout(function () {
      alCubrir();
      c.classList.add('sale');
      setTimeout(function () { c.remove(); }, 420);
    }, 480);
  }

  // Saludo según la hora de Colombia
  function horaColombia() {
    return Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Bogota', hour: 'numeric', hourCycle: 'h23' }).format(new Date())) % 24;
  }
  function saludo() {
    var h = horaColombia();
    return h >= 5 && h < 12 ? 'Buenos días' : h >= 12 && h < 19 ? 'Buenas tardes' : 'Buenas noches';
  }

  return { tilt: tilt, parallax: parallax, luciernagas: luciernagas, magnetico: magnetico, transicion: transicion, saludo: saludo, horaColombia: horaColombia, reduce: reduce };
})();
