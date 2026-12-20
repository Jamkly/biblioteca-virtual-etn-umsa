'use strict';
const $ = id => document.getElementById(id);
const query = $('query'), subjectFilter = $('subjectFilter'), typeFilter = $('typeFilter'), sort = $('sort');
const root = $('documents'), grid = $('subjectGrid');
const catalog = window.ETN_CATALOG;
const normalize = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const compare = (a,b) => a.localeCompare(b,'es',{numeric:true,sensitivity:'base'});
const formatBytes = bytes => bytes >= 1024*1024
  ? (bytes/(1024*1024)).toLocaleString('es',{maximumFractionDigits:1})+' MB'
  : (bytes/1024).toLocaleString('es',{maximumFractionDigits:0})+' KB';
function node(tag, className, text) {
  const el=document.createElement(tag);
  if(className) el.className=className;
  if(text!==undefined) el.textContent=text;
  return el;
}
function option(select, value, name) {
  const el=node('option','',name); el.value=value; select.append(el);
}
function reset() {
  query.value='';subjectFilter.value='';typeFilter.value='';sort.value='name';render();
}
function action(label,url,cls,filename) {
  const a=node('a',cls,label);a.href=url;
  if(filename) a.download=filename;
  else {a.target='_blank';a.rel='noopener noreferrer';}
  return a;
}
function row(doc) {
  const el=node('article','document');
  const main=node('div','doc-main');
  const icon=node('span','doc-icon'+(doc.format==='PDF'?'':' other'),doc.format);icon.setAttribute('aria-hidden','true');
  const desc=node('div','doc-text');
  desc.append(node('strong','',doc.title),node('small','',doc.subject+' · '+doc.type));
  main.append(icon,desc);
  const meta=node('div','doc-meta');
  meta.append(node('span','format',doc.format),node('span','',formatBytes(doc.bytes)));
  const actions=node('div','actions');
  if(['PDF','TXT','PNG','JPG','JPEG','MP4','CSV'].includes(doc.format)){
    const open=action('Ver ↗',doc.url,'');open.setAttribute('aria-label','Ver '+doc.title);actions.append(open);
  }
  const download=action('Descargar ↓',doc.url,'download',doc.filename);
  download.setAttribute('aria-label','Descargar '+doc.title); actions.append(download);
  el.append(main,meta,actions);return el;
}
function render() {
  const terms=normalize(query.value).split(' ').filter(Boolean);
  const results=catalog.documents.filter(d=>{
    const haystack=normalize([d.title,d.subject,d.subjectName,d.type,d.format].join(' '));
    return terms.every(t=>haystack.includes(t)) && (!subjectFilter.value || subjectFilter.value===d.subject) && (!typeFilter.value||typeFilter.value===d.type);
  });
  results.sort((a,b)=>sort.value==='size' ? b.bytes-a.bytes || compare(a.title,b.title) : (sort.value==='reverse'?-1:1)*compare(a.title,b.title));
  root.replaceChildren(...results.map(row));
  $('resultCount').textContent=results.length+' de '+catalog.documents.length+' documentos';
  $('empty').hidden=results.length!==0;
  for(const card of grid.querySelectorAll('.subject-card')) card.setAttribute('aria-pressed',String(card.dataset.code===subjectFilter.value));
}
function showCatalog(){ $('catalogo').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}); }
if(!catalog || !Array.isArray(catalog.documents) || !Array.isArray(catalog.subjects)){
  $('loadError').hidden=false;
  $('searchForm').addEventListener('submit',e=>e.preventDefault());
  for(const control of [query,subjectFilter,typeFilter,sort,$('reset'),$('allSubjects'),...$('searchForm').querySelectorAll('button')]) control.disabled=true;
}else{
  const subjects=[...catalog.subjects].sort((a,b)=>compare(a.code,b.code));
  $('subjectCount').textContent=subjects.length;
  $('documentCount').textContent=catalog.documents.length;
  for(const s of subjects){
    option(subjectFilter,s.code,s.code+' · '+s.name);
    const count=catalog.documents.filter(d=>d.subject===s.code).length;
    const card=node('button','subject-card');card.type='button';card.dataset.code=s.code;card.setAttribute('aria-pressed','false');
    const icon=node('span','subject-icon',s.code.replace(/^[A-Z]+-/,'').slice(0,5));icon.setAttribute('aria-hidden','true');
    const info=node('span','subject-text');info.append(node('strong','',s.code),node('small','',s.name+' · '+count+' '+(count===1?'documento':'documentos')));
    const arrow=node('span','subject-arrow','→');arrow.setAttribute('aria-hidden','true');card.append(icon,info,arrow);
    card.addEventListener('click',()=>{query.value='';typeFilter.value='';subjectFilter.value=s.code;render();showCatalog();});grid.append(card);
  }
  if(!subjects.length) grid.append(node('p','','Todavía no hay materias con material publicado.'));
  for(const type of [...new Set(catalog.documents.map(d=>d.type))].sort(compare)) option(typeFilter,type,type);
  query.addEventListener('input',render);
  $('searchForm').addEventListener('submit',e=>{e.preventDefault();render();showCatalog();});
  for(const control of [subjectFilter,typeFilter,sort]) control.addEventListener('change',render);
  $('reset').addEventListener('click',reset);
  $('emptyReset').addEventListener('click',reset);
  $('allSubjects').addEventListener('click',()=>{reset();showCatalog();});
  render();
}
