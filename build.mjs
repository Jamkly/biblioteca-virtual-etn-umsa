// Genera la página a partir de las carpetas de `material/`.
//   material/<semestre>/<CÓDIGO - Nombre>/<tipo>/<archivo>
// Lo que existe como carpeta aparece en la página; lo que se borra, desaparece.
//   En cada materia, si quieres: recomendacion.md, enlaces.txt y portada.jpg
//   horarios/ y pensum/: PDF que se ven en la página. Para actualizar, cambia el archivo.
//   contribuidores.txt y sitio.json: equipo y textos de la página.
//   Un archivo llamado "Resumen (por Ana Pérez).pdf" muestra a su autora.
//   anuncios/2027-03-15 Feria de proyectos.jpg  (y, si quieres, un .txt con el mismo nombre)
// Con fecha, el anuncio deja de mostrarse al día siguiente del evento.
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PDFDocument, StandardFonts, rgb, degrees } = require('pdf-lib');
const QRCode = require('qrcode');
const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, 'dist');
const materials = join(root, 'material');
const LIMIT = 25 * 1024 * 1024; // máximo por archivo en Cloudflare Pages
const allowed = new Set(['pdf','doc','docx','ppt','pptx','xls','xlsx','zip','rar','7z','txt','png','jpg','jpeg','mp4','csv','odt','ods','odp']);
const config = JSON.parse(await readFile(join(root, 'catalog.config.json'), 'utf8'));
const official = new Map(config.subjects.map(s => [s.code, s]));
const warnings = [];

const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const slug = s => plain(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const byName = (a, b) => a.name.localeCompare(b.name, 'es', { numeric: true });
const ordinals = ['primer','segundo','tercer','cuarto','quinto','sexto','septimo','octavo','noveno','decimo'];

async function entries(path) {
  try { return (await readdir(path, { withFileTypes: true })).filter(e => !e.name.startsWith('.')).sort(byName); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
}
// Acepta "Semestre 05", "5to semestre" o "Quinto semestre".
function semesterNumber(name) {
  const digits = name.match(/\d+/);
  if (digits) return Number(digits[0]);
  const i = ordinals.findIndex(o => plain(name).startsWith(o));
  return i < 0 ? null : i + 1;
}
function fileTitle(name) {
  return basename(name, extname(name)).replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/\bGuia\b/gi, 'Guía');
}
// Una nota que solo tiene los títulos de la plantilla cuenta como vacía.
async function readNote(path) {
  const text = (await readFile(path, 'utf8')).replace(/<!--[\s\S]*?-->/g, '').trim();
  return text.split('\n').some(l => l.trim() && !l.startsWith('#')) ? text : null;
}

// Marca cada página de la copia publicada; el PDF original no cambia.
async function stampPDF(input, output) {
  const pdf = await PDFDocument.load(await readFile(input), { updateMetadata: false });
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const ink = rgb(0.09, 0.29, 0.31);
  for (const page of pdf.getPages()) {
    const { x, y, width, height } = page.getCropBox();
    const angle = 27 + page.getRotation().angle;
    const rad = angle * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad);
    const main = 'ESTE MATERIAL ES GRATUITO';
    const sub = 'NO SE COBRA · Si pagaste, solicita la devolución.';
    const span = Math.min(width * .86 / Math.max(Math.abs(c), .15), height * .66 / Math.max(Math.abs(s), .15));
    const size = Math.min(54, span / bold.widthOfTextAtSize(main, 1));
    const subSize = Math.min(size * .48, span / normal.widthOfTextAtSize(sub, 1));
    const line = (text, font, fontSize, offset, opacity) => {
      const half = font.widthOfTextAtSize(text, fontSize) / 2;
      page.drawText(text, { x: x + width / 2 - half * c - offset * s, y: y + height / 2 - half * s + offset * c,
        font, size: fontSize, rotate: degrees(angle), color: ink, opacity });
    };
    line(main, bold, size, size * .17, .18);
    line(sub, normal, subSize, -size * .64, .35);
  }
  await writeFile(output, await pdf.save());
  return pdf.getPageCount();
}

async function publish(path, type) {
  const source = relative(root, path), name = basename(path);
  const format = extname(name).slice(1).toLowerCase();
  if (!allowed.has(format)) { warnings.push(`${source}: formato no admitido`); return null; }
  if ((await stat(path)).size > LIMIT) { warnings.push(`${source}: supera 25 MB`); return null; }
  const destination = join('materiales', relative(materials, path)), target = join(out, destination);
  await mkdir(dirname(target), { recursive: true });
  let pages = null;
  if (format === 'pdf') {
    try { pages = await stampPDF(path, target); }
    catch { warnings.push(`${source}: PDF protegido o dañado`); return null; }
  } else await cp(path, target);
  const bytes = (await stat(target)).size;
  if (bytes > LIMIT) { await rm(target); warnings.push(`${source}: supera 25 MB con la marca`); return null; }
  const [, own, author = null] = basename(name, extname(name)).match(/^(.*?)(?:\s*\(por ([^)]+)\))?$/i);
  return { title: fileTitle(own + extname(name)), author, type, format: format.toUpperCase(), bytes, pages,
    url: './' + destination.split(sep).map(encodeURIComponent).join('/') };
}

// enlaces.txt: "Texto | https://…" por línea. El QR se genera aquí.
async function readLinks(path) {
  const links = [];
  for (const line of (await readFile(path, 'utf8')).replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.trim())) {
    if (!line || line.startsWith('#')) continue;
    const url = line.match(/https?:\/\/\S+/)?.[0];
    if (!url) { warnings.push(`${relative(root, path)}: falta la dirección en "${line}"`); continue; }
    links.push({ title: line.split('|')[0].replace(url, '').trim() || url, url, qr: await QRCode.toString(url, { type: 'svg', margin: 2 }) });
  }
  return links;
}
// Copia los PDF de horarios/ y pensum/ sin marca de agua.
async function readSheets(folder) {
  const docs = [];
  for (const entry of await entries(join(root, folder))) {
    if (!entry.isFile()) continue;
    if (!/\.pdf$/i.test(entry.name)) { warnings.push(`${folder}/${entry.name}: tiene que ser PDF`); continue; }
    const { size } = await stat(join(root, folder, entry.name));
    if (size > LIMIT) { warnings.push(`${folder}/${entry.name}: supera 25 MB`); continue; }
    await mkdir(join(out, folder), { recursive: true });
    await cp(join(root, folder, entry.name), join(out, folder, entry.name));
    docs.push({ title: fileTitle(entry.name), format: 'PDF', bytes: size, url: `./${folder}/${encodeURIComponent(entry.name)}` });
  }
  return docs;
}

async function readSubject(dir, folder, used) {
  const match = folder.match(/^([A-Za-z]{2,4})[ -]?(\d+)(?:\s*-\s*|\s+|$)(.*)$/);
  const code = match ? `${match[1].toUpperCase()}-${match[2]}` : '';
  const subject = { code, name: match ? match[3].trim() || official.get(code)?.name || code : folder, note: null, docs: [], links: [], cover: null,
    requires: official.get(code)?.requires || '', mentions: official.get(code)?.mentions || null };
  const base = slug(code || folder);
  subject.id = base;
  for (let n = 2; used.has(subject.id); n++) subject.id = `${base}-${n}`;
  used.add(subject.id);
  async function walk(path, type) {
    for (const entry of await entries(path)) {
      const full = join(path, entry.name);
      if (entry.isDirectory()) await walk(full, type || entry.name);
      else if (!entry.isFile()) continue;
      else if (!type && /^recomendaci[oó]n(es)?\.(md|txt)$/i.test(entry.name.normalize('NFC'))) subject.note = await readNote(full);
      else if (!type && /^enlaces?\.txt$/i.test(entry.name)) subject.links = await readLinks(full);
      else if (!type && /^portada\.(jpe?g|png|webp)$/i.test(entry.name)) {
        const target = join('materiales', relative(materials, full));
        await mkdir(dirname(join(out, target)), { recursive: true });
        await cp(full, join(out, target));
        subject.cover = './' + target.split(sep).map(encodeURIComponent).join('/');
      }
      else { const doc = await publish(full, type || 'Otros'); if (doc) subject.docs.push(doc); }
    }
  }
  await walk(dir, null);
  return subject;
}

await rm(out, { recursive: true, force: true });
await cp(join(root, 'site'), out, { recursive: true });
const pdfjs = join(dirname(require.resolve('pdfjs-dist/package.json')), 'legacy', 'build');
await mkdir(join(out, 'assets', 'pdf'), { recursive: true });
for (const f of ['pdf', 'pdf.worker']) await cp(join(pdfjs, f + '.min.mjs'), join(out, 'assets', 'pdf', f + '.js'));
const notices = [];
for (const entry of await entries(join(root, 'anuncios'))) {
  const format = extname(entry.name).toLowerCase(), path = join(root, 'anuncios', entry.name);
  if (!entry.isFile() || format === '.txt') continue;
  if (!['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(format)) { warnings.push(`anuncios/${entry.name}: usa una imagen JPG, PNG o WebP`); continue; }
  if ((await stat(path)).size > LIMIT) { warnings.push(`anuncios/${entry.name}: supera 25 MB`); continue; }
  const [, date = null, name] = basename(entry.name, extname(entry.name)).match(/^(?:(\d{4}-\d{2}-\d{2})[ _-]*)?(.*)$/);
  const text = await readFile(path.slice(0, -format.length) + '.txt', 'utf8').catch(() => '');
  await mkdir(join(out, 'anuncios'), { recursive: true });
  await cp(path, join(out, 'anuncios', entry.name));
  notices.push({ date, title: fileTitle(name) || 'Anuncio', text: text.trim(), image: './anuncios/' + encodeURIComponent(entry.name) });
}
let site = {};
try { site = JSON.parse(await readFile(join(root, 'sitio.json'), 'utf8')); }
catch (error) { warnings.push('sitio.json: ' + error.message); }
const authors = (await readFile(join(root, 'contribuidores.txt'), 'utf8').catch(() => '')).replace(/^\uFEFF/, '').split(/\r?\n/)
  .map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => { const [name, role = ''] = l.split('|').map(x => x.trim()); return { name, role }; });
const semesters = [], used = new Set();
for (const folder of await entries(materials)) {
  if (!folder.isDirectory()) continue;
  const number = semesterNumber(folder.name), subjects = [];
  for (const entry of await entries(join(materials, folder.name)))
    if (entry.isDirectory()) subjects.push(await readSubject(join(materials, folder.name, entry.name), entry.name, used));
  if (number && semesters.some(s => s.number === number)) warnings.push(`${folder.name}: hay otra carpeta para el mismo semestre`);
  semesters.push({ id: number ? `semestre-${number}` : slug(folder.name), number, name: number ? `Semestre ${number}` : folder.name, subjects });
}
semesters.sort((a, b) => (a.number ?? 99) - (b.number ?? 99));
const json = JSON.stringify({ title: site.titulo || '', intro: site.descripcion || '', collab: site.enlaceParaColaborar || '',
  authors, schedules: await readSheets('horarios'), plan: await readSheets('pensum'), notices, semesters }, null, 1).replace(/</g, '\\u003c');
await mkdir(join(out, 'assets'), { recursive: true });
await writeFile(join(out, 'assets', 'catalog.js'), `window.ETN_CATALOG = ${json};\n`);
const all = semesters.flatMap(s => s.subjects);
console.log(`Catálogo: ${semesters.length} semestres, ${all.length} materias, ${all.reduce((n, s) => n + s.docs.length, 0)} documentos.`);
for (const w of warnings) console.warn('POR REVISAR: ' + w);
