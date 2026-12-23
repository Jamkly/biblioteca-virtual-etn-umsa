import {$,common,data,read,save,esc,options,notice,fail} from '../common.js';
import {days,tracks,semester,name,plan,minutes,conflicts,metrics,layout,solve,eligibleCourses,draftSchedule,matchesCourse} from '../logic.mjs';
common();
let subjects=[],rows=[],byCode=new Map(),byId=new Map(),term='',rules=null,draft=null,state=read('etn-schedule-v1',{codes:[],ids:[],manual:[],mode:'auto'}),profiles=read('etn-schedule-profiles-v1',[]);
const track=()=>$('track').value, colors=['#42cabb','#789df5','#ecb76b','#d59cf7','#f4879b','#88d47b','#68c8f5','#e2d66d','#b4a1f5','#ffad85'];
// Existing plans from earlier versions are manual; do not discard them.
if(!state.mode)state.mode=state.codes?.length?'custom':'auto';
function markCustom(){state.mode='custom';state.track=track()}
function refreshDraft(){
 if(!rules)return;
 const t=read('etn-pensum-track-v1',track()),trackId=Object.hasOwn(tracks,t)?t:track(),
 progress=read('etn-pensum-progress-v1',{}),confirmed=read('etn-pensum-confirmed-v1',{});
 const eligible=eligibleCourses(subjects,trackId,rules,progress,confirmed);
 const codes=eligible.map(s=>s.code), result=draftSchedule(codes,rows);
 draft={track:trackId,codes,...result,progress};
}
function renderDraft(){
 if(!draft)return;
 $('draftPanel').hidden=false;
 const auto=state.mode==='auto', placed=new Set(draft.sessions.map(r=>r.code)), pending=draft.codes.filter(c=>!placed.has(c)), cross=conflicts(draft.sessions).length;
 $('draftMode').textContent=auto?'Mostrando boceto automático':'Mostrando horario personalizado';
 $('draftMessage').textContent=tracks[draft.track]+' · '+draft.codes.length+' materias habilitadas y no aprobadas · '+placed.size+' con bloques colocados'+(pending.length?' · '+pending.length+' por asignar':'')+' · '+cross+' '+(cross===1?'cruce':'cruces')+'. '+(auto?'Se actualiza al cambiar el avance del pensum.':'Tu horario personalizado se conserva; el boceto se actualiza por separado.');
 $('draftCount').textContent='Ver '+draft.codes.length+' materias habilitadas'+(pending.length?' ('+pending.length+' sin bloques)':'');
 $('draftCodes').innerHTML=draft.codes.map(c=>'<span class="'+(!placed.has(c)?'unscheduled':'')+'" title="'+esc(name(byCode.get(c),draft.track))+'">'+esc(c)+' · '+esc(name(byCode.get(c),draft.track))+(draft.progress[c]==='current'?' (en curso)':'')+(!placed.has(c)?' · <b>POR ASIGNAR</b>':'')+'</span>').join('')||'<span>No hay materias pendientes habilitadas.</span>';
 $('draftWarning').textContent=[draft.missing.length?'Sin horario oficial: '+draft.missing.join(', ')+'. Añade sus bloques manualmente.':'',draft.unplaced.length?'Sin bloques de clase utilizables: '+draft.unplaced.join(', ')+'. Elige sus bloques o añádelos manualmente.':'',cross?'Se conservaron las materias con cruces para que puedas cambiar paralelos o decidir cuáles cursar.':'','El boceto no sustituye la inscripción ni confirma cupos, cargas máximas o paralelos de laboratorio.'].filter(Boolean).join(' ');
 $('applyDraft').textContent=auto?'Regenerar boceto':'Usar boceto del pensum';
 $('restoreCustom').hidden=!auto||!read('etn-schedule-custom-v1',null);
}
function applyDraft(backup=false){
 if(!draft)return;
 if(backup&&state.mode!=='auto'&&state.codes.length)save('etn-schedule-custom-v1',{...state,track:track()});
 $('track').value=draft.track;
 state={mode:'auto',track:draft.track,codes:[...draft.codes],ids:draft.sessions.map(s=>s.id),manual:[]};
 sane();render();
}
function updateDraftFromPensum(){
 if(!rules)return;
 refreshDraft();
 if(state.mode==='auto')applyDraft();else renderDraft();
}
$('applyDraft').onclick=()=>{refreshDraft();applyDraft(true);notice('Boceto actualizado a partir de tus materias aprobadas.')};
$('restoreCustom').onclick=()=>{const saved=read('etn-schedule-custom-v1',null);if(saved){state=saved;if(Object.hasOwn(tracks,saved.track))$('track').value=saved.track;markCustom();sane();render();notice('Horario personalizado recuperado.')}};
window.addEventListener('storage',event=>{if(['etn-pensum-progress-v1','etn-pensum-confirmed-v1','etn-pensum-track-v1'].includes(event.key))updateDraftFromPensum()});
window.addEventListener('pageshow',()=>{if(rules)updateDraftFromPensum()});
const kind={teoria:'Teoría',practica:'Práctica / lab.*',auxiliar:'Auxiliar'};
function sane(){state.codes=[...new Set((state.codes||[]).filter(c=>byCode.has(c)))];state.ids=[...new Set((state.ids||[]).filter(id=>byId.has(id)&&state.codes.includes(byId.get(id).code)))];state.manual=(state.manual||[]).filter(r=>byCode.has(r.code)&&r.day>=0&&r.day<6&&r.start>=0&&r.end<=1440&&r.start<r.end&&state.codes.includes(r.code))}
function persist(){state.track=track();if(!save('etn-schedule-v1',state))notice('No se pudo guardar en este navegador.','danger')}
const selected=()=>[...state.ids.map(id=>byId.get(id)).filter(Boolean),...state.manual];
const color=c=>colors[state.codes.indexOf(c)%colors.length]||colors[0];
const fullName=c=>name(byCode.get(c),track());
const duration=m=>Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')+' min';
function pick(){
 const query=$('courseSearch').value.trim(), sem=$('sem').value, old=$('courseSelect').value;
 const entries=plan(subjects,track()).filter(s=>(!sem||semester(s,track())===Number(sem))&&!state.codes.includes(s.code)&&matchesCourse(s.code,name(s,track()),query));
 $('courseSelect').innerHTML=entries.map(s=>'<option value="'+s.code+'">'+esc(s.code+' · '+name(s,track()))+(rows.some(r=>r.code===s.code)?'':' (manual)')+'</option>').join('')||'<option value="">Sin resultados</option>';
 if(entries.some(s=>s.code===old))$('courseSelect').value=old;
 $('add').disabled=!$('courseSelect').value;
 const oldManual=$('manualCode').value;$('manualCode').innerHTML=plan(subjects,track()).concat(subjects.filter(s=>state.codes.includes(s.code)&&!semester(s,track()))).map(s=>'<option value="'+s.code+'">'+esc(s.code+' · '+name(s,track()))+'</option>').join('');if([...$('manualCode').options].some(o=>o.value===oldManual))$('manualCode').value=oldManual;
}
function renderCards(){
 const clashCodes=new Set(conflicts(selected()).flat().map(r=>r.code));
 $('courseList').innerHTML=state.codes.map(c=>{
 let all=rows.filter(r=>r.code===c), groups=[...new Set(all.map(r=>r.group))].sort(), picked=all.filter(r=>state.ids.includes(r.id)), selectedTheory=[...new Set(picked.filter(r=>r.kind==='teoria').map(r=>r.group))], selectedGroup=selectedTheory.length===1?selectedTheory[0]:'';
 const count=picked.length+state.manual.filter(r=>r.code===c).length,pending=count===0;
 const cardState=pending?' unassigned':clashCodes.has(c)?' has-clash':'';
 const badge=pending?'<span class="card-pending"><span aria-hidden="true">⚠</span> POR ASIGNAR</span>':clashCodes.has(c)?'<span class="card-clash">Con cruce</span>':'';
 const check=r=>'<label class="block-check"><input type="checkbox" data-id="'+r.id+'" '+(state.ids.includes(r.id)?'checked':'')+'><span><b>'+esc(days[r.day].slice(0,3)+' '+minutes(r.start)+'–'+minutes(r.end))+'</b> · '+esc(r.group)+' · '+esc(kind[r.kind])+'<small>'+esc([r.teacher,r.room].filter(Boolean).join(' · '))+'</small></span></label>';
 return '<details class="subject-card'+cardState+'" data-card="'+c+'"><summary><strong style="color:'+color(c)+'">'+esc(c)+'</strong> · '+esc(fullName(c))+'<small class="card-count">'+count+' '+(count===1?'bloque':'bloques')+badge+'</small></summary><div class="subject-top"><small>'+picked.length+' bloques seleccionados'+(!semester(byCode.get(c),track())?' · Fuera de la mención actual':'')+'</small><button class="icon-button" data-remove="'+c+'" aria-label="Quitar '+c+'" title="Quitar materia">×</button></div>'+(!groups.length?'<p class="muted">No aparece en el horario oficial. Añade sus bloques manualmente.</p><button data-manual="'+c+'">Añadir bloque manual</button>':'<label class="label" for="group-'+c+'">Paralelo de teoría (selección rápida)</label><select id="group-'+c+'" data-group="'+c+'"><option value="">Personalizar bloques</option>'+groups.map(g=>'<option'+(g===selectedGroup?' selected':'')+' value="'+esc(g)+'">'+esc(g)+'</option>').join('')+'</select><details '+(picked.length?'':'open')+'><summary class="label">Ver / ajustar todos los bloques ('+all.length+')</summary>'+all.map(check).join('')+'</details><button data-manual="'+c+'" style="margin-top:7px;font-size:12px">Bloque manual</button>')+'</details>';
 }).join('')||'<p class="empty">Selecciona una o más materias para comenzar.</p>';
}
let range={start:420,end:1260},rendered=[],clashIds=new Set();
function renderWeek(){
 const ss=selected(),pairs=conflicts(ss),m=metrics(ss);
 const placed=new Set(ss.map(r=>r.code)),pending=state.codes.filter(c=>!placed.has(c)).length;
 clashIds=new Set(pairs.flat().map(r=>r.id));range={start:ss.length?Math.floor(Math.min(...ss.map(r=>r.start))/60)*60:420,end:ss.length?Math.ceil(Math.max(...ss.map(r=>r.end))/60)*60:1260};
 if(range.end-range.start<240)range.end=Math.min(1440,range.start+240);
 const hrs=(range.end-range.start)/60, hour=54;
 $('stats').innerHTML='<span><b>'+state.codes.length+'</b> materias</span><span><b>'+duration(m.time)+'</b> de clases</span><span><b>'+duration(m.gaps)+'</b> libres entre clases</span><span><b style="color:'+(pairs.length?'var(--bad)':'var(--passed)')+'">'+pairs.length+'</b> cruces</span>'+(pending?'<span class="pending-stat"><b>'+pending+'</b> por asignar</span>':'');
 $('clashes').innerHTML=pairs.length?'<strong>Conflictos detectados</strong><ul>'+pairs.slice(0,20).map(([a,b])=>'<li>'+esc(days[a.day]+': '+a.code+' '+a.group+' ↔ '+b.code+' '+b.group+' ('+minutes(Math.max(a.start,b.start))+'–'+minutes(Math.min(a.end,b.end))+')')+'</li>').join('')+'</ul>'+(pairs.length>20?'<small>Y '+(pairs.length-20)+' más.</small>':''):'';
 rendered=layout(ss);
 let html='<div class="day-head">Hora</div>'+days.map(d=>'<div class="day-head">'+d+'</div>').join('')+'<div class="axis" style="height:'+hrs*hour+'px">'+Array.from({length:hrs},(_,i)=>'<span style="top:'+i*hour+'px;--offset:'+i+'">'+minutes(range.start+i*60)+'</span>').join('')+'</div>';
 for(let d=0;d<6;d++)html+='<div class="day" style="height:'+hrs*hour+'px">'+rendered.filter(r=>r.day===d).map(r=>{let top=(r.start-range.start)/60,len=(r.end-r.start)/60;let label=[r.code+' '+r.group,kind[r.kind],days[r.day]+' '+minutes(r.start)+'–'+minutes(r.end),r.teacher,r.room].filter(Boolean).join(' · ');return '<div class="event '+(clashIds.has(r.id)?'clash':'')+'" style="--event:'+color(r.code)+';--top:'+top+';--length:'+len+';top:'+top*hour+'px;height:'+len*hour+'px;left:calc('+r.col/r.columns*100+'% + 1px);width:calc('+100/r.columns+'% - 2px)" title="'+esc(label)+'" aria-label="'+esc(label)+'" tabindex="0"><strong>'+esc(r.code+' · '+r.group)+'</strong>'+esc(minutes(r.start)+'–'+minutes(r.end))+'<br>'+esc(kind[r.kind])+'<br>'+esc([r.teacher,r.room].filter(Boolean).join(' · '))+'</div>'}).join('')+'</div>';
 $('calendar').style.setProperty('--hour',hour+'px');$('calendar').style.setProperty('--hours',hrs);$('calendar').innerHTML=html;
 $('manualList').hidden=!state.manual.length;$('manualList').innerHTML='<h3>Bloques manuales</h3>'+state.manual.map(r=>'<div class="toolbar" style="margin:5px 0"><span style="flex:1;font-size:12px">'+esc(r.code+' · '+days[r.day]+' · '+minutes(r.start)+'–'+minutes(r.end))+'</span><button class="icon-button" data-delete-manual="'+esc(r.id)+'" aria-label="Eliminar bloque manual">×</button></div>').join('');
 $('print').disabled=$('image').disabled=!ss.length;
}
function render(){const open=new Set([...$('courseList').querySelectorAll('details[open][data-card]')].map(e=>e.dataset.card));const existing=new Set([...$('courseList').querySelectorAll('[data-card]')].map(e=>e.dataset.card));const sections=new Set([...$('courseList').querySelectorAll('[data-card]')].filter(e=>e.querySelector('details[open]')).map(e=>e.dataset.card));pick();renderCards();for(const e of $('courseList').querySelectorAll('[data-card]')){if(existing.has(e.dataset.card))e.open=open.has(e.dataset.card);const sub=e.querySelector('details');if(sub&&sections.has(e.dataset.card))sub.open=true}renderWeek();persist();renderDraft()}
function add(c){if(!c||state.codes.includes(c))return;markCustom();state.codes.push(c);render()}
function profileList(){const old=$('profileSelect').value;$('profileSelect').innerHTML='<option value="">Horarios guardados de este navegador</option>'+profiles.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join('');if(profiles.some(p=>p.id===old))$('profileSelect').value=old}
$('sem').innerHTML+=[...Array(10)].map((_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'.º semestre</option>').join('');
$('manualDay').innerHTML=days.map((d,i)=>'<option value="'+i+'">'+d+'</option>').join('');
$('track').onchange=()=>{markCustom();refreshDraft();render()};$('sem').onchange=pick;$('courseSearch').oninput=pick;$('add').onclick=()=>add($('courseSelect').value);
$('courseList').onchange=e=>{const id=e.target.dataset.id,c=e.target.dataset.group;if(id){markCustom();if(e.target.checked)state.ids.push(id);else state.ids=state.ids.filter(i=>i!==id);sane();render();}
 if(c&&e.target.value){markCustom();const group=e.target.value,all=rows.filter(r=>r.code===c),base=all.filter(r=>r.kind==='teoria'&&r.group===group),practice=all.filter(r=>r.kind==='practica'&&r.group===group),aux=all.filter(r=>r.kind==='auxiliar'&&r.group===group);
 const chosen=base.length?base:all.filter(r=>r.group===group);if(base.length&&practice.length===1)chosen.push(...practice);if(base.length&&aux.length===1&&$('includeAux').checked)chosen.push(...aux);
 state.ids=state.ids.filter(id=>byId.get(id).code!==c).concat(chosen.map(r=>r.id));render();if(conflicts(chosen).length||practice.length>1||(!practice.length&&all.some(r=>r.kind==='practica')))notice('Verifica y selecciona los bloques de práctica de '+c+' en «Ver / ajustar todos los bloques».');else notice('Paralelo '+group+' seleccionado para '+c+'. Revisa las prácticas y auxiliares.')}
};
$('courseList').onclick=e=>{const remove=e.target.closest('[data-remove]'),manual=e.target.closest('[data-manual]');if(remove){markCustom();let c=remove.dataset.remove;state.codes=state.codes.filter(x=>x!==c);state.ids=state.ids.filter(id=>byId.get(id).code!==c);state.manual=state.manual.filter(r=>r.code!==c);render()}if(manual){document.querySelector('.manual').open=true;$('manualCode').value=manual.dataset.manual;$('manualStart').focus()}};
$('manualForm').onsubmit=e=>{e.preventDefault();const parse=v=>v.split(':').reduce((a,b)=>a*60+Number(b),0),start=parse($('manualStart').value),end=parse($('manualEnd').value),code=$('manualCode').value;if(end<=start||!byCode.has(code)){notice('La hora final debe ser posterior a la inicial.','danger');return}markCustom();if(!state.codes.includes(code))state.codes.push(code);
 state.manual.push({id:'m-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),code,day:Number($('manualDay').value),start,end,group:$('manualGroup').value.trim()||'M',kind:$('manualKind').value,teacher:$('manualTeacher').value.trim(),room:$('manualRoom').value.trim()});render();notice('Bloque manual añadido.')};
$('manualList').onclick=e=>{const b=e.target.closest('[data-delete-manual]');if(b){markCustom();state.manual=state.manual.filter(r=>r.id!==b.dataset.deleteManual);render()}};
$('solve').onclick=()=>{if(!state.codes.length){notice('Añade materias antes de buscar una combinación.','danger');return}
 const codes=state.codes.filter(c=>rows.some(r=>r.code===c)&&!state.manual.some(r=>r.code===c)), fixed=[...state.manual,...state.ids.map(id=>byId.get(id)).filter(r=>state.manual.some(m=>m.code===r.code))];
 const missing=state.codes.filter(c=>!codes.includes(c)&&!fixed.some(r=>r.code===c));if(missing.length){notice('Añade bloques manuales para '+missing.join(', ')+' antes de buscar.','danger');return}
 const result=solve(codes,rows,fixed,$('includeAux').checked);
 if(result.sessions){markCustom();state.ids=result.sessions.filter(r=>byId.has(r.id)).map(r=>r.id);render();notice('Combinación sin cruces encontrada. Confirma prácticas y paralelos en el PDF.')}else{notice(result.reason==='fixed'?'Hay cruces entre los bloques que se conservan. Corrígelos antes de buscar.':result.reason==='no-options'?'No hay opciones compatibles para '+result.code+'. Revisa los bloques manuales o selecciona las sesiones individualmente.':result.reason==='limit'?'Se alcanzó el límite de búsqueda. Prueba con menos materias.':'No se encontró una combinación sin cruces con los bloques disponibles. El horario actual se mantiene.','danger')}
};
$('clear').onclick=()=>{if(confirm('¿Limpiar el horario actual? Los horarios guardados se conservan.')){state={codes:[],ids:[],manual:[],mode:'custom',track:track()};render();notice('Horario limpio.')}};
$('saveProfile').onclick=()=>{const label=$('profileName').value.trim();if(!label){notice('Escribe un nombre para tu horario.','danger');return}if(!state.codes.length){notice('Añade al menos una materia.','danger');return}const existing=profiles.find(p=>p.name===label);if(existing&&!confirm('¿Reemplazar el horario guardado «'+label+'»?'))return;const p={id:existing?.id||'p-'+Date.now(),name:label,state:JSON.parse(JSON.stringify(state)),track:track()};profiles=profiles.filter(x=>x.id!==p.id).concat(p);if(save('etn-schedule-profiles-v1',profiles)){profileList();$('profileSelect').value=p.id;notice('Horario «'+label+'» guardado.')}else notice('No se pudo guardar en el navegador.','danger')};
$('loadProfile').onclick=()=>{const p=profiles.find(p=>p.id===$('profileSelect').value);if(!p)return;if(state.codes.length&&!confirm('¿Reemplazar el horario actual por «'+p.name+'»?'))return;state=JSON.parse(JSON.stringify(p.state));state.mode='custom';$('track').value=p.track;save('etn-tools-track',p.track);$('profileName').value=p.name;sane();render();notice('Horario cargado.')};
$('deleteProfile').onclick=()=>{const p=profiles.find(p=>p.id===$('profileSelect').value);if(p&&confirm('¿Eliminar «'+p.name+'»?')){profiles=profiles.filter(x=>x.id!==p.id);save('etn-schedule-profiles-v1',profiles);profileList();notice('Horario guardado eliminado.')}};
$('print').onclick=()=>window.print();
$('image').onclick=()=>{
 const canvas=document.createElement('canvas'),w=1500,cw=(w-80)/6,hour=78,hrs=(range.end-range.start)/60,top=106,h=top+hrs*hour+40;canvas.width=w;canvas.height=h;
 const c=canvas.getContext('2d');c.fillStyle='#0b1821';c.fillRect(0,0,w,h);c.fillStyle='#e9f6f8';c.font='bold 30px system-ui';c.fillText($('profileName').value.trim()||'Mi horario · Biblioteca ETN',18,41);c.font='16px system-ui';c.fillStyle='#a9c4ce';c.fillText(term+' · '+$('track').selectedOptions[0].text+' · UMSA',18,69);c.font='bold 16px system-ui';for(let d=0;d<6;d++)c.fillText(days[d],80+d*cw+8,95);
 c.font='14px system-ui';for(let i=0;i<=hrs;i++){let y=top+i*hour;c.strokeStyle='#314955';c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();if(i<hrs){c.fillStyle='#a9c4ce';c.fillText(minutes(range.start+i*60),10,y+17)}}
 for(let d=0;d<6;d++){let x=80+d*cw;c.strokeStyle='#314955';c.beginPath();c.moveTo(x,top);c.lineTo(x,h-40);c.stroke()}
 for(const r of rendered){let x=80+r.day*cw+r.col*cw/r.columns+2,y=top+(r.start-range.start)/60*hour+1,bw=cw/r.columns-4,bh=(r.end-r.start)/60*hour-2;c.save();c.beginPath();c.rect(x,y,bw,bh);c.clip();c.fillStyle='#162e3c';c.fillRect(x,y,bw,bh);c.strokeStyle=clashIds.has(r.id)?'#ff8d96':color(r.code);c.lineWidth=3;c.strokeRect(x,y,bw,bh);c.fillStyle=color(r.code);c.font='bold 15px system-ui';c.fillText(r.code+' · '+r.group,x+6,y+18,bw-12);c.fillStyle='#e9f6f8';c.font='13px system-ui';[minutes(r.start)+'–'+minutes(r.end),kind[r.kind],r.teacher,r.room].filter(Boolean).forEach((v,i)=>{if(y+35+i*15<y+bh)c.fillText(v,x+6,y+35+i*15,bw-12)});c.restore()}
 c.fillStyle='#a9c4ce';c.font='13px system-ui';c.fillText('Biblioteca ETN · Verifica los horarios con el PDF oficial. *Tipo de práctica estimado.',18,h-13);
 canvas.toBlob(blob=>{if(!blob)return notice('No se pudo generar la imagen.','danger');const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='horario-ETN.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)},'image/png');
};
try{const [m,s,r]=await Promise.all([data('materias'),data('horarios'),data('requisitos')]);rules=r;subjects=m.subjects;rows=s.sessions;byCode=new Map(subjects.map(x=>[x.code,x]));byId=new Map(rows.map(x=>[x.id,x]));term=s.term;$('termLabel').textContent=term+' · HORARIO OFICIAL';$('sourceNote').innerHTML='Fuente: <a href="'+esc(s.source)+'" target="_blank" rel="noopener">PDF '+esc(term)+' ↗</a>. '+rows.length+' bloques únicos, '+new Set(rows.map(r=>r.code)).size+' materias. *Se estima teoría/práctica por duración y aula; algunos bloques pueden ser alternativas. Selecciona los que te correspondan. Los bloques manuales se conservan en la búsqueda.';const url=new URL(location.href);if(Object.hasOwn(tracks,state.track))$('track').value=state.track;if([...$('track').options].some(o=>o.value===url.searchParams.get('mencion')))$('track').value=url.searchParams.get('mencion');sane();notice('');refreshDraft();const c=url.searchParams.get('materia');if(state.mode==='auto')applyDraft();if(byCode.has(c)&&!state.codes.includes(c)){markCustom();state.codes.push(c);}render();profileList()}catch(e){fail(e)}
