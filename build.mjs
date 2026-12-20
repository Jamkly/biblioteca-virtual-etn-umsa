import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, 'dist');
const config = JSON.parse(await readFile(join(root, 'catalog.config.json'), 'utf8'));
const allowed = new Set(['pdf','doc','docx','ppt','pptx','xls','xlsx','zip','rar','7z','txt','png','jpg','jpeg','mp4','csv','odt','ods','odp']);
const documents = [];
const subjectNames = new Map();

async function entries(path) {
  try { return await readdir(path, { withFileTypes: true }); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
}
function title(name) {
  return basename(name,extname(name)).replace(/[_-]+/g,' ').replace(/\s+/g,' ').trim()
    .replace(/\bGuia\b/gi,'Guía');
}
function safeSrc(path) {
  const absolute = resolve(root,path);
  if (absolute === root || !absolute.startsWith(root + sep)) throw Error('Ruta de material no válida: ' + path);
  return absolute;
}
const subjectKey = code => code.trim().toUpperCase();

async function scan(dir, code, name, type) {
  const key = subjectKey(code);
  subjectNames.set(key, name || key);
  for (const entry of await entries(dir)) {
    if (entry.name.startsWith('.')) continue;
    const path = join(dir,entry.name);
    if (entry.isDirectory()) { await scan(path,code,name,type || entry.name); continue; }
    if (!entry.isFile()) continue;
    const format=extname(entry.name).slice(1).toLowerCase();
    if(!allowed.has(format)) continue;
    const source=relative(root,path);
    const destination=join('materiales',source);
    const target=join(out,destination);
    // Pages admite archivos individuales de hasta 25 MiB.
    const bytes=(await stat(path)).size;
    if(bytes > 25*1024*1024) throw Error('Archivo supera 25 MiB; debe migrarse a R2: '+source);
    await mkdir(dirname(target),{recursive:true});
    await cp(path,target);
    documents.push({ id:source.split(sep).join('/'), title:title(entry.name),
      subject:key, subjectName:subjectNames.get(key), type:type || 'Otros recursos',
      format:format.toUpperCase(), bytes, url:'./'+destination.split(sep).map(encodeURIComponent).join('/'),
      filename:entry.name });
  }
}

await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
await cp(join(root,'site'),out,{recursive:true});
for(const source of config.sources) await scan(safeSrc(source.folder),source.code,source.name,source.type);

const materials=safeSrc('material');
for(const entry of await entries(materials)) {
  if(!entry.isDirectory() || entry.name.startsWith('.')) continue;
  const [rawCode,...parts]=entry.name.split(' - ');
  const code=subjectKey(rawCode);
  const name=parts.join(' - ').trim() || subjectNames.get(code) || code;
  // La carpeta de primer nivel representa la materia; sus subcarpetas, el tipo.
  await scan(join(materials,entry.name),code,name,null);
}
for(const d of documents) d.subjectName=subjectNames.get(d.subject);
const catalog={subjects:[...subjectNames].map(([code,name])=>({code,name})).filter(s=>documents.some(d=>d.subject===s.code)),documents};
await writeFile(join(out,'assets','catalog.js'),'window.ETN_CATALOG = '+JSON.stringify(catalog,null,2)+';\n');
console.log('Catálogo generado: '+catalog.subjects.length+' materias, '+documents.length+' documentos.');
