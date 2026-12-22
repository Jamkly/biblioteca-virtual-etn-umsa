'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const section=$('programSection'),details=$('programDetails'),choice=$('programChoice');
  const viewer=$('programViewer'),canvas=$('programCanvas'),loading=$('programLoading');
  const prev=$('programPrev'),next=$('programNext'),zoomOut=$('programZoomOut'),zoomIn=$('programZoomIn'),zoomReset=$('programZoomReset');
  let subjectKey='',items=[],item=null,page=1,zoom=1,modulePromise,task=null,pdfPromise=null,renderTask=null,job=0,resizeTimer;
  function cancelRender(){
    job++;if(renderTask){try{renderTask.cancel()}catch{}renderTask=null;}
  }
  function release(){
    cancelRender();const old=task;task=null;pdfPromise=null;
    if(old)old.destroy().catch(()=>{});
    canvas.hidden=true;canvas.width=1;canvas.height=1;canvas.style.removeProperty('width');
    viewer.setAttribute('aria-busy','false');loading.hidden=true;
  }
  function syncControls(){
    const pages=item?.pages||1;
    prev.disabled=page<=1;next.disabled=page>=pages;
    $('programPageLabel').textContent='Página '+page+' de '+pages;
    zoomOut.disabled=zoom<=.75;zoomIn.disabled=zoom>=2;
    zoomReset.textContent=Math.round(zoom*100)+' %';
    if(item){
      $('programFull').href=item.url+'#page='+page;
      $('programDownload').href=item.url;
      $('programDownload').download=item.filename;
      canvas.setAttribute('aria-label','Programa analítico · '+item.label+' · página '+page);
    }
  }
  async function getPdf(ticket){
    if(!pdfPromise){
      const url=item.url;
      modulePromise??=import('./pdf/pdf.js').catch(error=>{modulePromise=null;throw error;});
      const pdfjs=await modulePromise;
      if(ticket!==job||!details.open||item?.url!==url)return null;
      if(!pdfPromise){
        pdfjs.GlobalWorkerOptions.workerSrc='./assets/pdf/pdf.worker.js';
        task=pdfjs.getDocument({url,isEvalSupported:false});
        pdfPromise=task.promise;
      }
    }
    return pdfPromise;
  }
  async function paint(resetScroll=true){
    if(!item||!details.open||section.hidden)return;
    cancelRender();const ticket=job;
    syncControls();if(resetScroll){viewer.scrollTop=0;viewer.scrollLeft=0}
    viewer.setAttribute('aria-busy','true');loading.hidden=false;loading.textContent='Cargando página…';
    try{
      const pdf=await getPdf(ticket);if(!pdf||ticket!==job)return;
      const p=await pdf.getPage(page);if(ticket!==job)return;
      const base=p.getViewport({scale:1}), cssWidth=Math.min(800,Math.max(1,viewer.clientWidth-22))*zoom;
      const scale=cssWidth/base.width*Math.min(window.devicePixelRatio||1,1.8);
      const viewport=p.getViewport({scale});
      const buffer=document.createElement('canvas');buffer.width=Math.ceil(viewport.width);buffer.height=Math.ceil(viewport.height);
      const painting=p.render({canvasContext:buffer.getContext('2d'),viewport});renderTask=painting;
      await painting.promise;if(ticket!==job)return;
      renderTask=null;canvas.width=buffer.width;canvas.height=buffer.height;
      canvas.style.width=Math.round(cssWidth)+'px';canvas.getContext('2d').drawImage(buffer,0,0);
      canvas.hidden=false;loading.hidden=true;
    }catch(error){
      if(ticket!==job)return;
      release();loading.hidden=false;loading.textContent='No se pudo mostrar la vista previa. Puedes abrir o descargar el PDF.';
      console.warn('Programa analítico:',error);
    }finally{if(ticket===job)viewer.setAttribute('aria-busy','false')}
  }
  function selectItem(index){
    release();item=items[index]||null;page=1;zoom=1;choice.value=String(index);syncControls();
    if(details.open)paint();
  }
  function setSubject(subject,mention){
    const key=subject?subject.code+'|'+mention:'';
    if(key===subjectKey)return;subjectKey=key;
    details.open=false;release();item=null;items=subject?.programs||[];
    section.hidden=!subject;if(!subject)return;
    $('programPending').hidden=items.length>0;details.hidden=!items.length;
    if(!items.length)return;
    const labOnly=items.every(p=>p.kind==='lab');
    $('programStatus').textContent=labOnly?'Solo laboratorio':'Disponible';
    $('programSummary').textContent=labOnly?'Falta el programa general':items.length===1?items[0].pages+' '+(items[0].pages===1?'página':'páginas')+' · PDF':items.length+' documentos · Selecciona una versión';
    const note=subject.programNote||'';
    $('programNote').textContent=note;$('programNote').hidden=!note;
    choice.replaceChildren(...items.map((p,i)=>{
      const o=document.createElement('option');o.value=String(i);o.textContent=p.label+' · '+p.pages+' '+(p.pages===1?'página':'páginas');return o;
    }));$('programChoiceWrap').hidden=items.length<2;
    let index=mention?items.findIndex(p=>p.track===mention):-1;
    if(index<0)index=Math.max(0,items.findIndex(p=>!p.track&&p.kind==='general'));
    selectItem(index);
  }
  details.addEventListener('toggle',()=>{if(details.open&&item)paint();else release()});
  choice.addEventListener('change',()=>selectItem(Number(choice.value)));
  prev.addEventListener('click',()=>{if(item&&page>1){page--;paint()}});
  next.addEventListener('click',()=>{if(item&&page<item.pages){page++;paint()}});
  function setZoom(value){zoom=Math.min(2,Math.max(.75,value));paint(false)}
  zoomOut.addEventListener('click',()=>setZoom(zoom-.25));zoomIn.addEventListener('click',()=>setZoom(zoom+.25));zoomReset.addEventListener('click',()=>setZoom(1));
  window.addEventListener('resize',()=>{if(details.open&&item){clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>paint(false),180)}},{passive:true});
  window.ETN_PROGRAMS={setSubject};
})();
