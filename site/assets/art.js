// Ilustraciones dibujadas con líneas: una por materia, elegida por su nombre, y el fondo de la página.
window.ETN_ART = (() => {
const TAU = Math.PI * 2, { sin, cos, exp, abs, PI, min, max, floor } = Math;
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function random(seed) { let s = 7; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function line(g, pts, color, width, alpha = 1) {
  g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width; g.beginPath();
  pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
}
function dot(g, x, y, r, color, alpha = 1) {
  g.fillStyle = color; g.globalAlpha = alpha * .18; g.beginPath(); g.arc(x, y, r * 2.8, 0, TAU); g.fill();
  g.globalAlpha = alpha; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
// Proyección en perspectiva: x hacia la derecha, y hacia arriba, z hacia el fondo.
function project(x, y, z, turn, tilt = .55) {
  const X = x * cos(turn) - z * sin(turn), Z = x * sin(turn) + z * cos(turn);
  const Y = y * cos(tilt) - Z * sin(tilt), D = Z * cos(tilt) + y * sin(tilt), k = 3.2 / (3.2 + D);
  return [X * k, -Y * k, k];
}
// Todas dibujan en un espacio de -1 a 1; `u` es el tamaño de un píxel ahí.
function stack(wave, count = 13) {
  return (g, t, c, u) => { for (let i = count - 1; i >= 0; i--) {
    const z = i / (count - 1), k = 1 / (1 + z * .8);
    line(g, range(111, j => { const x = j / 110; return [(x * 2.5 - 1.25) * k + z * .28, .58 - z * .95 - wave(x, z, t) * .42 * k]; }), i % 5 ? c.blue : c.hot, u * (3.2 - z * 2), 1 - z * .72);
  } };
}
function surface(height) {
  return (g, t, c, u, r) => { const a = .45 + r() * .5 + .25 * sin(t * .25), n = 22, P = (i, j) => { const x = i / n * 2 - 1, z = j / n * 2 - 1; return project(x, height(x, z, t), z, a); };
    for (let i = 0; i <= n; i++) { const A = range(n + 1, j => P(i, j)), B = range(n + 1, j => P(j, i));
      line(g, A, c.blue, u * 1.7, .75); line(g, B, i === n / 2 ? c.hot : c.blue, u * (i === n / 2 ? 3 : 1.7), i === n / 2 ? 1 : .5); } };
}
const motifs = {
  campo(g, t, c, u) {
    for (const side of [-1, 1]) for (let k = 1; k < 9; k++) {
      const R = .22 * k ** 1.25, P = a => [side * R * sin(a) ** 3, -R * cos(a) * sin(a) ** 2 * 1.25];
      line(g, range(61, i => P(i / 60 * PI)), c.blue, u * 2, 1 - k * .09);
      const p = P(((t * .22 + k * .37) % 1) * PI); dot(g, p[0], p[1], u * 4, c.hot, 1);
    }
    for (let i = -4; i <= 4; i++) { g.globalAlpha = 1; g.strokeStyle = c.hot; g.lineWidth = u * 3; g.beginPath(); g.ellipse(0, i * .055, .13, .035, 0, 0, TAU); g.stroke(); }
  },
  escalon: stack((x, z, t) => { const s = max(0, x * 14 - .8), d = .08 + z * .5; return 1 - exp(-d * s) * cos(s + .25 * sin(t * .6)); }),
  digital: stack((x, z, t) => floor((x * 6 + z * 3 + t * .35) * (z > .5 ? 2 : 1)) % 2 ? 1 : 0),
  armonicos: stack((x, z, t) => { let y = 0; for (let k = 1; k <= 1 + (1 - z) * 12; k += 2) y += sin(TAU * k * (x * 2 - t * .07)) / k; return .5 + y * .55; }),
  potencia: stack((x, z, t) => abs(sin(PI * (x * 3 - t * .15) + z * PI)) * 1.1, 11),
  superficie: surface((x, z, t) => .32 * sin(3.2 * x + t * .5) * cos(3 * z)),
  silla: surface((x, z, t) => .42 * (x * x - z * z) + .06 * sin(6 * x + t)),
  pico: surface((x, z, t) => { const r = Math.hypot(x, z) * 9 + .001; return .85 * sin(r - t * .8) / (r + .6); }),
  ondas(g, t, c, u) {
    for (let i = 0; i < 13; i++) { const r = ((i + t * .35) % 13) / 13 * 1.55, a = 1 - r / 1.6;
      for (const x of [-.5, .5]) { g.globalAlpha = a; g.strokeStyle = x < 0 ? c.blue : c.hot; g.lineWidth = u * 2; g.beginPath(); g.arc(x, .1, r, 0, TAU); g.stroke(); } }
    for (const x of [-.5, .5]) { line(g, [[x - .16, .95], [x, .1], [x + .16, .95]], c.ink, u * 3); for (let k = 1; k < 5; k++) line(g, [[x - .16 * k / 4.6, .1 + .85 * k / 4.6], [x + .16 * (k - .8) / 4.6, .1 + .85 * (k - .8) / 4.6]], c.ink, u * 1.6, .7); dot(g, x, .1, u * 6, c.hot); }
  },
  cristal(g, t, c, u) {
    const a = t * .12 + .5, s = [-.75, -.25, .25, .75], P = (x, y, z) => project(x, y, z, a, .42);
    for (const x of s) for (const y of s) { line(g, [P(x, y, -.75), P(x, y, .75)], c.blue, u * 1.4, .5); line(g, [P(x, -.75, y), P(x, .75, y)], c.blue, u * 1.4, .5); line(g, [P(-.75, x, y), P(.75, x, y)], c.blue, u * 1.4, .5); }
    for (const x of s) for (const y of s) for (const z of s) { const p = P(x, y, z); dot(g, p[0], p[1], u * 5 * p[2], c.blue, min(1, p[2] * .8)); }
    for (let i = 0; i < 9; i++) { const v = ((t * .2 + i * .29) % 1) * 1.8 - .9, p = P(v, s[i % 4], s[floor(i / 2) % 4] + .12); dot(g, p[0], p[1], u * 5, c.hot); }
  },
  chip(g, t, c, u) {
    g.lineJoin = 'round';
    for (let q = 0; q < 4; q++) for (let i = 0; i < 7; i++) {
      const o = (i - 3) * .1, bend = .62 + abs(i - 3) * .07, out = o * 2.6, turn = ([x, y]) => q === 0 ? [x, y] : q === 1 ? [-y, x] : q === 2 ? [-x, -y] : [y, -x];
      const path = [[.4, o], [bend, o], [bend + abs(out - o), out], [1.5, out]].map(turn);
      line(g, path, c.blue, u * 2, .8);
      const len = path.slice(1).map((p, k) => Math.hypot(p[0] - path[k][0], p[1] - path[k][1])), total = len.reduce((a, b) => a + b);
      let d = ((t * .16 + i * .31 + q * .17) % 1) * total, k = 0; while (d > len[k] && k < 2) d -= len[k++];
      const f = len[k] ? d / len[k] : 0; dot(g, path[k][0] + (path[k + 1][0] - path[k][0]) * f, path[k][1] + (path[k + 1][1] - path[k][1]) * f, u * 3.6, c.hot);
    }
    g.globalAlpha = 1; g.fillStyle = c.bg; g.strokeStyle = c.ink; g.lineWidth = u * 3; g.beginPath(); g.roundRect(-.4, -.4, .8, .8, .06); g.fill(); g.stroke();
    g.strokeStyle = c.blue; g.lineWidth = u * 1.6; for (let i = 1; i < 6; i++) { g.globalAlpha = .9 - i * .12; g.strokeRect(-.32 + i * .045, -.32 + i * .045, .64 - i * .09, .64 - i * .09); }
    dot(g, -.31, .31, u * 4, c.hot);
  },
  red(g, t, c, u, r) {
    const a = t * .1, N = range(34, () => { const h = r() * 2 - 1, q = r() * TAU, w = Math.sqrt(1 - h * h); return project(w * cos(q), h, w * sin(q), a, .3); });
    N.forEach((p, i) => N.forEach((q, j) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (j > i && d < .52) { line(g, [p, q], c.blue, u * 1.5, (1 - d / .55) * p[2]);
      if ((i + j) % 6 === 0) { const f = (t * .3 + i * .13) % 1; dot(g, p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, u * 3, c.hot); } } }));
    N.forEach((p, i) => dot(g, p[0], p[1], u * 5 * p[2], i % 7 ? c.blue : c.hot, min(1, p[2])));
  },
  circuito(g, t, c, u) {
    const zig = (x, y, v) => range(9, i => { const s = i && i < 8 ? (i % 2 ? .055 : -.055) : 0; return v ? [x + s, y + i * .05 - .2] : [x + i * .05 - .2, y + s]; });
    const X = [-1.05, -.35, .35, 1.05], T = -.6, B = .6;
    line(g, [[X[0], -.13], [X[0], T], [-.9, T]], c.blue, u * 2.4); line(g, zig(-.7, T), c.hot, u * 3); line(g, [[-.5, T], [-.2, T]], c.blue, u * 2.4);
    g.globalAlpha = 1; g.strokeStyle = c.hot; g.lineWidth = u * 3; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-.15 + i * .1, T, .05, PI, 0); g.stroke(); }
    line(g, [[.2, T], [X[3], T], [X[3], -.2]], c.blue, u * 2.4); line(g, zig(X[3], 0, true), c.hot, u * 3); line(g, [[X[3], .2], [X[3], B], [X[0], B], [X[0], .13]], c.blue, u * 2.4);
    for (const x of [X[1], X[2]]) { line(g, [[x, T], [x, -.04]], c.blue, u * 2.4); line(g, [[x, .04], [x, B]], c.blue, u * 2.4); line(g, [[x - .1, -.04], [x + .1, -.04]], c.ink, u * 4); line(g, [[x - .1, .04], [x + .1, .04]], c.ink, u * 4); dot(g, x, T, u * 4, c.ink); dot(g, x, B, u * 4, c.ink); }
    g.globalAlpha = 1; g.strokeStyle = c.ink; g.lineWidth = u * 3; g.beginPath(); g.arc(X[0], 0, .13, 0, TAU); g.stroke(); line(g, range(21, i => [X[0] - .07 + i * .007, .045 * sin(i / 20 * TAU + t * 2)]), c.hot, u * 2.4);
    for (let i = 0; i < 12; i++) { let d = ((t * .05 + i / 12) % 1) * 6.6; const p = d < 2.1 ? [X[0] + d, T] : d < 3.3 ? [X[3], T + d - 2.1] : d < 5.4 ? [X[3] - d + 3.3, B] : [X[0], B - d + 5.4]; dot(g, p[0], p[1], u * 2.6, c.hot, .9); }
  },
  azar(g, t, c, u, r) {
    for (let k = 0; k < 16; k++) { let y = 0; const q = r() * 9; line(g, range(90, i => { y += (r() - .5) * .15; return [i / 90 * 1.9 - 1.25, y + .02 * sin(t + q + i * .1)]; }), k % 5 ? c.blue : c.hot, u * 1.7, k % 5 ? .55 : 1); }
    const bell = range(61, i => { const y = i / 30 - 1; return [.68 + .5 * exp(-y * y * 5), y]; }); line(g, [[.68, -1], [.68, 1]], c.ink, u * 1.5, .6); line(g, bell, c.ink, u * 3.4);
  },
  quimica(g, t, c, u, r) {
    for (let k = 0; k < 13; k++) { const row = floor(k / 5), col = k % 5, R = .25, x = (col - 2) * R * 1.75 + (row % 2) * R * .87, y = (row - 1) * R * 1.52 + .03 * sin(t * .7 + col);
      const h = range(7, i => [x + R * cos(i * TAU / 6 + PI / 6), y + R * sin(i * TAU / 6 + PI / 6)]); line(g, h, c.blue, u * 2.4, .85); if (k % 2) line(g, h.slice(1, 3).map(p => [x + (p[0] - x) * .78, y + (p[1] - y) * .78]), c.blue, u * 2, .6);
      h.forEach((p, i) => dot(g, p[0], p[1], u * 4, (i + k) % 5 ? c.blue : c.hot)); }
  },
  engranes(g, t, c, u) {
    const gear = (x, y, R, n, a, col) => { line(g, range(n * 4 + 1, i => { const q = a + (i / (n * 4)) * TAU, s = i % 4 < 2 ? R : R * .86; return [x + s * cos(q), y + s * sin(q)]; }), col, u * 2.6);
      g.globalAlpha = .8; g.lineWidth = u * 1.8; for (const s of [.68, .22]) { g.beginPath(); g.arc(x, y, R * s, 0, TAU); g.stroke(); } for (let i = 0; i < 6; i++) { const q = a + i * TAU / 6; line(g, [[x + R * .22 * cos(q), y + R * .22 * sin(q)], [x + R * .68 * cos(q), y + R * .68 * sin(q)]], col, u * 1.8, .8); } };
    for (let i = -6; i <= 6; i++) { line(g, [[i * .22, -1], [i * .22, 1]], c.blue, u, .16); line(g, [[-1.3, i * .22], [1.3, i * .22]], c.blue, u, .16); }
    gear(-.35, .08, .6, 18, t * .12, c.blue); gear(.55, -.33, .39, 12, -t * .18 + .13, c.hot); gear(.48, .55, .31, 9, -t * .24 + .1, c.ink);
  },
  medidor(g, t, c, u) {
    const a0 = PI * .85, a1 = PI * 2.15, v = .5 + .28 * sin(t * .7) + .06 * sin(t * 2.9);
    for (let i = 0; i <= 60; i++) { const q = a0 + (a1 - a0) * i / 60, s = i % 10 ? .8 : .7; line(g, [[.9 * cos(q), .12 + .9 * sin(q)], [s * cos(q), .12 + s * sin(q)]], i > 45 ? c.hot : c.blue, u * (i % 10 ? 1.8 : 3.4)); }
    for (const s of [.97, .5, .44]) { g.globalAlpha = .8; g.strokeStyle = c.blue; g.lineWidth = u * 2; g.beginPath(); g.arc(0, .12, s, a0, a1); g.stroke(); }
    const q = a0 + (a1 - a0) * v; line(g, [[0, .12], [.76 * cos(q), .12 + .76 * sin(q)]], c.hot, u * 5); dot(g, 0, .12, u * 9, c.ink);
  },
  montes(g, t, c, u, r) {
    for (let k = 0; k < 15; k++) { const z = k / 14, a = r() * 9, b = r() * 9; const pts = range(90, i => { const x = i / 89 * 2.6 - 1.3, p = exp(-((x - .15) ** 2) * 5) * .75 + exp(-((x + .55) ** 2) * 9) * .42; return [x, -.35 + z * 1.15 - (1 - z) * p + .05 * sin(x * 7 + a + t * .2) + .025 * sin(x * 17 + b)]; }); line(g, pts, k === 0 ? c.hot : c.blue, u * (k ? 1.8 : 3.4), k ? 1 - z * .7 : 1); }
  },
};
const rules = [
  [/procesamiento digital de senal|transformad|fourier/, 'armonicos'],
  [/probabil|estocast|estadistica/, 'azar'],
  [/quimic/, 'quimica'],
  [/historia|recursos naturales/, 'montes'],
  [/medicion|instrumento/, 'medidor'],
  [/microproc|diseno de comput|hardware|sistemas de computacion/, 'chip'],
  [/electronica de pulsos|sistemas digital/, 'digital'],
  [/electronica industrial|conversion electromagnetica|maquinas electricas/, 'potencia'],
  [/antena|telecom|comunicacion|telefon|transmision|redes de datos/, 'ondas'],
  [/campos electromagneticos|fisica basica/, 'campo'],
  [/estado solido|tecnologia de los componentes|^electronica/, 'cristal'],
  [/teoria de redes|circuitos/, 'circuito'],
  [/redes de computadores|software|operativos|inteligencia|programacion|base de datos/, 'red'],
  [/control|procesos|sistemas lineales/, 'escalon'],
  [/dibujo|mecanica|proyecto|practica|estrategia/, 'engranes'],
  [/variable complej|vectorial|calculo/, 'pico'],
  [/algebra|diferencial/, 'silla']
];
const pick = name => rules.find(([re]) => re.test(plain(name)))?.[1] || 'superficie';

function colors() { const s = getComputedStyle(document.documentElement), probe = document.createElement('i'); document.body.append(probe);
  const get = v => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; }; const c = { blue: get('--accent'), hot: get('--trace'), ink: get('--highlight'), bg: get('--hero-bg') }; probe.remove(); return c; }
function fit(canvas, maxDensity = 2) { const d = min(devicePixelRatio || 1, maxDensity), w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); } return [canvas.getContext('2d'), w, h, d]; }
function draw(canvas, subject, t, c, scale = .47) {
  const [g, w, h, d] = fit(canvas); if (!w) return; const s = min(h * scale, w * .4);
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.setTransform(d * s, 0, 0, d * s, d * w / 2, d * h / 2); g.lineCap = g.lineJoin = 'round';
  motifs[pick(subject.name)](g, t, c, (h < 100 ? .55 : 1) / s, random(subject.code || subject.name));
}

/* Ondas de señal y pulsos digitales que recorren el fondo.
   La portada y el resto de la página comparten la misma paleta, pero
   mantienen contrastes distintos. No hay imágenes ni dependencias extra. */
function background(canvas, hero = false) {
  let px = 0, mx = 0;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; }, { passive: true });
  return (t, c) => {
    const [g, w, h, d] = fit(canvas, 1.5); if (!w || !h) return;
    px += (mx - px) * .035;
    const light = !document.documentElement.dataset.theme || document.documentElement.dataset.theme === 'light';
    const mobile = w < 700, n = hero ? (mobile ? 13 : 20) : (mobile ? 10 : 17);
    const step = max(10, w / (mobile ? 60 : 100)), s = t * .72;
    g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,w,h);
    g.lineJoin = g.lineCap = 'round';
    const tone = g.createLinearGradient(0,0,w,h);
    tone.addColorStop(0, hero ? c.ink : c.blue);
    tone.addColorStop(.52, c.hot);
    tone.addColorStop(1, hero ? c.ink : c.blue);
    // Dos familias de ondas viajeras, visibles también en los espacios entre tarjetas.
    for (let i=0;i<n;i++) {
      const k=i/(n-1), points=[];
      for (let x=-step;x<=w+step;x+=step) {
        const u=x/w, phase=u*TAU*1.05-s;
        const center=(hero ? .69:.52)+.13*sin(phase+px*.7)+.055*sin(u*TAU*2+s*.45);
        points.push([x,h*(center+(k-.5)*.45*(.7+.3*cos(phase*.7))+.018*sin(phase*2+k*5))]);
      }
      line(g,points,tone,i%5===0?1.8:1,hero ? .16+.22*sin(k*PI): (light ? .14:.18)+.14*sin(k*PI));
    }
    // Pistas PCB en ambos bordes; pequeñas cargas recorren cada trayectoria.
    const spacing=mobile?34:50, tracks=mobile?4:7;
    for (const side of [-1,1]) for(let i=0;i<tracks;i++){
      const x0=side<0?0:w, x1=x0-side*(18+i*spacing), x2=x1-side*(38+i*8);
      const y0=h*(.06+i*.125), y1=y0+34+(i%3)*15;
      const pts=[[x0,y0],[x1,y0],[x2,y1],[x2,min(h,y1+h*.19)]];
      line(g,pts,c.blue,1,hero ? .23:light ? .17:.25);
      dot(g,x2,pts[3][1],2,c.hot,hero ? .55:.45);
      const lengths=pts.slice(1).map((p,j)=>Math.hypot(p[0]-pts[j][0],p[1]-pts[j][1]));
      const total=lengths.reduce((a,b)=>a+b,0);
      if(!total)continue;
      let pos=((t*62+i*61+(side>0?93:0))%total+total)%total;
      for(let j=0;j<lengths.length;j++){
        if(pos<=lengths[j]&&lengths[j]>0){
          const f=pos/lengths[j],a=pts[j],b=pts[j+1];
          const x=a[0]+(b[0]-a[0])*f,y=a[1]+(b[1]-a[1])*f;
          dot(g,x,y,hero?3:2.6,hero?c.ink:c.hot,hero ? .9:.75);
          break;
        }
        pos-=lengths[j];
      }
    }
    g.globalAlpha=1;
  };
}
return { draw, background, colors };
})();
