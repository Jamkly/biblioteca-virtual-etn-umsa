/* Funcionalidades integradas v4 + v5; conserva la aplicación v4 sin reemplazarla. */
(() => {
  const $ = id => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0, lastTime=0, palette=null, background=null, targetX=.5, markerX=.5;
  let currentSemester=1, artCache=new Map(), rafActive=false, scheduleDoc=null, scheduleJob=0;
  const source='./horarios/horarios-I-2026.pdf';
  const pages={1:1,2:2,3:3,4:4,5:5,6:6,7:7,8:10,9:13,10:16};
  const tracks={7:{control:7,computacion:8,telecom:9},8:{control:10,computacion:11,telecom:12},9:{control:13,computacion:14,telecom:15},10:{control:16,computacion:17,telecom:18}};
  const safeMotion=()=>!reduced.matches && !document.documentElement.classList.contains('motion-off');
  function getPalette(){ return window.ETN_ART?.colors(); }
  function redrawArts(){
    const art=window.ETN_ART;if(!art)return;
    palette=getPalette();
    document.querySelectorAll('.subject-art').forEach(canvas=>{
      const code=canvas.dataset.artCode;
      const catalog=window.ETN_CATALOG;
      const subject=catalog?.subjects?.find(s=>s.code===code);
      if(!subject)return;
      try{art.draw(canvas,subject,2,palette,.59)}catch(e){console.debug('Ilustración omitida',code,e)}
    });
  }
  window.addEventListener('etn:subjects-rendered',()=>{redrawArts();drawSemesterWave()});
  function drawSemesterWave(now=0){
    const svg=$('semesterSignal'), path=$('semesterSignalPath');
    if(!svg||!path)return;
    const w=svg.clientWidth||750,h=54,n=10;
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
    const position=(currentSemester-.5)/n*w;
    targetX=position;
    if(!safeMotion())markerX=targetX;
    markerX+=(targetX-markerX)*.13;
    let d='M0 27';
    for(let x=0;x<=w+4;x+=3){
      const t=(x-markerX)/Math.max(24,w*.05);
      const envelope=Math.exp(-t*t);
      const amp=21*envelope*Math.sin((x-markerX)/Math.max(3,w*.009)-now*2.4);
      d+=`L${x.toFixed(1)} ${(27-amp).toFixed(2)}`;
    }
    path.setAttribute('d',d);
  }
  window.addEventListener('etn:semester-change',e=>{
    const n=Number(e.detail.semester);if(n>=1&&n<=10)currentSemester=n;
    if(n>=1&&n<=10) { $('scheduleTerm').value=String(n);syncSchedule(); }
    drawSemesterWave();
  });
  function tick(ts){
    if(ts-lastTime>=33){
      lastTime=ts;
      if(safeMotion()){
        if(background&&palette)background(ts/1000,palette);
        drawSemesterWave(ts/1000);
      } else if(!safeMotion()&&background&&palette){background(2,palette);drawSemesterWave(2);}
    }
    if(!reduced.matches)frame=requestAnimationFrame(tick);else rafActive=false;
  }
  function startCanvas(){
    if(!window.ETN_ART)return;
    palette=getPalette();
    background=window.ETN_ART.background($('ambientBg'));
    redrawArts();
    if(!rafActive){rafActive=true;frame=requestAnimationFrame(tick)}
    if(reduced.matches||!safeMotion()){background(2,palette);drawSemesterWave(2)}
  }
  function observeUI(){
    const observer=new MutationObserver(()=>{
      palette=getPalette();
      redrawArts();
      if(background&&!safeMotion())background(2,palette);
      if(!safeMotion())drawSemesterWave(2);
    });
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','class','data-effects']});
    window.addEventListener('resize',()=>{
      palette=getPalette();redrawArts();drawSemesterWave(0);
      if(background&&!safeMotion())background(2,palette);
    },{passive:true});
    reduced.addEventListener('change',()=>{
      if(!reduced.matches&&!rafActive){rafActive=true;frame=requestAnimationFrame(tick)}
      else{cancelAnimationFrame(frame);rafActive=false;background?.(2,palette);drawSemesterWave(0)}
    });
  }
  function numeral(n){return String(n).padStart(5,'0').replace(/\B(?=(\d{3})+(?!\d))/g,' ');}
  async function visits(){
    const status=$('visitStatus'),digits=$('visitDigits');
    let last='';try{last=localStorage.getItem('etn-visit-day')||'';}catch{}
    const today=new Date().toLocaleDateString('en-CA',{timeZone:'America/La_Paz'});
    try{
      const response=await fetch('./api/visitas',{method:last===today?'GET':'POST',cache:'no-store'});
      if(!response.ok)throw Error('Sin conexión D1');
      const value=await response.json();
      if(!Number.isFinite(value.total))throw Error('Respuesta inválida');
      try{localStorage.setItem('etn-visit-day',today)}catch{}
      const final=numeral(value.total);status.textContent='Visitas registradas · Estadística general';
      if(!safeMotion()){digits.textContent=final;return}
      const start=performance.now(),n=value.total;
      function count(time){
        const f=Math.min(1,(time-start)/850),k=1-Math.pow(1-f,3);
        digits.textContent=numeral(Math.round(n*k));
        if(f<1)requestAnimationFrame(count);
      }requestAnimationFrame(count);
    }catch{digits.textContent='—';status.textContent='Contador disponible al vincular DB en Cloudflare D1';}
  }
  let pdfModule;function pdfLib(){return pdfModule??=import('./pdf/pdf.js');}
  async function pdfDocument(){
    if(scheduleDoc)return scheduleDoc;
    const pdf=await pdfLib();if(!pdf)throw Error('Librería PDF no disponible');
    pdf.GlobalWorkerOptions.workerSrc='./assets/pdf/pdf.worker.js';
    scheduleDoc=await pdf.getDocument(source).promise;
    return scheduleDoc;
  }
  async function renderSchedule(pageNumber){
    const job=++scheduleJob,canvas=$('scheduleCanvas'),loading=$('scheduleLoading');
    loading.hidden=false;
    $('schedulePageLabel').textContent=`Página ${pageNumber} de 18 · I / 2026`;
    try{
      const doc=await pdfDocument();if(job!==scheduleJob)return;
      const page=await doc.getPage(pageNumber);if(job!==scheduleJob)return;
      const dpr=Math.min(devicePixelRatio||1,2),width=Math.max(320,canvas.parentElement.clientWidth-26);
      const base=page.getViewport({scale:1}),scale=Math.min(2.7,(width/base.width))*dpr;
      const viewport=page.getViewport({scale});
      const temporary=document.createElement('canvas');temporary.width=Math.round(viewport.width);temporary.height=Math.round(viewport.height);
      await page.render({canvasContext:temporary.getContext('2d'),viewport}).promise;
      if(job!==scheduleJob)return;
      canvas.width=temporary.width;canvas.height=temporary.height;
      canvas.getContext('2d').drawImage(temporary,0,0);
      loading.hidden=true;
    }catch(error){if(job!==scheduleJob)return;loading.textContent='No se pudo mostrar el horario. Utiliza «Ver PDF completo».';
      console.warn('Horario:',error);}
  }
  function syncSchedule(){
    const semester=Number($('scheduleTerm').value),track=$('scheduleTrack').value;
    $('scheduleTrackWrap').hidden=semester<=6;
    const page=tracks[semester]?.[track]||pages[semester]||1;
    const name=['Control','Sistemas de Computación','Telecomunicaciones'][['control','computacion','telecom'].indexOf(track)];
    $('scheduleCurrent').textContent=`${semester}.º semestre${semester>=7?' · '+name:''}`;
    $('scheduleFull').href=source+'#page='+page;
    $('scheduleDownload').href=source;
    renderSchedule(page);
  }
  function schedules(){
    $('scheduleTerm').addEventListener('change',syncSchedule);
    $('scheduleTrack').addEventListener('change',syncSchedule);
    $('schedulePrev').addEventListener('click',()=>{$('scheduleTerm').value=String(Math.max(1,Number($('scheduleTerm').value)-1));syncSchedule()});
    $('scheduleNext').addEventListener('click',()=>{$('scheduleTerm').value=String(Math.min(10,Number($('scheduleTerm').value)+1));syncSchedule()});
    const obs=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){obs.disconnect();syncSchedule()}
    },{rootMargin:'250px'});
    obs.observe($('horarios'));
  }
  function init(){
    observeUI();startCanvas();visits();schedules();drawSemesterWave();
    // Selección inicial basada en la vista del catálogo, si existe.
    const selected=document.querySelector('#semesterGrid button[aria-pressed="true"]');
    if(selected?.dataset.semester)currentSemester=Number(selected.dataset.semester)||1;
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
