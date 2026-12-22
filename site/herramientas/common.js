import {tracks,name,semester} from './logic.mjs';
export const $=id=>document.getElementById(id);
export function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
export function save(key,v){try{localStorage.setItem(key,JSON.stringify(v));return true}catch{return false}}
export function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
export const options=(map,selected)=>Object.entries(map).map(([k,v])=>'<option value="'+esc(k)+'"'+(k===String(selected)?' selected':'')+'>'+esc(v)+'</option>').join('');
export async function data(file){const res=await fetch('/herramientas/datos/'+file+'.json');if(!res.ok)throw Error('No se pudo cargar '+file);return res.json()}
export const material=(code,t,s)=>'/?materia='+encodeURIComponent(code)+'&mencion='+encodeURIComponent(t)+'&semestre='+semester(s,t)+'#catalogo';
export function subjectTitle(s,t){return esc(name(s,t))}
export function common(){
 const sel=$('theme');let theme='dark';try{theme=localStorage.getItem('etn-theme')||'dark'}catch{}
 if(!['dark','light','violet','pcb','amber'].includes(theme))theme='dark';
 document.documentElement.dataset.theme=theme;sel.value=theme;sel.onchange=()=>{document.documentElement.dataset.theme=sel.value;try{localStorage.setItem('etn-theme',sel.value)}catch{}};
 const track=$('track');track.innerHTML=options(tracks,read('etn-tools-track','control'));if(!track.value)track.value='control';track.addEventListener('change',()=>save('etn-tools-track',track.value));
}
export function notice(message,type=''){const n=$('notice');n.textContent=message;n.className='notice '+type;n.hidden=!message}
export function fail(error){notice('No se pudieron cargar los datos. Recarga la página. '+error.message,'danger');console.error(error)}
