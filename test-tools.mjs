import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {plan,requirements,status,overlaps,conflicts,metrics,layout,solve,eligibleCourses,draftSchedule,courseRelations} from './site/herramientas/logic.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const {subjects}=read('./catalog.config.json');
const rules=read('./site/herramientas/datos/requisitos.json');
const {sessions}=read('./site/herramientas/datos/horarios.json');
for(const [track,total] of Object.entries({control:54,telecomunicaciones:53,sistemas:55})){
 const p=plan(subjects,track),codes=new Set(p.map(s=>s.code));assert.equal(p.length,total);
 for(const s of p){const r=requirements(s.code,track,rules);for(const prereq of [...r.pre,...r.co])assert(codes.has(prereq),s.code+' invalid requirement '+prereq);}
 assert.equal(status('MAT-102',track,p,rules,{},{}).state,'locked');
 assert.equal(status('MAT-102',track,p,rules,{'MAT-101':'passed'},{}).state,'available');
 assert.equal(status('ETN-340',track,p,rules,{},{}).state,'locked');
 assert.equal(status('ETN-340',track,p,rules,{}, {'ETN-340':true}).state,'available');
}
assert.deepEqual(requirements('ETN-1039','sistemas',rules).co,['ETN-921']);
assert.deepEqual(requirements('ETN-1039','control',rules).pre,['ETN-921']);
const codes=new Set(subjects.map(s=>s.code)), ids=new Set();
for(const s of sessions){assert(codes.has(s.code));assert(!ids.has(s.id));ids.add(s.id);assert(s.start<s.end);assert(s.day>=0&&s.day<=5);assert(['teoria','practica','auxiliar'].includes(s.kind));}
const a={id:'a',day:0,start:480,end:600}, b={id:'b',day:0,start:540,end:660},c={id:'c',day:0,start:660,end:720},d={id:'d',day:0,start:780,end:840};
assert(overlaps(a,b));assert(!overlaps(b,c));assert.equal(conflicts([a,b,c,d]).length,1);assert.deepEqual(metrics([a,b,c,d]),{time:300,gaps:60});assert.equal(layout([a,b,c,d]).find(x=>x.id==='a').columns,2);
const result=solve(['ETN-506','ETN-601'],sessions);assert(result.sessions);assert.equal(conflicts(result.sessions).length,0);assert(result.sessions.some(s=>s.code==='ETN-601'&&s.kind==='practica'));
assert.equal(solve(['FIS-100'],sessions).reason,'no-options');assert.equal(solve([],sessions,[a,b]).reason,'fixed');
console.log('Pruebas de las tres menciones, requisitos, conflictos, distribución y búsqueda: OK.');

// The draft includes only pending courses whose actual prerequisites are satisfied.
for(const track of ['control','telecomunicaciones','sistemas']){
 const first=eligibleCourses(subjects,track,rules,{},{}).map(s=>s.code);
 assert(first.includes('MAT-101'));assert(!first.includes('MAT-102'));
 const progress={'MAT-101':'passed','FIS-100':'current'};
 const next=eligibleCourses(subjects,track,rules,progress,{}).map(s=>s.code);
 assert(!next.includes('MAT-101'));assert(next.includes('MAT-102'));assert(!next.includes('FIS-102'));
 assert(!next.includes('ETN-340'));
 const candidate=draftSchedule(next,sessions);assert.equal(conflicts(candidate.sessions).length,0);
 assert(next.every(code=>candidate.sessions.some(s=>s.code===code)||candidate.missing.includes(code)||candidate.unplaced.includes(code)));
}
assert(!eligibleCourses(subjects,'sistemas',rules,{},{}).some(s=>s.code==='ETN-1039'));
const co=eligibleCourses(subjects,'sistemas',rules,{'ETN-801':'passed'},{}).map(s=>s.code);
assert(co.includes('ETN-921')&&co.includes('ETN-1039'));
const partial=draftSchedule(['ETN-506','ETN-601','FIS-100'],sessions);
assert(partial.missing.includes('FIS-100'));assert.equal(conflicts(partial.sessions).length,0);assert(partial.sessions.some(s=>s.code==='ETN-601'));
console.log('Boceto: aprobadas, materias habilitadas, correquisitos y horarios parciales: OK.');

// Direct links respect the chosen mention; special conditions never become fake graph links.
for(const track of ['control','telecomunicaciones','sistemas']){
 const r=courseRelations('ETN-506',track,subjects,rules);
 assert.deepEqual(r.prerequisites,['MAT-315']);
 for(const code of ['ETN-702','ETN-703','ETN-806'])assert(r.unlocks.includes(code));
 assert(!r.unlocks.includes('ETN-1040'));
 const floating=plan(subjects,track).filter(s=>requirements(s.code,track,rules).special).map(s=>s.code);
 assert.deepEqual(floating.sort(),['ETN-340','ETN-640','ETN-840','ETN-906','ETN-1040','REC-92'].sort());
}
assert(courseRelations('ETN-921','control',subjects,rules).unlocks.includes('ETN-1039'));
assert(!courseRelations('ETN-921','sistemas',subjects,rules).unlocks.includes('ETN-1039'));
assert(courseRelations('ETN-921','sistemas',subjects,rules).parallel.includes('ETN-1039'));
assert(courseRelations('ETN-1039','sistemas',subjects,rules).corequisites.includes('ETN-921'));
console.log('Relaciones directas por mención, correquisitos y materias flotantes: OK.');
