import {$,common,data,read,save,esc,material,notice,fail} from '../common.js';
import {semester,name,plan,requirements,status,eligibleCourses,courseRelations,matchesCourse} from '../logic.mjs';
common();
let subjects=[],req,selected,progress=read('etn-pensum-progress-v1',{}),confirmed=read('etn-pensum-confirmed-v1',{});
const labels={passed:'Aprobada',current:'En curso',available:'Disponible',conditional:'Disponible con correquisito',locked:'Requisitos pendientes'};
const track=()=>$('track').value;
let list=[],map;
function state(c){return status(c,track(),list,req,progress,confirmed)}
const relationLabels={opens:'↗ Se abre',needs:'↖ Prerrequisito',coreq:'⇄ Correquisito'};
const relationText={opens:'Materia que se habilita al aprobar la seleccionada',needs:'Prerrequisito de la seleccionada',coreq:'Correquisito de la seleccionada'};
function node(c,focus=false,relation=''){
 const s=map.get(c);
 return s?'<button class="node '+(focus?'focus':state(c).state)+(relation?' rel-'+relation:'')+'" data-code="'+esc(c)+'">'+esc(c)+'<small>'+esc(name(s,track()))+'</small>'+(relation==='coreq'?'<small class="relation-tag">⇄ Correquisito</small>':'')+'</button>':'<span class="node">'+esc(c)+'</span>';
}
function select(c,scroll=false){if(!map.has(c))return;selected=c;render();if(scroll&&matchMedia('(max-width:950px)').matches)$('detail').scrollIntoView({behavior:'smooth',block:'start'});}
function render(){
 list=plan(subjects,track());map=new Map(list.map(s=>[s.code,s]));
 if(!map.has(selected))selected=list[0]?.code;
 const count=list.filter(s=>progress[s.code]==='passed').length, current=list.filter(s=>progress[s.code]==='current').length, available=list.filter(s=>['available','conditional'].includes(state(s.code).state)).length, pct=Math.round(count/list.length*100)||0;
 $('summary').innerHTML='<div class="stat"><strong>'+pct+'%</strong><span>'+count+' / '+list.length+' materias aprobadas</span><div class="progress" role="progressbar" aria-label="Avance" aria-valuenow="'+pct+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+pct+'%"></i></div></div><div class="stat"><strong>'+count+'</strong><span>Aprobadas</span></div><div class="stat"><strong>'+current+'</strong><span>En curso</span></div><div class="stat"><strong>'+available+'</strong><span>Disponibles*</span></div>';
 const eligible=eligibleCourses(subjects,track(),req,progress,confirmed);
 $('planNext').hidden=false;$('nextText').textContent=eligible.length?eligible.length+' materias que puedes cursar según tu avance. Se preparará un boceto en Mi horario.':'No hay materias pendientes habilitadas según tu avance.';
 const r=requirements(selected,track(),req), links=courseRelations(selected,track(),subjects,req);
 const relations=new Map([...links.prerequisites.map(c=>[c,'needs']),...links.unlocks.map(c=>[c,'opens']),...[...links.corequisites,...links.parallel].map(c=>[c,'coreq'])]);
 const focusCode=document.activeElement?.closest('#grid [data-code]')?.dataset.code;
 const summary=[links.unlocks.length+' '+(links.unlocks.length===1?'materia que habilita directamente':'materias que habilita directamente'),links.prerequisites.length+' '+(links.prerequisites.length===1?'prerrequisito':'prerrequisitos')];
 const parallelCount=new Set([...links.corequisites,...links.parallel]).size;
 if(parallelCount)summary.push(parallelCount+' '+(parallelCount===1?'correquisito':'correquisitos'));
 $('relationSummary').innerHTML='<strong>'+esc(selected)+'</strong><span>'+summary.join(' · ')+'</span>';

 const query=$('search').value.trim(), matchesList=new Set(list.filter(s=>matchesCourse(s.code,name(s,track()),query)).map(s=>s.code));
 const searchResult=$('searchResult');searchResult.hidden=!query;searchResult.textContent=matchesList.size?matchesList.size+' '+(matchesList.size===1?'coincidencia · '+[...matchesList][0]:'coincidencias'):'No se encontraron materias en esta mención.';
 $('grid').innerHTML=Array.from({length:10},(_,i)=>{
  const rows=list.filter(s=>semester(s,track())===i+1);
  return '<div class="term"><h3>'+String(i+1).padStart(2,'0')+' · Semestre</h3>'+rows.map(s=>{
   const st=state(s.code).state,relation=relations.get(s.code),floating=!!requirements(s.code,track(),req).special;
   const matches=matchesList.has(s.code);
   const focus=selected===s.code,relationLabel=relation?relationLabels[relation]:'';
   const aria=[s.code+' '+name(s,track())+' — '+labels[st],relation?relationText[relation]:'',floating?'Materia flotante: requisito especial':''].filter(Boolean).join(' · ');
   return '<button class="course '+st+(focus?' selected':'')+(relation?' rel-'+relation:'')+(floating?' floating':'')+(query&&matches?' search-match':'')+(!matches&&!focus&&!relation?' dim':'')+'" data-code="'+esc(s.code)+'" aria-label="'+esc(aria)+'" aria-pressed="'+focus+'"><strong>'+esc(s.code)+'</strong><span>'+esc(name(s,track()))+'</span>'+(relation||floating?'<span class="course-tags">'+(relation?'<span class="relation-tag">'+relationLabel+'</span>':'')+(floating?'<span class="floating-tag" title="'+esc(requirements(s.code,track(),req).special.label)+'">◇ Flotante</span>':'')+'</span>':'')+'</button>';
  }).join('')+'</div>';
 }).join('');
 if(focusCode)$('grid').querySelector('[data-code="'+CSS.escape(focusCode)+'"]')?.focus({preventScroll:true});
 const s=map.get(selected),st=state(selected),special=r.special;
 $('detail').innerHTML='<p class="eyebrow">'+s.code+' · '+semester(s,track())+'.º SEMESTRE</p><h2>'+esc(name(s,track()))+'</h2><p class="status '+st.state+'">'+labels[st.state]+'</p><div class="actions status-controls" aria-label="Registrar estado">'+[['pending','Pendiente','locked'],['current','En curso','current'],['passed','Aprobada','passed']].map(([v,l,cl])=>'<button class="'+cl+'" data-status="'+v+'" aria-pressed="'+((progress[selected]||'pending')===v)+'">'+l+'</button>').join('')+'</div><div class="graph" aria-label="Prerrequisitos y materias que habilita"><div class="graphcol"><small>REQUISITOS</small>'+([...r.pre,...r.co].length?[...r.pre.map(c=>node(c,false,'needs')),...r.co.map(c=>node(c,false,'coreq'))].join(''):'<small>'+(special?'Ver condición':'Ninguno')+'</small>')+'</div><div class="connector" aria-hidden="true">→</div><div class="graphcol"><small>MATERIA</small>'+node(s.code,true)+'</div><div class="connector" aria-hidden="true">→</div><div class="graphcol"><small>HABILITA / CORREQ.</small>'+(links.unlocks.length+links.parallel.length?[...links.unlocks.map(c=>node(c,false,'opens')),...links.parallel.map(c=>node(c,false,'coreq'))].join(''):'<small>Ninguna relación directa</small>')+'</div></div>'+
 (r.co.length?'<div class="special">Correquisito: '+r.co.map(esc).join(', ')+'. Se cursa en paralelo si aún no está aprobado.</div>':'')+
 (special?'<div class="special"><strong><span aria-hidden="true">◇ </span>Materia flotante · requisito especial</strong><p>'+esc(special.label)+'</p>'+(special.manual?'<label class="check"><input type="checkbox" id="confirmReq" '+(confirmed[selected]?'checked':'')+'> Confirmo que cumplo este requisito.</label><small>El pensum no identifica aquí la clasificación exacta de las áreas; verifícala antes de confirmar.</small>': '<small>'+ (special.count?st.approved+' / '+special.count+' aprobadas en este plan':st.specialized+' / '+special.mentionCount+' de especialidad (estimación de semestres 7–9; excluye las condiciones especiales)')+'</small>')+'</div>':'')+
 (req.notes[selected]?'<p class="info muted">'+esc(req.notes[selected])+'</p>':'')+
 '<div class="info"><p class="muted">Las conexiones indican requisitos directos; las materias flotantes dependen del avance global o de la mención. *Disponible incluye correquisitos por cursar. No garantiza la inscripción.</p><div class="actions"><a class="primary-link" href="'+material(s.code,track(),s)+'">Ver '+(s.hasProgram?'programa y materiales':'materiales')+' ↗</a><a target="_top" href="/?planificar='+encodeURIComponent(s.code)+'&mencion='+track()+'#mi-horario">Planificar horario ↗</a></div></div>';
}
$('grid').addEventListener('click',e=>{const b=e.target.closest('[data-code]');if(b)select(b.dataset.code,true)});
$('detail').addEventListener('click',e=>{const node=e.target.closest('[data-code]'),btn=e.target.closest('[data-status]');if(node)select(node.dataset.code);if(btn){if(btn.dataset.status==='pending')delete progress[selected];else progress[selected]=btn.dataset.status;if(!save('etn-pensum-progress-v1',progress))notice('No se pudo guardar en este navegador.','danger');render()}});
$('detail').addEventListener('change',e=>{if(e.target.id==='confirmReq'){confirmed[selected]=e.target.checked;save('etn-pensum-confirmed-v1',confirmed);render()}});
$('track').onchange=()=>{save('etn-pensum-track-v1',track());render()};$('search').oninput=()=>render();
$('reset').onclick=()=>{if(confirm('¿Borrar el avance registrado y las confirmaciones de todas las menciones?')){progress={};confirmed={};save('etn-pensum-progress-v1',progress);save('etn-pensum-confirmed-v1',confirmed);render();notice('Avance restablecido.')}};
try{const [c,r]=await Promise.all([data('materias'),data('requisitos')]);subjects=c.subjects;req=r;const url=new URL(location.href);const previousTrack=read('etn-pensum-track-v1',track());if([...$('track').options].some(o=>o.value===previousTrack))$('track').value=previousTrack;if([...$('track').options].some(o=>o.value===url.searchParams.get('mencion')))$('track').value=url.searchParams.get('mencion');selected=url.searchParams.get('materia');save('etn-pensum-track-v1',track());notice('');render()}catch(e){fail(e)}

window.addEventListener('storage',e=>{if(!req)return;if(e.key==='etn-pensum-progress-v1'||e.key==='etn-pensum-confirmed-v1'){progress=read('etn-pensum-progress-v1',{});confirmed=read('etn-pensum-confirmed-v1',{});render();}if(e.key==='etn-pensum-track-v1'){const t=read('etn-pensum-track-v1',track());if([...$('track').options].some(o=>o.value===t)){$('track').value=t;render()}}});
