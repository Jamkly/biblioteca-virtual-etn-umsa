import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PDFDocument, StandardFonts, rgb, degrees } = require('pdf-lib');
const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, 'dist');
const config = JSON.parse(await readFile(join(root, 'catalog.config.json'), 'utf8'));
const allowed = new Set(['pdf','doc','docx','ppt','pptx','xls','xlsx','zip','rar','7z','txt','png','jpg','jpeg','mp4','csv','odt','ods','odp']);
const documents = [];
const programs = [];
const clean = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const programFile = name => /^(?:plan de estudios|programa analitico)(?:\s*[-–—]\s*(.+))?$/.exec(clean(basename(name,extname(name))));
const programTracks = {"control":"control","telecomunicaciones":"telecomunicaciones","sistemas de computacion":"sistemas"};
const subjectKey = code => code.trim().toUpperCase().replace(/\s+/g,'-');
const subjects = new Map(config.subjects.map(s=>[subjectKey(s.code),{...s,code:subjectKey(s.code)}]));
if (subjects.size !== config.subjects.length) throw Error('Código de materia duplicado en el pensum');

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

// Marca sobre cada página de la copia publicada; nunca cambia el PDF fuente.
async function stampPDF(input, output) {
  const pdf = await PDFDocument.load(await readFile(input), {updateMetadata:false});
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const ink = rgb(0.09,0.29,0.31);
  for (const page of pdf.getPages()) {
    const {x,y,width,height}=page.getCropBox();
    const rotation=page.getRotation().angle;
    // Geometría centrada: una marca diagonal y una línea secundaria paralela.
    // En páginas rotadas conserva la orientación de lectura de la página.
    const angle=27 + rotation;
    const rad=angle*Math.PI/180, c=Math.cos(rad), s=Math.sin(rad);
    const main='ESTE MATERIAL ES GRATUITO';
    const sub='NO SE COBRA · Si pagaste, solicita la devolución.';
    const span=Math.min(width*.86/Math.max(Math.abs(c),.15),height*.66/Math.max(Math.abs(s),.15));
    const size=Math.min(54, span/bold.widthOfTextAtSize(main,1));
    const subSize=Math.min(size*.48, span/normal.widthOfTextAtSize(sub,1));
    function line(text,font,fontSize,offset,opacity){
      const half=font.widthOfTextAtSize(text,fontSize)/2;
      page.drawText(text,{x:x+width/2-half*c-offset*s,y:y+height/2-half*s+offset*c,
        font,size:fontSize,rotate:degrees(angle),color:ink,opacity});
    }
    line(main,bold,size,size*.17,.18);
    line(sub,normal,subSize,-size*.64,.35);
  }
  await writeFile(output,await pdf.save());
  return pdf.getPageCount();
}

async function scan(dir, code, name, type) {
  const key = subjectKey(code);
  if(!subjects.has(key)) subjects.set(key,{code:key,name:name||key,semester:null});
  for (const entry of await entries(dir)) {
    if (entry.name.startsWith('.')) continue;
    const path = join(dir,entry.name);
    if (entry.isDirectory()) { await scan(path,code,name,type || entry.name); continue; }
    if (!entry.isFile()) continue;
    const format=extname(entry.name).slice(1).toLowerCase();
    if(!allowed.has(format)) continue;
    // Los programas se detectan únicamente en la raíz de cada materia, nunca dentro de las categorías.
    const program=type===null && programFile(entry.name);
    if(program){
      if(format!=='pdf'){console.warn('Programa pendiente de convertir a PDF: '+relative(root,path));continue;}
      const subject=subjects.get(key), suffix=program[1]||'';
      const formatLabel=suffix ? basename(entry.name,extname(entry.name)).split(/\s*[-–—]\s*/).slice(1).join(' - ') : 'Programa general';
      const bytes=(await stat(path)).size;
      if(bytes>25*1024*1024)throw Error('Programa supera 25 MiB: '+relative(root,path));
      const source=relative(root,path);
      const destination=join('materiales',source),target=join(out,destination);
      const pdf=await PDFDocument.load(await readFile(path),{updateMetadata:false});
      await mkdir(dirname(target),{recursive:true});await cp(path,target);
      const item={id:source.split(sep).join('/'),label:formatLabel,filename:entry.name,bytes,pages:pdf.getPageCount(),
        url:'./'+destination.split(sep).map(encodeURIComponent).join('/'),
        track:programTracks[suffix]||null,kind:suffix==='laboratorio'?'lab':'general'};
      (subject.programs??=[]).push(item);programs.push(item);continue;
    }
    const source=relative(root,path);
    const destination=join('materiales',source);
    const target=join(out,destination);
    // Pages admite archivos individuales de hasta 25 MiB.
    if((await stat(path)).size > 25*1024*1024) throw Error('Archivo supera 25 MiB; debe migrarse a R2: '+source);
    await mkdir(dirname(target),{recursive:true});
    let pages=null;
    if(format==='pdf'){
      try { pages=await stampPDF(path,target); }
      catch(error){throw Error('No se pudo marcar el PDF '+source+': '+error.message);}
    } else await cp(path,target);
    const bytes=(await stat(target)).size;
    if(bytes > 25*1024*1024) throw Error('Archivo publicado supera 25 MiB; debe migrarse a R2: '+source);
    const subject=subjects.get(key);
    documents.push({id:source.split(sep).join('/'),title:title(entry.name),
      subject:key,subjectName:subject.name,semester:subject.semester,type:type||'Otros recursos',
      format:format.toUpperCase(),bytes,pages,url:'./'+destination.split(sep).map(encodeURIComponent).join('/'),
      filename:entry.name});
  }
}

await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
await cp(join(root,'site'),out,{recursive:true});
// Motor PDF.js (versión ESM, empaquetado sin bundler adicional).
const pdfRoot=join(dirname(require.resolve('pdfjs-dist/package.json')),'legacy','build');
await mkdir(join(out,'assets','pdf'),{recursive:true});
await cp(join(pdfRoot,'pdf.min.mjs'),join(out,'assets','pdf','pdf.js'));
await cp(join(pdfRoot,'pdf.worker.min.mjs'),join(out,'assets','pdf','pdf.worker.js'));
// Publicar el horario adjunto sin modificarlo cuando esté en la carpeta de entrada.
const scheduleDir=join(root,'horarios');
if((await entries(scheduleDir)).length)await cp(scheduleDir,join(out,'horarios'),{recursive:true});
for(const source of config.sources) await scan(safeSrc(source.folder),source.code,source.name,source.type);

const materials=safeSrc('material');
for(const entry of await entries(materials)) {
  if(!entry.isDirectory() || entry.name.startsWith('.')) continue;
  const [rawCode,...parts]=entry.name.split(' - ');
  const code=subjectKey(rawCode);
  const name=subjects.get(code)?.name || parts.join(' - ').trim() || code;
  await scan(join(materials,entry.name),code,name,null);
}
for(const subject of subjects.values()) (subject.programs??=[]).sort((a,b)=>Number(a.kind==='lab')-Number(b.kind==='lab')||a.label.localeCompare(b.label,'es'));
const catalog={plan:config.plan,mentions:config.mentions,subjects:[...subjects.values()],documents};
await writeFile(join(out,'assets','catalog.js'),'window.ETN_CATALOG = '+JSON.stringify(catalog,null,2)+';\n');
console.log('Catálogo generado: '+catalog.subjects.length+' materias, '+documents.length+' documentos, '+programs.length+' programas analíticos en '+catalog.subjects.filter(s=>s.programs.length).length+' materias.');
// Datos mínimos para las herramientas, sin descargar el catálogo completo de documentos.
await mkdir(join(out,'herramientas','datos'),{recursive:true});
await writeFile(join(out,'herramientas','datos','materias.json'),JSON.stringify({
  mentions:catalog.mentions,
  subjects:catalog.subjects.filter(s=>s.semester).map(({code,name,semester,mentions,names,practiceHours,programs})=>({code,name,semester,mentions,names,practiceHours,hasProgram:programs.length>0}))
}));
