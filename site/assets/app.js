'use strict';
const $ = id => document.getElementById(id);
const query = $('query'), subjectFilter = $('subjectFilter'), typeFilter = $('typeFilter'), sort = $('sort');
const root = $('documents'), grid = $('subjectGrid'), semesterGrid = $('semesterGrid'), availableOnly=$('availableOnly');
const catalog = window.ETN_CATALOG;
const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const compare = (a,b) => a.localeCompare(b,'es',{numeric:true,sensitivity:'base'});
const formatBytes = bytes => bytes >= 1024*1024
  ? (bytes/(1024*1024)).toLocaleString('es',{maximumFractionDigits:1})+' MB'
  : Math.max(1,Math.round(bytes/1024)).toLocaleString('es')+' KB';
const hoverCapable = matchMedia('(hover: hover) and (pointer: fine)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let semester = '', mention = '', subjects=[], counts=new Map(), subjectByCode=new Map();
const mentionFilter=$('mentionFilter'),menuMention=$('menuMention');
const mentionNames=catalog?.mentions||{control:'Control',telecomunicaciones:'Telecomunicaciones',sistemas:'Sistemas de Computación'};
const shortMention={control:'Control',telecomunicaciones:'Telecom.',sistemas:'Computación'};
const validMention=value=>Object.hasOwn(mentionNames,value)?value:'';
const currentURL=()=>new URL(location.href);
mention=validMention(currentURL().searchParams.get('mencion'));
function semestersFor(s,track=mention){
  if(!s)return [];
  if(!s.mentions)return Number.isInteger(s.semester)?[s.semester]:[];
  return track?(Number.isInteger(s.mentions[track])?[s.mentions[track]]:[]):[...new Set(Object.values(s.mentions))].sort((a,b)=>a-b);
}
function belongsToMention(s,track=mention){return !!s&&(!s.mentions||semestersFor(s,track).length>0);}
function matchesSemester(s,value=semester,track=mention){return belongsToMention(s,track)&&(!value||semestersFor(s,track).includes(Number(value)));}
function subjectName(s,track=mention){return s.names?.[track]||s.name;}
function semesterLabel(s,value=semester,track=mention){
  const ns=semestersFor(s,track);
  return value&&ns.includes(Number(value))?'Semestre '+value:ns.length?'Semestre '+ns.join(' / '):'Otras materias';
}
function subjectMentionLabel(s){
  if(mention||!s.mentions)return '';
  const ns=semestersFor(s,'');
  return Object.entries(s.mentions).map(([track,n])=>shortMention[track]+(ns.length>1?' · '+n+'.º':'')).join(' / ');
}
function syncMentionControls(){
  mentionFilter.value=menuMention.value=mention;
  $('planName').textContent=mention?'Plan de estudios · '+mentionNames[mention]:'Plan de estudios · Todas las menciones';
}
function notifySemester(){window.dispatchEvent(new CustomEvent('etn:semester-change',{detail:{semester,mention}}));}
const docNodes=new Map();
let subjectListKey=null, currentCatalogHeading='', semesterValues=[], menuSemester='';
let view='grid';
let paused=false, effects='full', theme='dark';
let routeTimer=0, routeEnd=0, routeAnimation=null, routeAction=null, navigating=false;
const running=new Set();
const counters=new Map();
try{
  paused=localStorage.getItem('etn-motion')==='paused';
  const storedView=localStorage.getItem('etn-view');
  if(['grid','list','compact'].includes(storedView))view=storedView;
  if(localStorage.getItem('etn-effects')==='subtle')effects='subtle';
  const storedTheme=localStorage.getItem('etn-theme');
  if(['light','dark','violet','pcb','amber'].includes(storedTheme))theme=storedTheme;
}catch{}
const canAnimate=()=>!paused&&!reducedMotion.matches;
const immersive=()=>canAnimate()&&effects==='full';
const save=(key,value)=>{try{localStorage.setItem(key,value);}catch{}};
function syncAppearance(){
  document.documentElement.dataset.theme=theme;
  document.documentElement.dataset.effects=effects;
  document.querySelector('meta[name=theme-color]').content={light:'#10263e',dark:'#101a28',violet:'#170f25',pcb:'#0d2118',amber:'#231a12'}[theme];
  for(const b of document.querySelectorAll('[data-theme-choice]'))b.setAttribute('aria-pressed',String(b.dataset.themeChoice===theme));
  for(const b of document.querySelectorAll('[data-view-choice]'))b.setAttribute('aria-pressed',String(b.dataset.viewChoice===view));
  for(const b of document.querySelectorAll('[data-effect-choice]')){
    b.setAttribute('aria-pressed',String(b.dataset.effectChoice===(!canAnimate()?'off':effects)));
    b.disabled=reducedMotion.matches&&b.dataset.effectChoice!=='off';
  }
  $('settingsMotionNote').textContent=reducedMotion.matches?'Tu sistema solicita movimiento reducido. Se respeta esta preferencia.':'Activa o reduce los efectos de navegación y encendido.';
}
function finishRoute(execute=true){
  clearTimeout(routeTimer);clearTimeout(routeEnd);
  if(routeAnimation){routeAnimation.cancel();routeAnimation=null;}
  const action=routeAction;routeAction=null;
  $('routeCurtain').hidden=true;
  if(execute&&action)action();
}
function runRoute(label,action){
  if(routeAction||!$('routeCurtain').hidden)finishRoute(false);
  if(!immersive()){action();return;}
  const screen=$('routeCurtain');
  $('routeLabel').textContent=label;
  routeAction=action;screen.hidden=false;
  routeAnimation=animate(screen,[
    {clipPath:'inset(100% 0 0 0)',offset:0},
    {clipPath:'inset(0)',offset:.37},
    {clipPath:'inset(0)',offset:.52},
    {clipPath:'inset(0 0 100% 0)',offset:1}
  ],{duration:660,easing:'cubic-bezier(.7,0,.22,1)',fill:'both'});
  if(!routeAnimation){finishRoute();return;}
  routeTimer=setTimeout(()=>{
    const next=routeAction;routeAction=null;navigating=true;
    try{if(next)next();}finally{navigating=false;}
  },280);
  routeEnd=setTimeout(()=>finishRoute(),690);
}
function startBoot(){
  if(!immersive()||(location.hash&&location.hash!=='#inicio')||new URL(location.href).searchParams.has('materia'))return;
  const boot=$('bootScreen');
  document.documentElement.classList.add('booting');boot.hidden=false;
  setTimeout(()=>{boot.hidden=true;},1320);
  setTimeout(()=>document.documentElement.classList.remove('booting'),1950);
}

function animate(el,frames,options){
  if(!canAnimate()||typeof el.animate!=='function')return;
  const a=el.animate(frames,options);running.add(a);
  a.onfinish=a.oncancel=()=>running.delete(a);
  return a;
}
function syncMotion(){
  const off=!canAnimate();
  document.documentElement.classList.toggle('motion-off',off);
  const button=$('motionToggle');
  button.disabled=reducedMotion.matches;
  button.setAttribute('aria-pressed',String(off));
  const title=reducedMotion.matches?'Movimiento reducido según tu sistema':(off?'Activar animaciones':'Pausar animaciones');
  button.title=title;button.setAttribute('aria-label',title);
  if(off){
    finishRoute();$('bootScreen').hidden=true;document.documentElement.classList.remove('booting');
    for(const a of running)a.cancel();
    running.clear();
    for(const [el,handle] of counters){cancelAnimationFrame(handle);el.textContent=el.dataset.target;}
    counters.clear();
    document.querySelector('.hero').style.removeProperty('--hero-x');
    document.querySelector('.hero').style.removeProperty('--hero-y');
    document.querySelector('.hero').style.removeProperty('--hero-dx');
    document.querySelector('.hero').style.removeProperty('--hero-dy');
  }
  syncAppearance();
}
$('motionToggle').addEventListener('click',()=>{
  paused=!paused;try{localStorage.setItem('etn-motion',paused?'paused':'active');}catch{}
  syncMotion();
});
reducedMotion.addEventListener('change',syncMotion);
syncMotion();startBoot();
const routeAliases={recursos:'inicio',explorar:'materias','mi-horario':'horarios','pensum-interactivo':'pensum'};
const routeLabels={inicio:'Inicio',materias:'Semestres',catalogo:'Documentos',horarios:'Horarios',pensum:'Pensum',colabora:'Colaborar'};
function pageFor(hash=location.hash){
  const key=hash.slice(1),page=routeAliases[key]||key;
  return Object.hasOwn(routeLabels,page)?page:(currentURL().searchParams.has('materia')?'catalogo':'inicio');
}
function mountTool(page){
  const frame=page==='horarios'?$('scheduleTool'):page==='pensum'?$('pensumTool'):null;
  if(!frame)return;
  const params=currentURL().searchParams,code=page==='horarios'?params.get('planificar'):null;
  if(!frame.getAttribute('src')||(code&&frame.dataset.subject!==code)){
    const url=new URL(frame.dataset.src,location.origin);
    if(code){url.searchParams.set('materia',code);if(params.has('mencion'))url.searchParams.set('mencion',params.get('mencion'));frame.dataset.subject=code;}
    frame.src=url.href;
  }
}
function syncNavigation(){
  const page=pageFor();
  document.documentElement.dataset.page=page;
  for(const el of document.querySelectorAll('[data-route]'))el.hidden=el.dataset.route!==page;
  $('explorar').hidden=!['materias','catalogo'].includes(page);
  for(const link of document.querySelectorAll('nav a')){
    if(link.getAttribute('href')==='#'+page)link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
  mountTool(page);
}
function scrollRoute(hash=location.hash){
  const key=hash.slice(1);
  if(Object.hasOwn(routeAliases,key)&&key!=='explorar')document.getElementById(key)?.scrollIntoView({behavior:'instant',block:'start'});
  else window.scrollTo({top:0,behavior:'instant'});
}
function goRoute(hash,{replace=false}={}){
  const url=currentURL(),page=pageFor(hash);
  url.hash=hash;
  if(page!=='catalogo'){url.searchParams.delete('materia');url.searchParams.delete('semestre');}
  if(page!=='horarios')url.searchParams.delete('planificar');
  if(url.href!==location.href)history[replace?'replaceState':'pushState'](null,'',url);
  syncNavigation();scrollRoute(hash);
}
window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.data?.type!=='etn-tool-height')return;
  const frame=[$('scheduleTool'),$('pensumTool')].find(f=>f.contentWindow===event.source);
  const h=Number(event.data.height);
  if(frame&&Number.isFinite(h)&&h>0)frame.style.height=Math.min(25000,Math.max(250,Math.ceil(h)))+'px';
});
window.addEventListener('hashchange',()=>{syncNavigation();scrollRoute()});syncNavigation();
if(Object.hasOwn(routeAliases,location.hash.slice(1)))requestAnimationFrame(()=>scrollRoute());

function countUp(el,target){
  el.dataset.target=target;el.textContent=target;
  if(!canAnimate()||target===0)return;
  const start=performance.now();
  const tick=now=>{
    const t=Math.min(1,(now-start)/660);
    el.textContent=Math.round(target*(1-Math.pow(1-t,3)));
    if(t<1&&canAnimate())counters.set(el,requestAnimationFrame(tick));
    else{el.textContent=target;counters.delete(el);}
  };
  counters.set(el,requestAnimationFrame(tick));
}
function visibleRect(el){
  const box=el.getBoundingClientRect();
  return box.bottom>0&&box.top<innerHeight&&box.width>0&&box.height>0;
}
function positions(){
  const rects=new Map();
  if(canAnimate())for(const el of root.children){
    const previous=el.getAnimations?.().filter(a=>running.has(a))||[];
    previous.forEach(a=>a.cancel());
    if(visibleRect(el))rects.set(el.dataset.id,el.getBoundingClientRect());
  }
  return rects;
}
function animateLayout(before){
  if(!canAnimate())return;
  let order=0;
  for(const el of root.children){
    if(!visibleRect(el))continue;
    const end=el.getBoundingClientRect(),start=before.get(el.dataset.id);
    if(start){
      const dx=start.left-end.left,dy=start.top-end.top;
      if(Math.abs(dx)+Math.abs(dy)>1){
        animate(el,[{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'translate(0,0)'}],
          {duration:380,easing:'cubic-bezier(.22,1,.36,1)'});
      }else if(Math.abs(start.width-end.width)>4||Math.abs(start.height-end.height)>4){
        animate(el,[{opacity:.65},{opacity:1}],{duration:270,easing:'ease-out'});
      }
    }else animate(el,[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],
      {duration:340,delay:Math.min(order++*45,150),easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'});
  }
}
function setView(next){
  if(view===next&&root.dataset.view===next)return;
  const before=positions();closePreview();
  view=next;root.dataset.view=view;
  $('gridView').setAttribute('aria-pressed',String(view==='grid'));
  $('listView').setAttribute('aria-pressed',String(view==='list'));
  $('compactView').setAttribute('aria-pressed',String(view==='compact'));syncAppearance();
  try{localStorage.setItem('etn-view',view);}catch{}
  animateLayout(before);
}
$('gridView').addEventListener('click',()=>setView('grid'));
$('listView').addEventListener('click',()=>setView('list'));
$('compactView').addEventListener('click',()=>setView('compact'));
root.dataset.view=view;
$('gridView').setAttribute('aria-pressed',String(view==='grid'));
$('listView').setAttribute('aria-pressed',String(view==='list'));
$('compactView').setAttribute('aria-pressed',String(view==='compact'));
// Los efectos del puntero se limitan a equipos con ratón y movimiento permitido.
const hero=document.querySelector('.hero');
hero.addEventListener('pointermove',event=>{
  if(!hoverCapable.matches||!immersive())return;
  const b=hero.getBoundingClientRect(),x=(event.clientX-b.left)/b.width,y=(event.clientY-b.top)/b.height;
  hero.style.setProperty('--hero-x',(x*100)+'%');hero.style.setProperty('--hero-y',(y*100)+'%');
  hero.style.setProperty('--hero-dx',((x-.5)*-18)+'px');hero.style.setProperty('--hero-dy',((y-.5)*-10)+'px');
},{passive:true});
hero.addEventListener('pointerleave',()=>{
  hero.style.removeProperty('--hero-x');hero.style.removeProperty('--hero-y');
  hero.style.removeProperty('--hero-dx');hero.style.removeProperty('--hero-dy');
});
if('IntersectionObserver' in window){
  const ambient=new IntersectionObserver(entries=>{
    for(const entry of entries)entry.target.classList.toggle('motion-dormant',!entry.isIntersecting);
  });
  ambient.observe(hero);
  const reveal=new IntersectionObserver(items=>{
    for(const entry of items)if(entry.isIntersecting){
      if(canAnimate())entry.target.classList.add('reveal-once');
      reveal.unobserve(entry.target);
    }
  },{threshold:.09});
  for(const el of document.querySelectorAll('.resources,.section-heading,.semester-grid,.catalog,.collab'))reveal.observe(el);
}
let previewTimer=null, closeTimer=null, currentPreview=null, pinned=false, prevTrigger=null;
const preview=$('quickPreview'), frame=$('previewFrame');

function node(tag, className, text) {
  const el=document.createElement(tag);
  if(className) el.className=className;
  if(text!==undefined) el.textContent=text;
  return el;
}
function option(select, value, name) {
  const el=node('option','',name); el.value=value; select.append(el);
}
function action(label,url,cls,filename) {
  const a=node('a',cls,label);a.href=url;
  if(filename) a.download=filename;
  else {a.target='_blank';a.rel='noopener noreferrer';}
  return a;
}
function scrollToCatalog(focus=false){
  if(pageFor()!=='catalogo')goRoute('#catalogo');
  else window.scrollTo({top:0,behavior:'instant'});
  if(focus)$('catalog-title').focus({preventScroll:true});
}
function scrollToSubjects(){goRoute('#materias');}
const menu=$('semesterMenu'),menuToggle=$('semesterMenuToggle');
function setMenu(open,focus=false){
  if(open&&!subjects.length)return;
  menu.hidden=!open;menuToggle.setAttribute('aria-expanded',String(open));
  if(open){
    menuSemester=semester||menuSemester||String(semesterValues[0]||'');
    renderMenu();
  }else if(focus)menuToggle.focus();
}
menuToggle.addEventListener('click',()=>setMenu(menu.hidden));
document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!menuToggle.contains(e.target))setMenu(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){e.preventDefault();setMenu(false,true);}});
for(const a of document.querySelectorAll('a[href^="#"]')){
  a.addEventListener('click',e=>{
    setMenu(false);
    const hash=a.getAttribute('href');
    if(!hash?.startsWith('#')||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
    const target=document.getElementById(hash.slice(1));if(!target)return;
    e.preventDefault();
    const labels={'#inicio':'Inicio','#catalogo':'Documentos','#materias':'Semestres','#recursos':'Recursos','#pensum':'Plan de estudios','#colabora':'Colaborar','#horarios':'Horarios'};
    runRoute(labels[hash]||'Biblioteca ETN',()=>{
      closePreview();goRoute(hash);
      if(hash==='#catalogo')$('catalog-title').focus({preventScroll:true});
    });
  });
}
function subjectURL(code,selectedSemester=semester){
  const url=currentURL();
  url.searchParams.delete('planificar');
  if(mention)url.searchParams.set('mencion',mention);else url.searchParams.delete('mencion');
  if(code){
    url.searchParams.set('materia',code);
    const s=subjectByCode.get(code);
    if(semestersFor(s).includes(Number(selectedSemester)))url.searchParams.set('semestre',selectedSemester);
    else url.searchParams.delete('semestre');
    url.hash='catalogo';
  }else{
    url.searchParams.delete('materia');url.searchParams.delete('semestre');
  }
  return url;
}
function updateSubjectURL(code,push=false){
  const url=subjectURL(code);
  if(url.href!==location.href)history[push?'pushState':'replaceState'](null,'',url);
  syncNavigation();
}
function renderMenu(){
  const list=$('menuSemesterGrid');
  if(!list.children.length){
    for(const n of semesterValues){
      const button=node('button','',String(n));button.type='button';button.dataset.semester=String(n);
      button.setAttribute('aria-label','Semestre '+n);
      button.addEventListener('click',()=>{menuSemester=String(n);renderMenu();});list.append(button);
    }
  }
  for(const button of list.children)button.setAttribute('aria-pressed',String(button.dataset.semester===menuSemester));
  menuMention.value=mention;
  $('menuTitle').textContent='Materias · Semestre '+menuSemester+(Number(menuSemester)>6&&mention?' · '+mentionNames[mention]:'');
  const links=subjects.filter(s=>matchesSemester(s,menuSemester)).map((s,i)=>{
    const a=node('a','');a.href=subjectURL(s.code,menuSemester).href;
    const label=node('span','');label.append(node('strong','',s.code),node('small','',subjectName(s)));
    const n=counts.get(s.code)||0;a.append(label,node('i','',hasProgram(s)&&n===0?'Programa':n+' '+(n===1?'recurso':'recursos')));
    a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();setMenu(false);runRoute(s.code,()=>openSubject(s.code,true,true,menuSemester));});return a;
  });
  $('menuSubjects').replaceChildren(...links);
  links.forEach((link,i)=>animate(link,[{opacity:.2,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:280,delay:Math.min(i*35,160),easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'}));
}
$('menuExplore').addEventListener('click',()=>{const selected=menuSemester;setMenu(false);runRoute('Semestre '+selected,()=>{chooseSemester(selected);scrollToSubjects();});});
function openSubject(code,push=false,scroll=true,requestedSemester=semester){
  const s=subjectByCode.get(code);if(!s)return;
  if(!belongsToMention(s)){mention='';syncMentionControls();renderSemesterGrid();}
  const ns=semestersFor(s);
  semester=ns.includes(Number(requestedSemester))?String(requestedSemester):String(ns[0]||'');
  query.value='';availableOnly.checked=false;typeFilter.value='';renderSubjectOptions();subjectFilter.value=s.code;
  updateSubjectURL(s.code,push);render();notifySemester();
  if(scroll)scrollToCatalog(true);
}
window.addEventListener('popstate',()=>{
  const url=currentURL(),code=url.searchParams.get('materia'),next=validMention(url.searchParams.get('mencion'));
  if(next!==mention){mention=next;syncMentionControls();renderSemesterGrid();}
  if(pageFor()==='catalogo'){
    if(subjectByCode.has(code))openSubject(code,false,false,url.searchParams.get('semestre'));
    else{reset(false);notifySemester();}
  }
  syncNavigation();scrollRoute();
});
$('shareSubject').addEventListener('click',async()=>{
  const code=subjectFilter.value;if(!code)return;
  try{
    await navigator.clipboard.writeText(subjectURL(code).href);
    $('shareSubject').textContent='Enlace copiado ✓';
  }catch{$('shareSubject').textContent='Copia la URL del navegador';}
  setTimeout(()=>$('shareSubject').textContent='Copiar enlace ↗',1800);
});
let scrollFrame=0;
function syncProgress(){
  const max=document.documentElement.scrollHeight-innerHeight;
  document.documentElement.style.setProperty('--reading-progress',max>0?Math.min(1,Math.max(0,scrollY/max)):0);
  scrollFrame=0;
}
window.addEventListener('scroll',()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(syncProgress);},{passive:true});
window.addEventListener('resize',syncProgress);syncProgress();

function clearTimers(){clearTimeout(previewTimer);clearTimeout(closeTimer);previewTimer=null;closeTimer=null;}
function closePreview(restoreFocus=false){
  clearTimers();
  if(currentPreview){currentPreview.row.classList.remove('preview-active');currentPreview.button.setAttribute('aria-expanded','false');}
  const previous=prevTrigger;
  preview.hidden=true;frame.removeAttribute('src');currentPreview=null;pinned=false;prevTrigger=null;
  if(restoreFocus&&previous?.isConnected)previous.focus();
}
function positionPreview(anchor) {
  if(preview.hidden||!anchor?.isConnected)return;
  const box=anchor.getBoundingClientRect(), width=preview.offsetWidth, height=preview.offsetHeight;
  const margin=12;
  let left=box.right-width, top=box.bottom+8;
  // Colocar al lado solo cuando cabe; en caso contrario, encima o debajo de la fila.
  if(box.left-width-12>=margin){left=box.left-width-12;top=box.top;}
  else if(box.right+width+12<=innerWidth-margin){left=box.right+12;top=box.top;}
  else if(box.bottom+height+8>innerHeight-margin)top=box.top-height-8;
  preview.style.left=Math.max(margin,Math.min(left,innerWidth-width-margin))+'px';
  preview.style.top=Math.max(margin,Math.min(top,innerHeight-height-margin))+'px';
}
function showPreview(doc,row,button,explicit=false){
  clearTimers();
  if(currentPreview?.doc.id===doc.id&&!preview.hidden){
    if(explicit){pinned=true;prevTrigger=button;$('previewClose').focus();}
    positionPreview(row);return;
  }
  if(pinned&&!explicit)return;
  closePreview();
  currentPreview={doc,row,button};pinned=explicit;prevTrigger=button;
  $('previewTitle').textContent=doc.title;
  $('previewOpen').href=doc.url;
  $('previewDownload').href=doc.url;$('previewDownload').download=doc.filename;
  frame.src=doc.url+'#page=1&view=FitH&toolbar=0&navpanes=0&scrollbar=0';
  preview.hidden=false;row.classList.add('preview-active');button.setAttribute('aria-expanded','true');
  positionPreview(row);
  if(explicit)$('previewClose').focus();
}
function schedulePreview(doc,row,button){
  if(!hoverCapable.matches||pinned)return;
  clearTimers();previewTimer=setTimeout(()=>showPreview(doc,row,button),300);
}
function scheduleClose(){
  clearTimeout(previewTimer);
  if(!pinned){clearTimeout(closeTimer);closeTimer=setTimeout(()=>closePreview(),230);}
}
preview.addEventListener('mouseenter',()=>clearTimeout(closeTimer));
preview.addEventListener('mouseleave',scheduleClose);
$('previewClose').addEventListener('click',()=>closePreview(pinned));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!preview.hidden){e.preventDefault();closePreview(pinned);}});
document.addEventListener('pointerdown',e=>{if(!preview.hidden&&!preview.contains(e.target)&&!currentPreview?.row.contains(e.target))closePreview();});
window.addEventListener('resize',()=>positionPreview(currentPreview?.row));
window.addEventListener('scroll',()=>{if(currentPreview){if(pinned)positionPreview(currentPreview.row);else closePreview();}},{passive:true});

function row(doc) {
  const el=node('article','document');el.dataset.id=doc.id;
  const art=node('div','doc-art');art.setAttribute('aria-hidden','true');
  const stack=node('div','doc-art-stack'),paper=node('div','doc-paper');
  paper.append(node('strong','',doc.format));stack.append(paper);
  art.append(node('span','doc-art-code',doc.subject),stack);
  el.addEventListener('pointermove',event=>{
    if(!hoverCapable.matches||!immersive())return;
    const box=art.getBoundingClientRect();
    if(!box.width||!box.height)return;
    art.style.setProperty('--card-x',Math.max(0,Math.min(100,(event.clientX-box.left)/box.width*100))+'%');
    art.style.setProperty('--card-y',Math.max(0,Math.min(100,(event.clientY-box.top)/box.height*100))+'%');
  },{passive:true});
  el.addEventListener('pointerleave',()=>{art.style.removeProperty('--card-x');art.style.removeProperty('--card-y');});
  const main=node('div','doc-main');
  const icon=node('span','doc-icon'+(doc.format==='PDF'?'':' other'),doc.format);icon.setAttribute('aria-hidden','true');
  const desc=node('div','doc-text');
  desc.append(node('strong','',doc.title),node('small','',doc.subject+' · '+doc.type));
  const details=node('div','doc-details');details.append(node('span','',doc.format),node('span','',formatBytes(doc.bytes)));
  if(doc.pages)details.append(node('span','',doc.pages+' '+(doc.pages===1?'página':'páginas')));
  desc.append(details);main.append(icon,desc);
  const actions=node('div','actions');
  if(doc.format==='PDF'){
    const quick=node('button','secondary','◉ Vista rápida');quick.type='button';quick.setAttribute('aria-expanded','false');quick.setAttribute('aria-controls','quickPreview');quick.setAttribute('aria-label','Vista rápida de '+doc.title);
    quick.addEventListener('click',()=>{if(pinned&&currentPreview?.doc.id===doc.id)closePreview(true);else showPreview(doc,el,quick,true);});
    el.addEventListener('mouseenter',()=>schedulePreview(doc,el,quick));
    el.addEventListener('mouseleave',scheduleClose);
    actions.append(quick);
  }else if(['TXT','PNG','JPG','JPEG','MP4','CSV'].includes(doc.format)){
    const open=action('Ver ↗',doc.url,'secondary');open.setAttribute('aria-label','Ver '+doc.title);actions.append(open);
  }
  const download=action('Descargar ↓',doc.url,'download',doc.filename);
  download.setAttribute('aria-label','Descargar '+doc.title);actions.append(download);
  el.append(art,main,actions);return el;
}
function matches(value,terms){
  const text=normalize(value), compact=text.replace(/ /g,'');
  return terms.every(term=>text.includes(term)||compact.includes(term));
}
function docMatches(doc,terms){return matches([doc.title,doc.subject,doc.subjectName,doc.type,doc.format].join(' '),terms);}
const hasProgram=s=>!!s?.programs?.length;
const programAvailability=s=>!hasProgram(s)?'Programa pendiente':s.programs.every(p=>p.kind==='lab')?'Solo programa de laboratorio':'Programa disponible';
const subjectAvailable=s=>(counts.get(s.code)||0)>0||hasProgram(s);
function subjectMatches(s,terms){
  return matches([s.code,s.name,...Object.values(s.names||{})].join(' '),terms)||catalog.documents.some(d=>d.subject===s.code&&docMatches(d,terms))||(hasProgram(s)&&matches([s.code,s.name,'programa analítico','plan de estudios',...s.programs.map(p=>p.label)].join(' '),terms));
}
function semesterMatches(s){return matchesSemester(s);}
function docInScope(d){return semesterMatches(subjectByCode.get(d.subject));}
function renderSubjectOptions(){
  const selected=subjectFilter.value;
  subjectFilter.replaceChildren();option(subjectFilter,'','Todas las materias');
  for(const s of subjects.filter(semesterMatches))option(subjectFilter,s.code,s.code+' · '+subjectName(s));
  if([...subjectFilter.options].some(o=>o.value===selected))subjectFilter.value=selected;
}
function renderSubjects(terms){
  const filtered=subjects.filter(s=>semesterMatches(s)&&(!availableOnly.checked||subjectAvailable(s))&&subjectMatches(s,terms));
  const key=JSON.stringify([mention,semester,terms,availableOnly.checked]);
  $('subjectMatches').textContent=filtered.length+' / '+subjects.filter(semesterMatches).length;
  $('subjectListTitle').textContent=semester?'Materias del semestre '+semester:(availableOnly.checked?'Materias con recursos':(terms.length?'Materias encontradas':'Todas las materias'));
  for(const button of semesterGrid.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.semester===semester));
  if(subjectListKey===key){
    for(const card of grid.querySelectorAll('.subject-card'))card.setAttribute('aria-pressed',String(subjectFilter.value===card.dataset.code));
    return;
  }
  subjectListKey=key;
  const focusedSubject=grid.contains(document.activeElement)?document.activeElement.dataset.code:null;
  const sections=new Map();
  if(!semester&&!terms.length&&!availableOnly.checked){
    const active=filtered.filter(s=>counts.get(s.code)>0);
    if(active.length)sections.set('Con material',active);
    for(const s of filtered.filter(s=>!counts.get(s.code))){
      const label=semesterLabel(s);
      if(!sections.has(label))sections.set(label,[]);
      sections.get(label).push(s);
    }
  }else{
    for(const s of filtered){
      const label=semesterLabel(s);
      if(!sections.has(label))sections.set(label,[]);
      sections.get(label).push(s);
    }
  }
  const fragment=document.createDocumentFragment();
  for(const [label,items] of sections){
    fragment.append(node('div','subject-heading',label));
    for(const s of items){
      const count=counts.get(s.code)||0;
      const card=node('button','subject-card');card.type='button';card.dataset.code=s.code;
      const art=node('canvas','subject-art');art.dataset.artCode=s.code;art.setAttribute('aria-hidden','true');
      card.setAttribute('aria-pressed',String(subjectFilter.value===s.code));
      card.title=subjectName(s)+' · '+count+' '+(count===1?'documento':'documentos')+' · '+programAvailability(s);
      const text=node('span','subject-text');text.append(node('strong','',s.code),node('small','',subjectName(s)));
      const mentionLabel=subjectMentionLabel(s);if(mentionLabel)text.append(node('span','subject-mention',mentionLabel));
      text.append(node('span','subject-program'+(hasProgram(s)?' ready':''),programAvailability(s)));
      const countNode=node('span','subject-count'+(count?' has-docs':''),String(count));countNode.setAttribute('aria-label',count+' recursos');
      const arrow=node('span','subject-arrow','↗');arrow.setAttribute('aria-hidden','true');
      card.append(art,text,countNode,arrow);
      card.addEventListener('click',()=>runRoute(s.code,()=>openSubject(s.code,true)));
      fragment.append(card);
    }
  }
  if(!filtered.length)fragment.append(node('p','subject-empty','No hay materias que coincidan con los filtros.'));
  grid.replaceChildren(fragment);grid.scrollTop=0;
  window.dispatchEvent(new CustomEvent('etn:subjects-rendered'));
  if(focusedSubject){
    const replacement=[...grid.querySelectorAll('.subject-card')].find(card=>card.dataset.code===focusedSubject);
    if(replacement)replacement.focus({preventScroll:true});
  }
  if(canAnimate()){
    let i=0;
    for(const card of grid.querySelectorAll('.subject-card')){
      if(card.offsetTop>grid.clientHeight+grid.offsetTop+80&&i>8)break;
      if(i>=10)break;
      animate(card,[{opacity:.15,transform:'translateX(-7px)'},{opacity:1,transform:'translateX(0)'}],
        {duration:280,delay:i++*25,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'});
    }
  }
}
const standardCategories=s=>['Libros','Apuntes','Exámenes',...(!s||s.practiceHours>0?['Laboratorio']:[])];
function updateTypes(selected){
  const types=[...new Set([...standardCategories(selected),...catalog.documents.filter(d=>!selected||d.subject===selected.code).map(d=>d.type)])];
  const key=JSON.stringify(types);
  if(typeFilter.dataset.key===key)return;
  const old=typeFilter.value;
  typeFilter.dataset.key=key;typeFilter.replaceChildren();option(typeFilter,'','Todos los tipos');
  for(const type of types)option(typeFilter,type,type);
  if(types.includes(old))typeFilter.value=old;
}
function renderCategories(selected,baseDocs){
  const wrap=$('subjectCategories');wrap.hidden=!selected;if(!selected)return;
  const categories=standardCategories(selected);
  // No ocultar tipos históricos u otros recursos si existen en una materia.
  for(const d of baseDocs)if(!categories.includes(d.type))categories.push(d.type);
  const items=categories,key=JSON.stringify([selected.code,items,baseDocs.map(d=>d.id)]);
  if(wrap.dataset.key!==key){
    wrap.dataset.key=key;
    wrap.replaceChildren(...items.map(type=>{
      const b=node('button','category-card');b.type='button';b.dataset.type=type;
      const amount=type?baseDocs.filter(d=>d.type===type).length:baseDocs.length;
      const icon=node('span','category-icon',type==='Libros'?'▤':type==='Apuntes'?'▧':type==='Exámenes'?'✓':type==='Laboratorio'?'⚗':'▦');icon.setAttribute('aria-hidden','true');
      const label=node('span','category-label');label.append(node('strong','',type||'Todos'),node('small','',amount+' '+(amount===1?'archivo':'archivos')));
      b.append(icon,label);b.addEventListener('click',()=>{typeFilter.value=typeFilter.value===type?'':type;render();});
      return b;
    }));
  }
  for(const b of wrap.children)b.setAttribute('aria-pressed',String(b.dataset.type===typeFilter.value));
}
function render(){
  for(const id of ['subjectSearch','catalogSearch'])if($(id).value!==query.value)$(id).value=query.value;
  closePreview();
  updateTypes(subjectByCode.get(subjectFilter.value));
  const terms=normalize(query.value).split(' ').filter(Boolean);
  const results=catalog.documents.filter(d=>docMatches(d,terms)&&docInScope(d)&&(!subjectFilter.value||subjectFilter.value===d.subject)&&(!typeFilter.value||typeFilter.value===d.type));
  results.sort((a,b)=>sort.value==='size'?b.bytes-a.bytes||compare(a.title,b.title):(sort.value==='reverse'?-1:1)*compare(a.title,b.title));
  const ids=results.map(d=>d.id);
  const oldIds=[...root.children].map(el=>el.dataset.id);
  const changed=ids.length!==oldIds.length||ids.some((id,i)=>id!==oldIds[i]);
  if(changed){
    const before=positions(),focused=document.activeElement;
    const desired=results.map(d=>{
      if(!docNodes.has(d.id))docNodes.set(d.id,row(d));
      return docNodes.get(d.id);
    });
    // Reutilizar nodos mantiene acciones y permite animar su posición real (FLIP).
    const retained=new Set(ids);
    for(const el of [...root.children])if(!retained.has(el.dataset.id))el.remove();
    desired.forEach((el,i)=>{if(root.children[i]!==el)root.insertBefore(el,root.children[i]||null);});
    if(focused?.isConnected&&root.contains(focused)&&document.activeElement!==focused)focused.focus({preventScroll:true});
    animateLayout(before);
  }
  $('resultCount').textContent=results.length+' / '+catalog.documents.filter(d=>belongsToMention(subjectByCode.get(d.subject))).length;
  const selected=subjectByCode.get(subjectFilter.value);
  $('catalogContext').textContent=selected?(selected.code+' · '+semesterLabel(selected).toUpperCase()):(semester?'SEMESTRE '+semester:'TODOS LOS SEMESTRES')+(mention?' · '+mentionNames[mention].toUpperCase():'');
  const heading=selected?subjectName(selected):'Biblioteca de documentos';
  if(currentCatalogHeading!==heading){
    $('catalog-title').textContent=heading;currentCatalogHeading=heading;
    if(canAnimate())animate($('catalog-title'),[{opacity:.2,clipPath:'inset(0 0 100% 0)',transform:'translateY(16px)'},{opacity:1,clipPath:'inset(0)',transform:'translateY(0)'}],{duration:570,easing:'cubic-bezier(.22,1,.36,1)'});
  }
  $('catalogSubtitle').textContent=selected?(counts.get(selected.code)||0)+' recursos publicados de esta materia.':'Consulta y descarga los recursos disponibles.';
  $('shareSubject').hidden=!selected;
  window.ETN_PROGRAMS?.setSubject(selected,mention);
  const baseDocs=catalog.documents.filter(d=>docInScope(d)&&(!selected||selected.code===d.subject)&&docMatches(d,terms));
  const types=[...new Set(baseDocs.map(d=>d.type))].sort(compare);
  const pillKey=JSON.stringify(types);
  if($('typePills').dataset.key!==pillKey){
    $('typePills').dataset.key=pillKey;
    $('typePills').replaceChildren(...['',...types].map((type,i)=>{
      const b=node('button','',type||'Todos los recursos');b.type='button';b.dataset.type=type;
      b.addEventListener('click',()=>{typeFilter.value=type;render();});
      return b;
    }));
  }
  $('typePills').hidden=!!selected||!types.length;
  renderCategories(selected,baseDocs);
  for(const b of $('typePills').children)b.setAttribute('aria-pressed',String(b.dataset.type===typeFilter.value));
  $('empty').hidden=results.length!==0;
  const noMaterials=selected && !counts.get(selected.code);
  $('emptyTitle').textContent=noMaterials?'Todavía no hay material para esta materia':(selected&&typeFilter.value?'Todavía no hay documentos en '+typeFilter.value:'No hay documentos para esta selección');
  $('emptyText').textContent=noMaterials?'Los libros, apuntes y demás materiales aparecerán cuando sean publicados.':'Prueba otra búsqueda o cambia los filtros.';
  renderSubjects(terms);syncProgress();
}
function reset(update=true){query.value='';semester='';availableOnly.checked=true;typeFilter.value='';sort.value='name';subjectFilter.value='';if(update)updateSubjectURL('',false);renderSubjectOptions();render();}
function chooseSemester(value){
  semester=value;query.value='';availableOnly.checked=false;subjectFilter.value='';typeFilter.value='';updateSubjectURL('',false);renderSubjectOptions();render();notifySemester();
}
function chooseMention(value){
  mention=validMention(value);syncMentionControls();renderSemesterGrid();
  query.value='';availableOnly.checked=false;subjectFilter.value='';typeFilter.value='';
  updateSubjectURL('',false);renderSubjectOptions();render();notifySemester();
  if(!menu.hidden)renderMenu();
}
function renderSemesterGrid(){
  semesterGrid.replaceChildren();
  for(const [value,label] of [['','Todos'],...semesterValues.map(n=>[String(n),String(n)])]){
    const button=node('button',value?'':'sem-all');button.type='button';button.dataset.semester=value;
    button.setAttribute('aria-label',value?'Semestre '+value:'Todos los semestres');
    if(value){
      const items=subjects.filter(s=>matchesSemester(s,value)),withDocs=items.filter(s=>counts.get(s.code)>0).length;
      const ndocs=items.reduce((sum,s)=>sum+(counts.get(s.code)||0),0),nprograms=items.filter(hasProgram).length;
      if(ndocs)button.classList.add('has-material');
      const meter=node('span','sem-meter');meter.setAttribute('aria-hidden','true');const fill=node('i','');fill.style.setProperty('--fill',(items.length?withDocs/items.length*100:0)+'%');meter.append(fill);
      button.append(node('span','sem-number',value.padStart(2,'0')),node('span','sem-caption',items.length+' materias'),meter,node('span','sem-doc',ndocs+' '+(ndocs===1?'recurso':'recursos')),node('span','sem-program',nprograms+' '+(nprograms===1?'programa':'programas')));
      button.title=withDocs+' de '+items.length+' materias con material · '+nprograms+' con programa analítico';
    }else button.append(node('span','','Todos los semestres'),node('span','','Ver materias →'));
    button.addEventListener('click',()=>chooseSemester(value));semesterGrid.append(button);
  }
}
mentionFilter.addEventListener('change',()=>chooseMention(mentionFilter.value));
menuMention.addEventListener('change',()=>chooseMention(menuMention.value));

if(!catalog||!Array.isArray(catalog.documents)||!Array.isArray(catalog.subjects)){
  $('loadError').hidden=false;
  $('searchForm').addEventListener('submit',e=>e.preventDefault());
  for(const control of [query,subjectFilter,typeFilter,sort,mentionFilter,menuMention,$('reset'),$('allSubjects'),availableOnly,...$('searchForm').querySelectorAll('button')])control.disabled=true;
}else{
  subjects=[...catalog.subjects].sort((a,b)=>(a.semester??99)-(b.semester??99)||compare(a.code,b.code));
  subjectByCode=new Map(subjects.map(s=>[s.code,s]));
  for(const doc of catalog.documents)counts.set(doc.subject,(counts.get(doc.subject)||0)+1);
  const semesters=[...new Set(subjects.flatMap(s=>semestersFor(s,'')).filter(Number.isInteger))].sort((a,b)=>a-b);semesterValues=semesters;
  countUp($('subjectCount'),subjects.length);countUp($('documentCount'),catalog.documents.length);countUp($('semesterCount'),semesters.length);countUp($('programSubjectCount'),subjects.filter(hasProgram).length);
  syncMentionControls();renderSemesterGrid();
  if(mention)availableOnly.checked=false;
  renderSubjectOptions();
  updateTypes(null);
  query.addEventListener('input',()=>{semester='';availableOnly.checked=false;subjectFilter.value='';typeFilter.value='';updateSubjectURL('',false);renderSubjectOptions();render();});
  for(const id of ['subjectSearch','catalogSearch'])$(id).addEventListener('input',()=>{query.value=$(id).value;query.dispatchEvent(new Event('input'));});
  $('searchForm').addEventListener('submit',e=>{e.preventDefault();render();runRoute('Resultados de búsqueda',()=>{if(root.children.length)scrollToCatalog();else scrollToSubjects();});});
  subjectFilter.addEventListener('change',()=>{if(subjectFilter.value)openSubject(subjectFilter.value,true,false);else{updateSubjectURL('',false);render();}});
  for(const control of [typeFilter,sort,availableOnly])control.addEventListener('change',render);
  $('reset').addEventListener('click',()=>reset());
  $('emptyReset').addEventListener('click',()=>reset());
  $('allSubjects').addEventListener('click',()=>{chooseSemester('');availableOnly.checked=false;render();});
  const initialCode=new URL(location.href).searchParams.get('materia');
  if(subjectByCode.has(initialCode)&&pageFor()==='catalogo'){openSubject(initialCode,false,false,currentURL().searchParams.get('semestre'));if(location.hash==='#catalogo')requestAnimationFrame(()=>scrollToCatalog());}
  else render();
}

// Preferencias locales: el documento publicado y el catálogo no cambian.
const appearance=$('appearanceDialog'),appearanceToggle=$('appearanceToggle');
appearanceToggle.addEventListener('click',()=>{
  setMenu(false);closePreview();appearance.showModal();$('appearanceClose').focus();
});
$('appearanceClose').addEventListener('click',()=>appearance.close());
appearance.addEventListener('click',e=>{
  if(e.target!==appearance)return;
  const r=appearance.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)appearance.close();
});
appearance.addEventListener('close',()=>appearanceToggle.focus());
for(const b of document.querySelectorAll('[data-theme-choice]'))b.addEventListener('click',()=>{
  if(theme===b.dataset.themeChoice)return;
  theme=b.dataset.themeChoice;save('etn-theme',theme);syncAppearance();
  animate(document.querySelector('main'),[{opacity:.68},{opacity:1}],{duration:380,easing:'ease-out'});
});
for(const b of document.querySelectorAll('[data-view-choice]'))b.addEventListener('click',()=>setView(b.dataset.viewChoice));
for(const b of document.querySelectorAll('[data-effect-choice]'))b.addEventListener('click',()=>{
  const mode=b.dataset.effectChoice;paused=mode==='off';
  if(mode!=='off')effects=mode;
  save('etn-motion',paused?'paused':'active');save('etn-effects',effects);syncMotion();
  if(effects==='subtle')finishRoute();
});
$('resetAppearance').addEventListener('click',()=>{
  theme='dark';effects='full';paused=false;
  save('etn-theme',theme);save('etn-effects',effects);save('etn-motion','active');
  setView('grid');syncMotion();
});
