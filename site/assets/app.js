{
const $ = id => document.getElementById(id);
const { semesters, notices, collab, sample, title, intro, visits, authors, schedules, plan } = window.ETN_CATALOG;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const ART = window.ETN_ART, wide = matchMedia('(min-width: 801px)');
const mentionNames = { control: 'Control', telecomunicaciones: 'Telecomunicaciones', sistemas: 'Sistemas' };
let mention = ''; try { mention = localStorage.getItem('etn-mencion') || ''; } catch {}
if (!mentionNames[mention]) mention = '';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const files = n => n ? `${n} ${n === 1 ? 'archivo' : 'archivos'}` : 'Sin archivos aún';
const size = b => b > 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
const subjects = semesters.flatMap(s => s.subjects.map(x => ({ ...x, semester: s })));

// El semestre con más material abre primero.
const count = s => s.subjects.reduce((n, x) => n + x.docs.length, 0);
let current = semesters.reduce((a, s) => count(s) > count(a) ? s : a, semesters[0]);

/* Listas */
const onlyFor = s => { const m = s.mentions ? Object.keys(s.mentions) : []; return m.length && m.length < 3 ? `Mención ${m.map(k => mentionNames[k]).join(' y ')}` : ''; };
const row = (s, i) => `<a class="row" style="--i:${Math.min(i, 12)}" href="#${s.id}"><canvas data-art="${s.id}" aria-hidden="true"></canvas><span>${esc(s.code)}</span><b>${esc(s.name)}${onlyFor(s) ? `<small>${onlyFor(s)}</small>` : ''}</b><span class="${s.docs.length ? 'has' : ''}">${files(s.docs.length)}</span></a>`;
// Con una mención elegida manda el semestre del pensum; sin ella, la carpeta.
const inTerm = () => !mention || !current.number ? current.subjects : subjects.filter(s => s.mentions ? s.mentions[mention] === current.number : s.semester === current || s.semester.id === current.id);
function thumbs() { const c = ART.colors(); document.querySelectorAll('.row canvas').forEach(el => ART.draw(el, subjects.find(s => s.id === el.dataset.art), 2, c, .44)); }
const fileRow = d => `<div class="file" data-url="${esc(d.url)}"><a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.title)}<small>${[d.author && `Por ${esc(d.author)}`, d.format, d.pages && `${d.pages} páginas`, size(d.bytes)].filter(Boolean).join(', ')}</small></a><a class="get" href="${esc(d.url)}" download aria-label="Descargar ${esc(d.title)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/></svg></a></div>`;

$('tabs').innerHTML = semesters.map(s => `<button type="button" role="tab" id="tab-${s.id}" class="${s.number ? '' : 'word'}" aria-label="${esc(s.name)}" aria-controls="list">${s.number ?? esc(s.name)}</button>`).join('');
const tabs = [...$('tabs').children];
function showList() {
  tabs.forEach((t, i) => { const on = semesters[i] === current; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
  const words = plain($('q').value).split(/\s+/).filter(Boolean);
  if (words.length) {
    const hit = text => words.every(w => plain(text).includes(w));
    const found = subjects.filter(s => hit(`${s.code} ${s.code.replace('-', '')} ${s.name}`));
    const docs = subjects.flatMap(s => s.docs.filter(d => hit(`${d.title} ${d.author || ''} ${d.type} ${s.code} ${s.name}`)));
    $('mt').textContent = 'Resultados'; $('rail').hidden = $('mentions').hidden = true;
    $('list').innerHTML = found.length + docs.length ? (found.length ? `<h3>Materias</h3>${found.map(row).join('')}` : '') + (docs.length ? `<h3 style="margin-top:32px">Documentos</h3>${docs.map(fileRow).join('')}` : '') : '<p class="none">No encontramos nada con ese nombre. Prueba con la sigla, por ejemplo ETN-902.</p>';
  } else {
    $('mt').textContent = semesters.length ? 'Elige tu semestre' : 'Pronto habrá material'; $('rail').hidden = !semesters.length;
    const split = current && current.subjects.some(s => onlyFor(s));
    $('mentions').hidden = !split;
    $('mentions').innerHTML = split ? '<span>Mención</span>' + [['', 'Todas'], ...Object.entries(mentionNames)].map(([k, n]) => `<button type="button" data-m="${k}" aria-pressed="${k === mention}">${n}</button>`).join('') : '';
    $('list').innerHTML = !current ? '' : `<h3>${esc(current.name)}</h3>` + (inTerm().map(row).join('') || '<p class="none">Este semestre todavía no tiene materias.</p>');
  }
  aim(); thumbs();
}
$('mentions').onclick = e => { const b = e.target.closest('button'); if (!b) return; mention = b.dataset.m; try { localStorage.setItem('etn-mencion', mention); } catch {} showList(); $('mentions').querySelector(`[data-m="${mention}"]`).focus({ preventScroll: true }); };
function pick(i, focus) {
  current = semesters[i]; showList();
  tabs[i].scrollIntoView({ block: 'nearest', inline: 'center' });
  if (focus) tabs[i].focus({ preventScroll: true });
}
tabs.forEach((t, i) => t.onclick = () => pick(i));
$('tabs').onkeydown = e => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (step) { e.preventDefault(); pick((semesters.indexOf(current) + step + semesters.length) % semesters.length, true); }
};
let timer;
$('q').oninput = () => { clearTimeout(timer); timer = setTimeout(showList, 120); };
$('q').onkeydown = e => { if (e.key === 'Enter') { showList(); $('materias').scrollIntoView(); } };

/* Página de una materia */
function noteHTML(text) {
  const bold = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  // Se omiten los títulos que nadie llenó.
  return text.split(/^(?=#+ )/m).map(part => {
    const lines = part.split('\n').map(l => l.trim()).filter(Boolean);
    const head = lines[0]?.startsWith('#') ? lines.shift().replace(/^#+\s*/, '') : '';
    if (!lines.length) return '';
    let html = head ? `<h3>${bold(head)}</h3>` : '', open = false;
    for (const l of lines) {
      const item = /^[-*] /.test(l);
      if (item !== open) { html += item ? '<ul>' : '</ul>'; open = item; }
      html += item ? `<li>${bold(l.slice(2))}</li>` : `<p>${bold(l)}</p>`;
    }
    return html + (open ? '</ul>' : '');
  }).join('');
}
/* Visor de documentos: dibuja las páginas del PDF solo cuando se acercan a la vista */
let pdfjs;
const loadPDF = () => pdfjs ??= import('./pdf/pdf.js').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('./assets/pdf/pdf.worker.js', document.baseURI).href; return m; });
function viewer(box, doc) {
  box.stop?.(); let live = true, observer, task;
  box.innerHTML = `<div class="viewer"><div class="bar"><b>${esc(doc.title)}</b><a href="${esc(doc.url)}" target="_blank" rel="noopener">Abrir</a><a href="${esc(doc.url)}" download>Descargar</a></div><div class="pages" tabindex="0" aria-label="${esc(doc.title)}"><p>Cargando vista previa</p></div></div>`;
  const pages = box.querySelector('.pages'), say = text => { pages.innerHTML = `<p>${text}</p>`; };
  box.stop = () => { live = false; observer?.disconnect(); task?.destroy(); };
  if (/^(PNG|JPG|JPEG)$/.test(doc.format)) { pages.innerHTML = `<div><img src="${esc(doc.url)}" alt="${esc(doc.title)}"></div>`; return; }
  if (doc.format !== 'PDF') { say('Este formato no tiene vista previa. Descárgalo para abrirlo.'); return; }
  loadPDF().then(async lib => {
    if (!live) return;
    task = lib.getDocument({ url: new URL(doc.url, document.baseURI).href, isEvalSupported: false });
    const pdf = await task.promise, first = (await pdf.getPage(1)).getViewport({ scale: 1 });
    if (!live) return;
    pages.innerHTML = Array.from({ length: pdf.numPages }, (_, i) => `<div data-n="${i + 1}" style="aspect-ratio:${first.width}/${first.height}"></div>`).join('');
    observer = new IntersectionObserver(list => list.forEach(async ({ target, isIntersecting }) => {
      if (!isIntersecting) { target.replaceChildren(); target.busy = false; return; }
      if (target.busy) return; target.busy = true;
      try {
        const page = await pdf.getPage(+target.dataset.n), base = page.getViewport({ scale: 1 });
        const view = page.getViewport({ scale: Math.min(2, devicePixelRatio || 1) * target.clientWidth / base.width }), canvas = document.createElement('canvas');
        canvas.width = view.width; canvas.height = view.height;
        await page.render({ canvasContext: canvas.getContext('2d'), viewport: view }).promise;
        if (live && target.busy) { target.style.aspectRatio = `${base.width}/${base.height}`; target.replaceChildren(canvas); }
      } catch {}
    }), { root: pages, rootMargin: '500px' });
    pages.querySelectorAll('div').forEach(d => observer.observe(d));
  }).catch(() => { if (live) say('No se pudo mostrar aquí. Usa Abrir o Descargar.'); });
}
$('readerClose').onclick = () => $('reader').close();
$('reader').onclose = () => { $('readerBody').stop?.(); $('readerBody').innerHTML = ''; };
function read(doc) { $('reader').showModal(); viewer($('readerBody'), doc); }

/* Horarios y pensum: se cargan al acercarse */
function sheet(id, docs) {
  const section = $(id), body = section.querySelector('.sheet-body');
  section.hidden = !docs.length; document.querySelector(`nav a[href="#${id}"]`).hidden = !docs.length;
  if (!docs.length) return;
  body.innerHTML = (docs.length > 1 ? `<div class="mentions">${docs.map((d, i) => `<button type="button" aria-pressed="${!i}">${esc(d.title)}</button>`).join('')}</div>` : '') + '<div class="slot"></div>';
  const buttons = [...body.querySelectorAll('button')], open = i => { buttons.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); viewer(body.querySelector('.slot'), docs[i]); };
  buttons.forEach((b, i) => b.onclick = () => open(i));
  body.style.minHeight = '60vh';
  new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); open(0); } }, { rootMargin: '300px' }).observe(section);
}

function showSubject(s) {
  const types = [...new Set(s.docs.map(d => d.type))];
  $('subject').innerHTML = `<div class="cover">${s.cover ? `<img src="${esc(s.cover)}" alt="">` : '<canvas id="cover" aria-hidden="true"></canvas>'}<a class="back" href="#${s.semester.id}">Volver a ${esc(s.semester.name)}</a>
    <h1 tabindex="-1">${esc(s.name)}</h1><p>${esc([s.code, s.semester.name].filter(Boolean).join(', '))}</p>${s.requires ? `<p>Requisito: ${esc(s.requires)}</p>` : ''}${onlyFor(s) ? `<p>${onlyFor(s)}</p>` : ''}</div>
    ${s.links.length ? `<section class="links" aria-label="Enlaces">${s.links.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${l.qr}<span>${esc(l.title)}<small>Escanea el QR o toca aquí</small></span></a>`).join('')}</section>` : ''}
    <div class="material ${s.docs.length ? '' : 'none-yet'}"><section class="files"><h2>Material</h2>${types.map(t => `<h3>${esc(t)}</h3>${s.docs.filter(d => d.type === t).map(fileRow).join('')}`).join('') || '<p class="none">Todavía no hay archivos de esta materia.</p>'}</section>${s.docs.length ? '<div class="preview" id="preview"></div>' : ''}</div>
    <section class="note"><h2>Antes de llevarla</h2>${s.sample ? '<p class="sample">Texto de ejemplo</p>' : ''}${s.note ? noteHTML(s.note) : '<p class="none">Nadie escribió una recomendación todavía. Si ya la aprobaste, ' + (collab ? '<a href="#colaborar">comparte la tuya</a>' : 'comparte la tuya') + '.</p>'}</section>`;
  if (s.docs.length && wide.matches) preview(s.docs[0]);
}
let shown = null, hover;
function preview(doc) {
  if (shown === doc.url && $('preview').firstChild) return;
  shown = doc.url; viewer($('preview'), doc);
  document.querySelectorAll('.file').forEach(f => f.classList.toggle('on', f.dataset.url === doc.url));
}
const docAt = e => { const f = e.target.closest?.('.file'); return f && subjects.flatMap(s => s.docs).find(d => d.url === f.dataset.url); };
// En computadora basta pasar el cursor; en celular se toca y se abre a pantalla completa.
document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || !wide.matches || !$('preview')) return; clearTimeout(hover); const d = docAt(e); if (d) hover = setTimeout(() => $('preview') && preview(d), 280); });
document.addEventListener('click', e => {
  if (e.target.closest?.('.get') || e.ctrlKey || e.metaKey) return; const d = docAt(e); if (!d) return;
  e.preventDefault(); if (wide.matches && $('preview')) preview(d); else read(d);
});
let seen = null;
function route() {
  const id = decodeURIComponent(location.hash.slice(1));
  const subject = subjects.find(s => s.id === id), term = semesters.findIndex(s => s.id === id);
  clearTimeout(hover); $('preview')?.stop?.(); shown = null;
  $('home').hidden = !!subject; $('subject').hidden = !subject;
  if (subject) { current = subject.semester; showSubject(subject); scrollTo({ top: 0, behavior: 'instant' }); $('subject').querySelector('h1').focus({ preventScroll: true }); }
  else {
    if (term >= 0) { $('q').value = ''; current = semesters[term]; }
    if (seen || term >= 0) showList();
    if (term >= 0) $('materias').scrollIntoView({ behavior: 'instant' });
    else if (id && $(id)) $(id).scrollIntoView();
  }
  seen = subject;
}

/* Anuncios: los que tienen fecha se ocultan al pasar el evento */
const now = new Date(), today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
const active = notices.filter(n => !n.date || n.date >= today).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
const day = n => n.date ? new Date(n.date + 'T12:00').toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
$('anuncios').hidden = !active.length; $('noticeSample').hidden = !sample;
$('noticeList').innerHTML = active.map(n => `<button type="button"><img src="${esc(n.image)}" alt="" loading="lazy"><span><b>${esc(n.title)}</b><span>${esc(day(n)) || 'Ver anuncio'}</span></span></button>`).join('');
[...$('noticeList').children].forEach((b, i) => b.onclick = () => {
  const n = active[i];
  $('flyerImage').src = n.image; $('flyerImage').alt = `Flyer: ${n.title}`;
  $('flyerTitle').textContent = n.title; $('flyerDate').textContent = day(n);
  $('flyerText').innerHTML = esc(n.text).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
  $('flyer').showModal();
});
$('flyerClose').onclick = () => $('flyer').close();
$('flyer').onclick = e => { if (e.target === $('flyer')) $('flyer').close(); };

/* Colaborar aparece cuando sitio.json tiene un enlace */
if (collab) $('send').href = collab;
else { $('colaborar').hidden = true; document.querySelector('nav a[href="#colaborar"]').hidden = true; }

/* Textos y autores, desde sitio.json y autores.txt */
if (title) $('heroTitle').textContent = title;
if (intro) $('heroIntro').textContent = intro;
$('authors').hidden = !authors.length;
$('authorList').innerHTML = authors.map(a => `<li><b>${esc(a.name)}</b>${a.role ? `<span>${esc(a.role)}</span>` : ''}</li>`).join('');

sheet('horarios', schedules); sheet('pensum', plan);

/* Contador: cada navegador cuenta una sola vez. Si no responde, no se muestra. */
// Dígitos de siete segmentos, como los de un frecuencímetro.
const segments = ['M12 5H48', 'M54 11V44', 'M54 56V89', 'M12 95H48', 'M6 56V89', 'M6 11V44', 'M12 50H48'], lit = ['012345', '12', '01346', '01236', '1256', '02356', '023456', '012', '0123456', '012356'];
const digit = d => `<svg viewBox="0 0 60 100" aria-hidden="true">${segments.map((p, i) => `<path d="${p}"${lit[d].includes(i) ? ' class="on"' : ''}/>`).join('')}</svg>`;
function showVisits(total) {
  $('visits').hidden = false; if (total === 1) $('visitWord').textContent = 'persona visitó este sitio';
  $('digits').setAttribute('aria-label', total);
  const from = performance.now(), put = n => $('digits').innerHTML = [...String(n).padStart(5, '0')].map(digit).join('');
  if (still.matches) return put(total);
  put(0);
  requestAnimationFrame(function step(t) { const k = Math.min(1, Math.max(0, (t - from) / 1600)); put(Math.round(total * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(step); });
}
if (sample) { showVisits(visits); $('visitWord').textContent += ' (ejemplo)'; }
else {
  let last = null; try { last = localStorage.getItem('etn-visita'); } catch {} // marca de "ya contado"
  fetch('./api/visitas', { method: last ? 'GET' : 'POST' }).then(r => r.ok ? r.json() : Promise.reject()).then(({ total }) => {
    try { localStorage.setItem('etn-visita', today); } catch {}
    showVisits(total);
  }).catch(() => {});
}

/* Tema */
function isDark() {
  const root = document.documentElement;
  const chosen = root.dataset.tema || root.dataset.theme;
  return chosen ? chosen === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
}
$('theme').onclick = () => {
  const root = document.documentElement, next = isDark() ? 'light' : 'dark';
  root.dataset.tema = next;
  try { localStorage.setItem('etn-tema', next); } catch {}
  repaint();
};

/* La señal: una sola línea que cruza la portada y luego marca el semestre elegido */
const signal = $('signal'), digital = $('digital'), wave = $('wave').firstElementChild;
let x = null, goal = 0, width = 0, born = null, frame = 0;
function aim() {
  const tab = tabs[semesters.indexOf(current)];
  if (!tab || !tab.offsetWidth) return;
  width = $('tabs').scrollWidth; $('wave').style.width = width + 'px';
  goal = tab.offsetLeft + tab.offsetWidth / 2; x ??= goal;
  if (still.matches) { x = goal; draw(0, 1); }
}
function draw(t, grown) {
  let d = 'M250 -20';
  for (let y = 0; y <= 472; y += 1.5) {
    const u = (y - 300) / 172, env = Math.abs(u) < 1 ? (1 - u * u) ** 2 : 0;
    d += `L${(250 + 118 * env * Math.sin(y / 15 - t * 2.2)).toFixed(1)} ${y}`;
  }
  d += 'L250 640';
  signal.setAttribute('d', d);
  const part = Math.min(1, grown / .75), rest = Math.max(0, (grown - .75) / .25);
  signal.style.strokeDasharray = part < 1 ? `${part} 2` : 'none';
  digital.style.strokeDasharray = rest < 1 ? `${rest} 2` : 'none'; digital.style.opacity = rest ? 1 : 0;
  if (width) {
    let p = `M0 42`;
    for (let i = 0; i <= width; i += 3) { const v = (i - x) / 34; p += `L${i} ${(42 - 32 * Math.exp(-v * v) * Math.cos((i - x) / 7 - t * 3)).toFixed(1)}`; }
    wave.setAttribute('d', p);
  }
}
const backdrop = ART.background($('bg')); let palette = ART.colors(), beat = 0;
function paint(t) { backdrop(t, palette); const s = $('cover') && subjects.find(s => s.id === decodeURIComponent(location.hash.slice(1))); if (s && scrollY < innerHeight) ART.draw($('cover'), s, t, palette, .46); }
function repaint() { palette = ART.colors(); thumbs(); if (still.matches) paint(3); }
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);
new MutationObserver(repaint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-tema'] });
addEventListener('resize', () => { thumbs(); if (still.matches) paint(3); });
function tick(now) {
  born ??= now;
  if (now - beat > 30) { beat = now; paint(now / 1000); }
  if (!$('home').hidden) { if (x !== null) x += (goal - x) * .11; const k = Math.min(1, (now - born) / 1800); draw(now / 1000, 1 - (1 - k) ** 3); }
  frame = requestAnimationFrame(tick);
}
const start = () => { cancelAnimationFrame(frame); if (still.matches) { aim(); draw(0, 1); paint(3); } else frame = requestAnimationFrame(tick); };
still.addEventListener('change', start);
const ro = new ResizeObserver(aim); ro.observe($('tabs'));

addEventListener('hashchange', () => { route(); if (still.matches) paint(3); });
showList(); route(); start();
{ const t = tabs[semesters.indexOf(current)]; if (t) $('rail').scrollLeft = t.offsetLeft - ($('rail').clientWidth - t.offsetWidth) / 2; }
}
