export const tracks={control:'Control',telecomunicaciones:'Telecomunicaciones',sistemas:'Sistemas de Computación'};
export const days=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
export const semester=(s,t)=>s.mentions?s.mentions[t]||null:s.semester;
export const name=(s,t)=>s.names?.[t]||s.name;
// Accept ETN-404, etn404, ETN 404, accented/unaccented names, and combined search words.
const searchText=value=>String(value??'').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[^a-z0-9]+/g,' ').trim();
export function matchesCourse(code,title,query){
 const terms=searchText(query);
 if(!terms)return true;
 const normalizedCode=searchText(code),compact=normalizedCode.replace(/ /g,'');
 const haystack=normalizedCode+' '+compact+' '+searchText(title);
 return compact.includes(terms.replace(/ /g,''))||terms.split(' ').every(term=>haystack.includes(term));
}
export const plan=(subjects,t)=>subjects.filter(s=>semester(s,t)).sort((a,b)=>semester(a,t)-semester(b,t));
export const minutes=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
export const overlaps=(a,b)=>a.day===b.day&&a.start<b.end&&b.start<a.end;
export function requirements(code,t,data){
 const pre=data.requires[code]||[];
 return {pre:code==='ETN-1039'&&t==='sistemas'?[]:pre,co:code==='ETN-1039'&&t==='sistemas'?pre:[],special:data.special[code]};
}
// Direct curricular links are different from special requirements based on overall progress.
export function courseRelations(selected,t,subjects,data){
 const r=requirements(selected,t,data),p=plan(subjects,t);
 const unlocks=[],parallel=[];
 for(const s of p){
  if(s.code===selected)continue;
  const next=requirements(s.code,t,data);
  if(next.pre.includes(selected))unlocks.push(s.code);
  if(next.co.includes(selected))parallel.push(s.code);
 }
 return {prerequisites:r.pre,corequisites:r.co,unlocks,parallel};
}
function baseStatus(code,t,subjects,data,progress,confirmed){
 const r=requirements(code,t,data), passed=subjects.filter(s=>progress[s.code]==='passed');
 const approved=passed.length, specialized=passed.filter(s=>s.mentions&&semester(s,t)>=7&&semester(s,t)<=9&&!['ETN-840','REC-92'].includes(s.code)).length;
 let specialOk=true;
 if(r.special)specialOk=r.special.manual?!!confirmed[code]:r.special.count?approved>=r.special.count:specialized>=r.special.mentionCount;
 const available=r.pre.every(c=>progress[c]==='passed')&&specialOk;
 return {available,specialOk,approved,specialized};
}
export function status(code,t,subjects,data,progress,confirmed){
 const r=requirements(code,t,data),base=baseStatus(code,t,subjects,data,progress,confirmed);
 // A correquisite must be completed or also eligible now, not merely present in the plan.
 const coreqOk=r.co.every(c=>progress[c]==='passed'||(subjects.some(s=>s.code===c)&&baseStatus(c,t,subjects,data,progress,confirmed).available));
 const available=base.available&&coreqOk,conditional=r.co.some(c=>progress[c]!=='passed'&&progress[c]!=='current');
 return {...base,available,conditional,state:progress[code]==='passed'?'passed':progress[code]==='current'?'current':!available?'locked':conditional?'conditional':'available'};
}
export function eligibleCourses(subjects,t,rules,progress={},confirmed={}){
 const p=plan(subjects,t);
 return p.filter(s=>progress[s.code]!=='passed'&&status(s.code,t,p,rules,progress,confirmed).available);

}
export function conflicts(sessions){
 const pairs=[];for(let i=0;i<sessions.length;i++)for(let j=i+1;j<sessions.length;j++)if(overlaps(sessions[i],sessions[j]))pairs.push([sessions[i],sessions[j]]);
 return pairs;
}
export function metrics(sessions){
 let time=0,gaps=0;for(let d=0;d<6;d++){const rows=sessions.filter(s=>s.day===d).sort((a,b)=>a.start-b.start);let end=null;for(const row of rows){if(end===null){time+=row.end-row.start;end=row.end;}else if(row.start>end){gaps+=row.start-end;time+=row.end-row.start;end=row.end;}else if(row.end>end){time+=row.end-end;end=row.end;}}}return {time,gaps};
}
export function layout(sessions){
 const result=[];for(let d=0;d<6;d++){let batch=[],end=0;const finish=()=>{const cols=[];for(const s of batch){let i=cols.findIndex(n=>n<=s.start);if(i<0)i=cols.length;cols[i]=s.end;result.push({...s,col:i,cluster:batch});}for(const s of result.filter(s=>s.cluster===batch)){s.columns=cols.length;delete s.cluster;}batch=[];end=0;};
 for(const r of sessions.filter(s=>s.day===d).sort((a,b)=>a.start-b.start||b.end-a.end)){if(batch.length&&r.start>=end)finish();batch.push(r);end=Math.max(end,r.end);}if(batch.length)finish();}return result;
}
export function choices(rows,includeAux=false,allowInternalConflicts=false){
 const theory=rows.filter(r=>r.kind==='teoria'),practice=rows.filter(r=>r.kind==='practica'),aux=rows.filter(r=>r.kind==='auxiliar');
 const groups=[...new Set(theory.map(r=>r.group))];if(!groups.length)groups.push(...new Set(rows.map(r=>r.group)));
 const result=[];
 for(const group of groups){
 const base=theory.filter(r=>r.group===group);
 const labs=practice.length?[...practice.filter(r=>r.group===group),...practice.filter(r=>r.group!==group)].map(r=>[r]):[[]];
 const auxs=includeAux&&aux.length?[...aux.filter(r=>r.group===group),...aux.filter(r=>r.group!==group)].map(r=>[r]):[[]];
 for(const lab of labs)for(const a of auxs){const set=[...base,...lab,...a];if(set.length&&(allowInternalConflicts||!conflicts(set).length))result.push(set);}
 }
 return result;
}
export function solve(codes,all,fixed=[],includeAux=false,limit=30000){
 if(conflicts(fixed).length)return {reason:'fixed'};
 const items=codes.map(code=>({code,options:choices(all.filter(r=>r.code===code),includeAux).filter(o=>!o.some(s=>fixed.some(f=>overlaps(s,f))))})).sort((a,b)=>a.options.length-b.options.length);
 const missing=items.find(i=>!i.options.length);if(missing)return {reason:'no-options',code:missing.code};
 let steps=0,limitHit=false;
 function rec(i,selected){if(++steps>limit){limitHit=true;return null;}if(i===items.length)return selected;
 for(const option of items[i].options){if(option.some(s=>selected.some(a=>overlaps(s,a))))continue;const result=rec(i+1,[...selected,...option]);if(result)return result;if(limitHit)break;}return null;}
 const result=rec(0,[...fixed]);return result?{sessions:result}:{reason:limitHit?'limit':'no-solution'};
}

// Preserve every eligible subject, even when no fully compatible combination exists.
export function draftSchedule(codes,rows){
 const missing=codes.filter(code=>!rows.some(r=>r.code===code));
 const schedulable=codes.filter(code=>!missing.includes(code));
 const all=solve(schedulable,rows,[],false,12000);
 if(all.sessions)return {sessions:all.sessions,missing,unplaced:[]};
 const options=new Map(),unplaced=[];
 for(const code of schedulable){
  const course=rows.filter(r=>r.code===code),clean=choices(course);
  // A source can itself have overlapping rows. Retain real blocks; let the calendar warn.
  const opts=clean.length?clean:choices(course,false,true);
  if(opts.length)options.set(code,opts);else unplaced.push(code);
 }
 const score=(option,other)=>conflicts(option).length+option.reduce((n,a)=>n+other.filter(b=>overlaps(a,b)).length,0);
 const selected=new Map();
 function best(opts,other,initial=opts[0]){
  let pick=initial,lowest=score(pick,other);
  for(const opt of opts){const cost=score(opt,other);if(cost<lowest){pick=opt;lowest=cost;if(!cost)break}}
  return pick;
 }
 // Greedy full roster, then two bounded improvement passes: fewer clashes, never fewer courses.
 for(const [code,opts] of options)selected.set(code,best(opts,[...selected.values()].flat()));
 for(let pass=0;pass<2;pass++){
  let changed=false;
  for(const [code,opts] of options){
   const prior=selected.get(code),other=[...selected].filter(([c])=>c!==code).flatMap(([,sessions])=>sessions);
   const pick=best(opts,other,prior);
   if(pick!==prior){selected.set(code,pick);changed=true}
  }
  if(!changed)break;
 }
 return {sessions:[...selected.values()].flat(),missing,unplaced};
}
