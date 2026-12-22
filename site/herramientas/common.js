import {tracks,name,semester} from './logic.mjs';
export const $=id=>document.getElementById(id);
export function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
export function save(key,v){try{localStorage.setItem(key,JSON.stringify(v));return true}catch{return false}}
export function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
export const options=(map,selected)=>Object.entries(map).map(([k,v])=>'<option value="'+esc(k)+'"'+(k===String(selected)?' selected':'')+'>'+esc(v)+'</option>').join('');
export async function data(file){const res=await fetch('/herramientas/datos/'+file+'.json');if(!res.ok)throw Error('No se pudo cargar '+file);return res.json()}
export const material=(code,t,s)=>'/?materia='+encodeURIComponent(code)+'&mencion='+encodeURIComponent(t)+'&semestre='+semester(s,t)+'#catalogo';
export function subjectTitle(s,t){return esc(name(s,t))}
export const embedded=new URL(location.href).searchParams.get('embed')==='1'&&window.parent!==window;
export function common(){
 if(embedded){
  document.documentElement.classList.add('embedded');
  const main=document.querySelector('main');let last=0;
  const height=()=>{const h=Math.ceil(main.getBoundingClientRect().height)+4;if(h>4&&h!==last){last=h;window.parent.postMessage({type:'etn-tool-height',height:h},location.origin)}};
  if('ResizeObserver' in window)new ResizeObserver(height).observe(main);
  window.addEventListener('resize',height);window.addEventListener('load',height);requestAnimationFrame(height);
  document.addEventListener('click',e=>{const a=e.target.closest('a');if(a&&a.origin===location.origin&&a.pathname==='/'&&!a.target)a.target='_top'},true);
 }

 const sel=$('theme');let theme='dark';try{theme=localStorage.getItem('etn-theme')||'dark'}catch{}
 if(!['dark','light','violet','pcb','amber'].includes(theme))theme='dark';
 document.documentElement.dataset.theme=theme;sel.value=theme;sel.onchange=()=>{document.documentElement.dataset.theme=sel.value;try{localStorage.setItem('etn-theme',sel.value)}catch{}};
 window.addEventListener('storage',event=>{if(event.key==='etn-theme'&&['dark','light','violet','pcb','amber'].includes(event.newValue)){document.documentElement.dataset.theme=event.newValue;sel.value=event.newValue;}});
 const track=$('track');track.innerHTML=options(tracks,read('etn-tools-track','control'));if(!track.value)track.value='control';track.addEventListener('change',()=>save('etn-tools-track',track.value));
}
export function notice(message,type=''){const n=$('notice');n.textContent=message;n.className='notice '+type;n.hidden=!message}
export function fail(error){notice('No se pudieron cargar los datos. Recarga la página. '+error.message,'danger');console.error(error)}
