/* Efectos compartidos de las propuestas de portada */
var FX = (function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Inclinación 3D del escudo con el mouse o el giroscopio del celular
  function tilt(el, max) {
    if (!el || reduce) return;
    max = max || 14;
    var raf = null, tx = 0, ty = 0;
    function aplicar() { raf = null; el.style.transform = 'perspective(900px) rotateX(' + ty + 'deg) rotateY(' + tx + 'deg)'; el.style.setProperty('--gx', (50 + tx * 3) + '%'); el.style.setProperty('--gy', (50 - ty * 3) + '%'); }
    function mover(x, y) { tx = x * max; ty = -y * max; if (!raf) raf = requestAnimationFrame(aplicar); }
    window.addEventListener('pointermove', function (e) { mover(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); });
    window.addEventListener('deviceorientation', function (e) { if (e.gamma == null) return; mover(Math.max(-1, Math.min(1, e.gamma / 30)), Math.max(-1, Math.min(1, (e.beta - 45) / 30))); });
    el.addEventListener('pointerleave', function () { mover(0, 0); });
  }

  // Parallax por capas: data-depth="0.02"
  function parallax(sel) {
    if (reduce) return;
    var capas = [].slice.call(document.querySelectorAll(sel));
    window.addEventListener('pointermove', function (e) {
      var x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
      capas.forEach(function (c) { var d = +c.dataset.depth || .02; c.style.transform = 'translate3d(' + (-x * d * 400) + 'px,' + (-y * d * 160) + 'px,0)'; });
    });
  }

  // Luciérnagas doradas
  function luciernagas(canvas, n, color) {
    if (!canvas || reduce) return;
    var ctx = canvas.getContext('2d'), w, h, ps = [];
    function size() { w = canvas.width = canvas.offsetWidth * devicePixelRatio; h = canvas.height = canvas.offsetHeight * devicePixelRatio; }
    size(); addEventListener('resize', size);
    for (var i = 0; i < (n || 40); i++) ps.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.8 + .6, v: Math.random() * .0006 + .0002, f: Math.random() * 6.28 });
    (function loop(t) {
      ctx.clearRect(0, 0, w, h);
      ps.forEach(function (p) {
        p.y -= p.v; p.x += Math.sin(t / 2000 + p.f) * .0004; if (p.y < -.02) { p.y = 1.02; p.x = Math.random(); }
        var a = .35 + .65 * Math.abs(Math.sin(t / 900 + p.f)), r = p.r * devicePixelRatio;
        var g = ctx.createRadialGradient(p.x * w, p.y * h, 0, p.x * w, p.y * h, r * 6);
        g.addColorStop(0, 'rgba(' + (color || '255,206,64') + ',' + a + ')'); g.addColorStop(1, 'rgba(' + (color || '255,206,64') + ',0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x * w, p.y * h, r * 6, 0, 6.28); ctx.fill();
      });
      requestAnimationFrame(loop);
    })(0);
  }

  // Pantalla de carga: progreso simulado que termina cuando la página está lista
  function cargador(el, alTerminar, barra) {
    var p = 0, listo = false, ini = Date.now();
    addEventListener('load', function () { listo = true; });
    (function paso() {
      p += listo ? (100 - p) * .18 + .8 : (88 - p) * .03;
      if (barra) barra(Math.min(100, p));
      if (p >= 99.5 && Date.now() - ini > 1400) { el.classList.add('fuera'); document.body.classList.add('listo'); setTimeout(function () { el.remove(); if (alTerminar) alTerminar(); }, 750); return; }
      requestAnimationFrame(paso);
    })();
  }

  // Transición de salida tipo "cortina" antes de navegar
  function transicion(btns, clase) {
    [].slice.call(document.querySelectorAll(btns)).forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        var c = document.createElement('div'); c.className = clase || 'cortina';
        var r = b.getBoundingClientRect(); c.style.setProperty('--cx', (r.left + r.width / 2) + 'px'); c.style.setProperty('--cy', (r.top + r.height / 2) + 'px');
        document.body.appendChild(c);
        setTimeout(function () { location.href = b.getAttribute('href'); }, 750);
      });
    });
  }

  // Botones "magnéticos"
  function magnetico(sel) {
    if (reduce || !matchMedia('(hover:hover)').matches) return;
    [].slice.call(document.querySelectorAll(sel)).forEach(function (b) {
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); b.style.transform = 'translate(' + ((e.clientX - r.left) / r.width - .5) * 10 + 'px,' + ((e.clientY - r.top) / r.height - .5) * 8 + 'px)'; });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
  }

  return { tilt: tilt, parallax: parallax, luciernagas: luciernagas, cargador: cargador, transicion: transicion, magnetico: magnetico, reduce: reduce };
})();
