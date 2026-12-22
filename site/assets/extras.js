/* Funcionalidades integradas v4 + v5; conserva la aplicación v4 sin reemplazarla. */
(() => {
  const $ = id => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0, lastTime=0, palette=null, background=null, pageBackground=null, heroVisible=true, waveVisible=true, targetX=.5, markerX=.5;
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
  const scheduleMention={control:'control',telecomunicaciones:'telecom',sistemas:'computacion'};
  window.addEventListener('etn:semester-change',e=>{
    const n=Number(e.detail.semester);
    const track=scheduleMention[e.detail.mention];
    if(track)$('scheduleTrack').value=track;
    if(n>=1&&n<=10)currentSemester=n;
    if(n>=1&&n<=10) { $('scheduleTerm').value=String(n);syncSchedule(); }
    else if(track&&Number($('scheduleTerm').value)>=7)syncSchedule();
    drawSemesterWave();
  });
  // El fondo general existe en todas las secciones; la portada solo se
  // redibuja cuando está en pantalla. Se detiene al pausar u ocultar la pestaña.
  function drawAmbient(time){
    if(!palette)return;
    if(heroVisible)background?.(time,palette);
    pageBackground?.(time,palette);
    if(waveVisible)drawSemesterWave(time);
  }
  function tick(ts){
    if(!safeMotion()||document.hidden){rafActive=false;return;}
    const subtle=document.documentElement.dataset.effects==='subtle';
    if(ts-lastTime>=(subtle?66:41)){
      lastTime=ts;
      drawAmbient(ts/1000*(subtle ? .55:1));
    }
    frame=requestAnimationFrame(tick);
  }
  function syncAmbient(){
    if(safeMotion()&&!document.hidden){
      if(!rafActive){rafActive=true;frame=requestAnimationFrame(tick);}
    }else{
      cancelAnimationFrame(frame);rafActive=false;
      if(!document.hidden)drawAmbient(2);
    }
  }
  function startCanvas(){
    if(!window.ETN_ART)return;
    palette=getPalette();
    background=window.ETN_ART.background($('ambientBg'),true);
    pageBackground=window.ETN_ART.background($('pageAmbient'));
    redrawArts();
    if('IntersectionObserver' in window){
      new IntersectionObserver(entries=>{
        heroVisible=entries[0].isIntersecting;
        if(heroVisible&&!safeMotion())drawAmbient(2);
      }).observe(document.querySelector('.hero'));
      new IntersectionObserver(entries=>{waveVisible=entries[0].isIntersecting;if(waveVisible&&!safeMotion())drawSemesterWave(2);}).observe($('semesterSignal'));
    }
    drawAmbient(0);syncAmbient();
  }
  function observeUI(){
    let previousTheme=document.documentElement.dataset.theme;
    const observer=new MutationObserver(()=>{
      const theme=document.documentElement.dataset.theme;
      if(theme!==previousTheme){previousTheme=theme;palette=getPalette();redrawArts();}
      syncAmbient();
    });
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','class','data-effects']});
    window.addEventListener('resize',()=>{
      palette=getPalette();redrawArts();drawAmbient(safeMotion()?performance.now()/1000:2);
    },{passive:true});
    reduced.addEventListener('change',syncAmbient);
    document.addEventListener('visibilitychange',syncAmbient);
  }
  function numeral(n){return n<100000?String(n).padStart(5,'0'):new Intl.NumberFormat('es-BO').format(n);}
  async function visits(){
    const status=$('visitStatus'),digits=$('visitDigits'),state=$('visitState');
    let last='';try{last=localStorage.getItem('etn-visit-day')||'';}catch{}
    const today=new Date().toLocaleDateString('en-CA',{timeZone:'America/La_Paz'});
    try{
      const response=await fetch('./api/visitas',{method:last===today?'GET':'POST',cache:'no-store'});
      if(!response.ok)throw Error('Sin conexión D1');
      const value=await response.json();
      if(!Number.isSafeInteger(value.total)||value.total<0)throw Error('Respuesta inválida');
      try{localStorage.setItem('etn-visit-day',today)}catch{}
      const final=numeral(value.total);
      state.dataset.state='ready';status.textContent='Registro actualizado';
      digits.dataset.wide=String(final.length>7);
      digits.setAttribute('aria-label',value.total+' visitas registradas');
      if(!safeMotion()||document.hidden){digits.textContent=final;return}
      const start=performance.now(),n=value.total;
      function count(time){
        if(!safeMotion()||document.hidden){digits.textContent=final;return}
        const f=Math.min(1,(time-start)/650),k=1-Math.pow(1-f,3);
        digits.textContent=numeral(Math.round(n*k));
        if(f<1)requestAnimationFrame(count);
      }requestAnimationFrame(count);
    }catch{digits.textContent='—';state.dataset.state='error';status.textContent='No se pudo consultar el contador';}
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
      const doc=await pdfDocument();if(job!==scheduleJob||$("horarios").hidden)return;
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
    if(!$("horarios").hidden)renderSchedule(page);
  }
  function schedules(){
    $('scheduleTerm').addEventListener('change',syncSchedule);
    $('scheduleTrack').addEventListener('change',syncSchedule);
    $('schedulePrev').addEventListener('click',()=>{$('scheduleTerm').value=String(Math.max(1,Number($('scheduleTerm').value)-1));syncSchedule()});
    $('scheduleNext').addEventListener('click',()=>{$('scheduleTerm').value=String(Math.min(10,Number($('scheduleTerm').value)+1));syncSchedule()});
    const obs=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting))syncSchedule()
    },{rootMargin:'250px'});
    obs.observe($('horarios'));
  }
  // El pensum conserva el PDF original y comparte el motor de Horarios.
  const pensumSource='./pensum/plan-de-estudios.pdf';
  let pensumDocPromise, pensumJob=0, pensumStarted=false, pensumResize;
  async function pensumDocument(){
    if(!pensumDocPromise){
      pensumDocPromise=(async()=>{
        const pdf=await pdfLib();
        pdf.GlobalWorkerOptions.workerSrc='./assets/pdf/pdf.worker.js';
        return pdf.getDocument(pensumSource).promise;
      })().catch(error=>{pensumDocPromise=null;throw error;});
    }
    return pensumDocPromise;
  }
  async function renderPensum({resetScroll=true}={}){
    if($("pensum").hidden)return;
    pensumStarted=true;
    const select=$('pensumPage'),n=Number(select.value),canvas=$('pensumCanvas');
    const viewer=$('pensumViewer'),loading=$('pensumLoading'),job=++pensumJob;
    $('pensumPageLabel').textContent='Página '+n+' de 9';
    canvas.setAttribute('aria-label','Plan de estudios · '+select.selectedOptions[0].textContent);
    $('pensumPrev').disabled=n<=1;$('pensumNext').disabled=n>=9;
    $('pensumFull').href=pensumSource+'#page='+n;
    if(resetScroll)viewer.scrollTop=0;
    viewer.setAttribute('aria-busy','true');loading.textContent='Cargando pensum…';loading.hidden=false;
    try{
      const doc=await pensumDocument();if(job!==pensumJob)return;
      const page=await doc.getPage(n);if(job!==pensumJob||$("pensum").hidden)return;
      const base=page.getViewport({scale:1});
      const width=Math.min(780,Math.max(1,viewer.clientWidth-28));
      const viewport=page.getViewport({scale:width/base.width*Math.min(devicePixelRatio||1,2)});
      const buffer=document.createElement('canvas');buffer.width=Math.ceil(viewport.width);buffer.height=Math.ceil(viewport.height);
      await page.render({canvasContext:buffer.getContext('2d'),viewport}).promise;
      if(job!==pensumJob)return;
      canvas.width=buffer.width;canvas.height=buffer.height;canvas.getContext('2d').drawImage(buffer,0,0);
      loading.hidden=true;
    }catch(error){
      if(job!==pensumJob)return;
      loading.textContent='No se pudo mostrar el pensum. Utiliza «Ver PDF completo».';
      console.warn('Pensum:',error);
    }finally{if(job===pensumJob)viewer.setAttribute('aria-busy','false');}
  }
  function pensum(){
    const select=$('pensumPage');
    select.addEventListener('change',()=>renderPensum());
    function go(delta){
      select.value=String(Math.min(9,Math.max(1,Number(select.value)+delta)));
      renderPensum();
    }
    $('pensumPrev').addEventListener('click',()=>go(-1));
    $('pensumNext').addEventListener('click',()=>go(1));
    if('IntersectionObserver' in window){
      const observer=new IntersectionObserver(entries=>{
        if(entries.some(e=>e.isIntersecting)){
          renderPensum({resetScroll:!pensumStarted});
        }
      },{rootMargin:'200px'});
      observer.observe($('pensum'));
    }else renderPensum();
    let oldWidth=window.innerWidth;
    window.addEventListener('resize',()=>{
      if(!pensumStarted||oldWidth===window.innerWidth)return;
      oldWidth=window.innerWidth;
      clearTimeout(pensumResize);pensumResize=setTimeout(()=>renderPensum({resetScroll:false}),180);
    },{passive:true});
  }
  function init(){
    const selectedTrack=scheduleMention[$('mentionFilter')?.value];if(selectedTrack)$('scheduleTrack').value=selectedTrack;
    const initialSemester=document.querySelector('#semesterGrid button[aria-pressed="true"]')?.dataset.semester;if(initialSemester)$('scheduleTerm').value=initialSemester;
    observeUI();startCanvas();visits();schedules();pensum();drawSemesterWave();
    // Selección inicial basada en la vista del catálogo, si existe.
    const selected=document.querySelector('#semesterGrid button[aria-pressed="true"]');
    if(selected?.dataset.semester)currentSemester=Number(selected.dataset.semester)||1;
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
