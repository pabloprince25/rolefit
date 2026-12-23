'use strict';
const $ = id => document.getElementById(id);
const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function icon(name,extra='') {
  return '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="icon '+extra+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'+shapes[name]+'</svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon,el.className));
const storage = {get(key, other=''){try{return localStorage.getItem('rolefit.'+key)||other}catch{return other}}, set(key,value){try{localStorage.setItem('rolefit.'+key,value);return true}catch{return false}}};
function setTheme(mode) {
  document.documentElement.classList.toggle('light',mode==='light');
  $('theme').innerHTML=icon(mode==='light'?'Moon':'Sun');
  $('theme').title='Switch to '+(mode==='light'?'dark':'light')+' mode';
  $('theme').setAttribute('aria-label',$('theme').title);
}
setTheme(storage.get('mode','dark'));
$('theme').onclick=()=>{const next=document.documentElement.classList.contains('light')?'dark':'light';setTheme(next);storage.set('mode',next)};

// A continuous bundle of contour lines, drawn at display resolution.
function drawWave(){
  const el=$('ribbon'), c=el.getContext('2d');
  if (!el.clientWidth) return;
  const scale=Math.min(window.devicePixelRatio||1,2)*1.35;
  el.width=Math.ceil(el.clientWidth*scale);el.height=Math.ceil(el.clientHeight*scale);
  c.scale(el.width/900,el.height/280);
  const aura=(cx,cy,x,y,col)=>{
    c.save();c.translate(cx,cy);c.scale(x,y);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,col);g.addColorStop(1,'#3931c000');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  aura(618,106,305,134,'#604bff25');aura(791,92,245,117,'#2776fa20');
  const g=c.createLinearGradient(0,0,900,0);
  [[0,'#6555ff00'],[.18,'#7952fa11'],[.36,'#9560ff70'],[.55,'#a66dffe0'],[.72,'#7861ffbb'],[.9,'#468cffad'],[1,'#6c82ff55']].forEach(([v,col])=>g.addColorStop(v,col));
  c.strokeStyle=g;
  const wave=(x,t)=>146-0.052*x+44*Math.sin(x/93+0.74+t*2.8)+10*Math.sin(x/61-0.4+t*2)+Math.cos(x/174+1.07)*37*(1-t)+65*(t-.5);
  for(let i=0;i<=41;i++){
    const t=i/41;c.lineWidth=.91;c.globalAlpha=.37+.44*Math.pow(Math.cos(t*Math.PI),2);
    c.beginPath();
    for(let x=0;x<=904;x+=2)c.lineTo(x,wave(x,t));
    c.stroke();
  }
  c.globalAlpha=1;
  for(const [x,t,r,col] of [[322,.17,2,'#bc96ff'],[440,.85,2.4,'#c598ff'],[532,.07,1.8,'#c4b4ff'],[628,.96,2.5,'#beabff'],[765,.12,2.3,'#8fbaff'],[864,.66,2,'#79baff']]){
    const y=wave(x,t);aura(x,y,18,18,col+'68');c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
  }
}
drawWave();
if (window.ResizeObserver) new ResizeObserver(drawWave).observe($('ribbon'));
else window.addEventListener('resize',drawWave);

const {wordCount} = CVEngine;
let wordSource=null,pdfSource=null,current=null,saved=[],mode='upload',fileName='',loading=false,activeTab='overview',page='editor',lastPage='editor';
let noticeTimer;
function toast(message){
  clearTimeout(noticeTimer);$('toast').textContent=message;$('toast').hidden=false;
  noticeTimer=setTimeout(()=>$('toast').hidden=true,4100);
}
function modal(title,body,action,callback,cancel='Cancel'){
  $('modalTitle').textContent=title;$('modalBody').innerHTML=body;
  $('modalButtons').innerHTML=action?'<button class="secondary" id="cancelDialog">'+esc(cancel)+'</button><button class="primary" id="dialogOk">'+esc(action)+'</button>':'<button class="primary" id="dialogOk">Got it</button>';
  if($('cancelDialog'))$('cancelDialog').onclick=()=>$('modal').close();
  $('dialogOk').onclick=()=>{ if(callback?.()===false)return;$('modal').close()};
  $('modal').showModal();
  $('modal').scrollTop=0;
}
$('closeModal').onclick=()=>$('modal').close();
$('modal').addEventListener('click',e=>{
  if(e.target!==$('modal'))return;
  const r=e.target.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('modal').close();
});
function how(){
  modal('How Rolefit works',
    '<ol class="help-steps"><li><strong>Add your CV and job advert.</strong> Upload a PDF, DOCX or TXT file, or paste your CV. Copy the full job description into the second box.</li>'+
    '<li><strong>Check your match.</strong> See which requirements your CV covers. Open any of the three sections for more detail.</li>'+
    '<li><strong>Review your drafts.</strong> Choose Updated CV or Cover letter. Use Personalise to add your motivation and a real example. Check the suggested wording, then download. Your original file stays unchanged.</li></ol>'+
    '<details class="help-detail"><summary>Files and privacy</summary><p>Everything runs in your browser without AI. Only Save stores a report on this device. It includes both drafts, your letter notes, the advert, your CV text and the original Word file if supplied. Anyone using this browser profile can view it. Remove saved reports in Saved.</p>'+
    '<p>Scanned PDFs need text recognition first. Check the reading order with Review text. Use Choose pages to select one CV from a longer PDF. New PDFs use one column. To keep a Word layout, upload a DOCX and choose Word when downloading.</p></details>'+
    '<details class="help-detail"><summary>How the score works</summary>'+scoreExplanation()+'</details>');
}
function scoreExplanation(){
  return '<p>Rolefit estimates how closely your text matches the advert. An employer may use different checks.</p>'+
    '<ul><li><strong>65 points</strong> for matching job requirements. Essential terms carry three times the weight of desirable ones. Other terms count double.</li>'+
    '<li><strong>20 points</strong> for examples showing how you used a skill, or a relevant qualification.</li>'+
    '<li><strong>15 points</strong> for five basic CV checks.</li></ul>'+
    '<p>Repeated keywords earn no extra points. Changes to layout or order alone leave the score unchanged.</p>';
}
$('help').onclick=how;
function show(view){
  if(view==='saved'&&page!=='saved')lastPage=page;
  $('toast').hidden=true;
  page=view;
  for(const key of ['editor','report','saved'])$(key).hidden=key!==view;
  if(view==='saved')$('savedNav').setAttribute('aria-current','page');
  else $('savedNav').removeAttribute('aria-current');
  document.title='Rolefit | '+({editor:'Tailor your CV',saved:'Saved reports',report:'Match report'})[view];
  window.scrollTo(0,0);
  $(view).querySelector('h1')?.focus({preventScroll:true});
}
function fieldError(key,message=''){
  $(key+'Error').hidden=!message;$(key+'Error').textContent=message;
  $(key+'Panel').classList.toggle('invalid',!!message);
  $(key).setAttribute('aria-invalid',String(!!message));
}
function updateForm(){
  const any=!!($('cv').value||$('job').value);
  for(const key of ['cv','job']){
    const n=wordCount($(key).value);
    $(key+'Count').textContent=n.toLocaleString('en-GB')+(n===1?' word':' words');
    $('clear'+(key==='cv'?'Cv':'Job')).hidden=!$(key).value;
    $(key+'Panel').classList.toggle('ready',n>0);
    $(key+'Count').hidden=!n;
    if(key==='job')$('pasteJob').hidden=n>0;
  }
  $('pasteMode').textContent=$('cv').value?'Review text':'Paste instead';
  $('uploadMode').textContent=$('cv').value?'File options':'Upload a file';
  $('example').hidden=any;$('reset').hidden=!any;$('resume').hidden=!current;
  $('analyse').querySelector('span').textContent=loading?'Reading CV…':current?'Check again':'Check CV match';
}
function renderFile(){
  $('drop').hidden=loading||!!$('cv').value;
  $('fileStatus').hidden=!$('drop').hidden;
  if(loading){
    $('fileStatus').innerHTML=icon('FileSearch')+'<h3>'+esc(pendingUpload.name)+'</h3>'+
      '<div class="upload-track" aria-hidden="true"><span style="animation-duration:'+UPLOAD_BUFFER_MS+'ms"></span></div>'+
      '<p id="uploadTime" role="status">Reading CV text on this device…</p>'+
      '<button type="button" class="small secondary" id="cancelUpload">Cancel</button>';
    $('cancelUpload').onclick=()=>{finishUpload(pendingUpload);toast('File selection cancelled.')};
    return;
  }
  if(!$('cv').value)return;
  const multi=pdfSource?.pages?.length>1;
  const pdfNote=multi?pdfSource.selected.length+' of '+pdfSource.pages.length+' pages selected':'PDF · Single-column export';
  $('fileStatus').innerHTML=icon('FileCheck2')+'<h3>'+esc(fileName||'CV text')+'</h3><p>'+wordCount($('cv').value).toLocaleString('en-GB')+' words · '+(wordSource?'Original Word layout':pdfSource?pdfNote:'Ready to compare')+'</p>'+
    (multi?'<button type="button" id="choosePages" class="link">Choose pages</button>':'')+
    '<div class="flex"><button type="button" class="small secondary" id="replaceFile">Replace file</button><button type="button" class="icon-button" id="removeFile" aria-label="Remove CV" title="Remove CV">'+icon('Trash2')+'</button></div>';
  if(multi)$('choosePages').onclick=()=>choosePages(pdfSource,fileName);
  $('replaceFile').onclick=()=>$('file').click();
  $('removeFile').onclick=()=>clearField('cv');
}
function changeMode(next,focus=false){
  mode=next;$('uploadMode').hidden=next==='upload';$('pasteMode').hidden=next==='paste';
  $('uploadArea').hidden=next!=='upload';$('pasteArea').hidden=next!=='paste';
  fieldError('cv');if(next==='upload')renderFile();
  if(focus&&next==='paste')$('cv').focus();
}
function clearField(key){
  $(key).value='';fieldError(key);
  if(key==='cv'){fileName='';wordSource=null;pdfSource=null;$('file').value='';renderFile()}
  updateForm();(key==='cv'&&mode==='upload'?$('drop'):$(key)).focus();
}
function setInputs(cv,job,source=null,isPdf=false){
  wordSource=source;pdfSource=isPdf?{}:null;
  $('cv').value=cv;$('job').value=job;$('file').value='';fileName='';
  fieldError('cv');fieldError('job');
  changeMode(cv?'paste':'upload');updateForm();
}
function clearAll(){
  modal('Start over?','<p>This clears the inputs and the current unsaved report, including your CV and letter edits. Saved copies stay on this device.</p>','Clear all',()=>{
    current=null;activeTab='overview';setInputs('','');$('report').replaceChildren();show('editor');
  });
}
$('uploadMode').onclick=()=>{
  changeMode('upload');
  ($('cv').value?$('replaceFile'):$('drop')).focus();
};
$('pasteMode').onclick=()=>changeMode('paste',true);
$('drop').onclick=()=>$('file').click();
$('clearCv').onclick=()=>clearField('cv');
$('clearJob').onclick=()=>clearField('job');
for(const key of ['cv','job']){
  $(key).oninput=()=>{fieldError(key);updateForm();if(key==='cv'){
    fileName='';
    if(pdfSource)pdfSource={};
    if(!$('cv').value.trim()){wordSource=null;pdfSource=null}
  }};
}
$('cv').addEventListener('beforeinput',event=>{
  const area=$('cv');
  if(event.inputType==='insertFromPaste'&&area.selectionStart===0&&area.selectionEnd===area.value.length){wordSource=null;pdfSource=null}
});
$('pasteJob').onclick=async()=>{
  const input=$('job');
  try{
    const pasted=await navigator.clipboard.readText();
    if(!pasted.trim())throw Error();
    if(pasted.length>120000){fieldError('job','Paste up to 120,000 characters from the main advert.');return}
    const use=()=>{input.value=pasted;fieldError('job');updateForm();input.focus()};
    if(input.value.trim()&&pasted!==input.value)modal('Replace job description?','<p>This will overwrite the text already in this field.</p>','Replace',use);
    else use();
  }catch{input.focus();toast('Paste into the selected field using Ctrl+V, ⌘V or your device’s Paste option.')}
};
// Give the applicant a short opportunity to cancel a file selection.
const UPLOAD_BUFFER_MS=3000;
let pendingUpload=null;
function lockFile(value){
  loading=value;
  for(const key of ['analyse','uploadMode','pasteMode','drop','reset','example','savedNav','backToReport'])$(key).disabled=value;
  $('cv').readOnly=value;
  $('cvPanel').setAttribute('aria-busy',String(value));renderFile();updateForm();
}
function finishUpload(task){
  if(!task||pendingUpload!==task)return;
  clearTimeout(task.timer);
  pendingUpload=null;
  $('file').value='';
  lockFile(false);
}
function choosePages(source,name){
  const list=source.pages.map((page,i)=>{
    const preview=page.split('\n').filter(t=>t&&!/@|\d{5}|https?:|www\./i.test(t)).slice(0,4).join(' · ');
    const short=preview.length>114?preview.slice(0,111)+'…':preview||'Text available';
    return '<label class="pdf-page"><input type="checkbox" id="pdfPage'+i+'" '+(source.selected.includes(i)?'checked ':'')+(!page?'disabled ':'')+'><span><strong>Page '+(i+1)+'</strong><small>'+esc(page?short:'No selectable text')+'</small></span></label>';
  }).join('');
  const warning=source.partial?'<p class="pdf-warning">Some pages have no readable text and will be excluded. If they contain CV details, use text recognition (OCR) or paste those details before analysing.</p>':'';
  modal('Choose PDF pages','<p>'+(source.bundle?'This PDF looks like it contains several CVs. Choose the pages for one version.':'Select the pages that belong to this CV. They will be read in page order.')+'</p>'+
    warning+'<div class="pdf-pages">'+list+'</div><p class="error" id="pageError" role="alert" hidden></p>','Use selected pages',()=>{
      const selected=source.pages.flatMap((t,i)=>t&&$('pdfPage'+i).checked?[i]:[]);
      try{
        const text=Documents.fromPages(source.pages,selected);
        $('cv').value=text;$('cv').scrollTop=0;
        wordSource=null;pdfSource={...source,selected,choose:false};fileName=name;
        changeMode('upload');updateForm();
      }catch(e){$('pageError').textContent=e.message;$('pageError').hidden=false;return false}
    });
  source.selected.forEach(i=>{$('pdfPage'+i).checked=!(source.choose&&source.bundle)});
}
async function loadFile(file){
  if(!file||loading)return;
  const task={name:file.name,deadline:Date.now()+UPLOAD_BUFFER_MS,timer:null};
  pendingUpload=task;
  fieldError('cv');changeMode('upload');lockFile(true);
  try{
    const {text,word,pdf}=await Documents.read(file,true);
    function tick(){
      if(task!==pendingUpload)return;
      const left=task.deadline-Date.now();
      if(left>0){
        $('uploadTime').textContent=(pdf?.choose?pdf.pages.length+' pages':wordCount(text).toLocaleString('en-GB')+' words')+' · Ready in '+Math.ceil(left/1000)+'s';
        task.timer=setTimeout(tick,Math.min(1000,left));
        return;
      }
      if(pdf?.choose){finishUpload(task);choosePages(pdf,file.name);return}
      $('cv').value=text;$('cv').scrollTop=0;fileName=file.name;wordSource=word;pdfSource=pdf;
      finishUpload(task);
    }
    tick();
  }catch(err){
    if(pendingUpload===task){finishUpload(task);fieldError('cv',err.message)}
  }
}
$('file').onchange=e=>loadFile(e.target.files[0]);
const fileTarget=$('cvPanel');
for(const event of ['dragenter','dragover'])fileTarget.addEventListener(event,e=>{
  if(!e.dataTransfer.types.includes('Files'))return;
  e.preventDefault();fileTarget.classList.add('dragging');
});
fileTarget.addEventListener('dragleave',e=>{if(!fileTarget.contains(e.relatedTarget))fileTarget.classList.remove('dragging')});
fileTarget.addEventListener('drop',e=>{
  if(!e.dataTransfer.files.length)return;
  e.preventDefault();fileTarget.classList.remove('dragging');
  if(loading)return;
  if(e.dataTransfer.files.length!==1){fieldError('cv','Drop one CV at a time.');return}
  const file=e.dataTransfer.files[0];
  if($('cv').value.trim())modal('Replace your CV?','<p>This will replace the current CV text with the contents of the dropped file.</p>','Replace',()=>{loadFile(file)});
  else loadFile(file);
});
for(const event of ['drop','dragover'])window.addEventListener(event,e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()});
$('reset').onclick=clearAll;
$('example').onclick=()=>{
  setInputs(CVEngine.sample.cv,CVEngine.sample.job);
  $('analyse').focus({preventScroll:true});
  $('analyse').scrollIntoView({block:'nearest'});
};
$('backToReport').onclick=()=>{if(current){renderReport();show('report')}};
$('home').onclick=()=>{updateForm();show('editor')};
function leaveSaved(){
  if(page==='saved'&&lastPage==='report'&&current){renderReport();show('report')}
  else{updateForm();show('editor')}
};
$('compare').onsubmit=e=>{
  e.preventDefault();if(loading)return;
  const cv=$('cv').value.trim(),job=$('job').value.trim();
  const ce=!cv?'Upload a file or paste your CV.':!/\p{L}{2}/u.test(cv)?'Add readable text from your CV.':'';
  const je=!job?'Paste the job description to compare it with your CV.':!/\p{L}{2}/u.test(job)?'Add the responsibilities or skills from the advert.':'';
  fieldError('cv',ce);fieldError('job',je);
  if(ce||je){(ce?(mode==='upload'?(cv?$('pasteMode'):$('drop')):$('cv')):$('job')).focus();return}
  if(current&&current.cv===cv&&current.job===job){
    if(current.pdfInput!==!!pdfSource){current.pdfInput=!!pdfSource;current.asPdf=!!pdfSource;current.dirty=true}
    if(wordSource!==current.word){current.word=wordSource;current.keepWord=!!wordSource;current.dirty=true;current.templateChanged=true}
    renderReport();show('report');return;
  }
  let analysis;
  try{analysis=CVEngine.analyse(cv,job)}catch(error){fieldError('job',error.message);$('job').focus();return}
  function commit(){
    const delta=current&&current.analysis.job===analysis.job?analysis.score-current.analysis.score:null;
    const draft=CVEngine.letter(analysis);
    current={id:null,cv,job,analysis,delta,word:wordSource,keepWord:!!wordSource,pdfInput:!!pdfSource,asPdf:!!pdfSource,ids:{...analysis.ids},draft,letter:draft,dirty:true};
    prepareCv();activeTab='overview';renderReport();show('report');
  }
  if(hasEdits())modal('Replace your edits?','<p>A new comparison creates fresh CV and letter drafts. Save or download your current edits first if you want to keep them.</p>','Check again',commit);
  else commit();
};

function refreshSaved(){
  try{const items=JSON.parse(storage.get('saved','[]'));saved=Array.isArray(items)?items.filter(o=>o&&typeof o.id==='string'&&typeof o.job==='string'&&typeof o.cv==='string'&&typeof o.letter==='string'):[]}
  catch{saved=[]}
  $('savedCount').textContent=saved.length;$('savedCount').hidden=!saved.length;
}
refreshSaved();
function writeSaved(items){
  if(!storage.set('saved',JSON.stringify(items))){
    toast('Storage is unavailable or full. Download your CV and letter before leaving.');return false;
  }
  refreshSaved();return true;
}
function packOriginal(buffer){
  if(!buffer)return null;
  const all=new Uint8Array(buffer);
  let binary='';
  for(let i=0;i<all.length;i+=16384)binary+=String.fromCharCode(...all.subarray(i,i+16384));
  return btoa(binary);
}
function unpackOriginal(text){
  if(!text||typeof text!=='string'||text.length>15*1024*1024)return null;
  try{return Uint8Array.from(atob(text),c=>c.charCodeAt(0)).buffer}catch{return null}
}
function saveNow(){
  refreshSaved();
  const {cv,job,letter,ids,analysis}=current;
  const id=current.id||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
  const item={cv,job,ids,letter,letterNotes:current.letterNotes,id,score:analysis.score,at:Date.now(),updatedCv:current.updatedCv,word:packOriginal(current.word),keepWord:current.keepWord,pdfInput:!!current.pdfInput,asPdf:!!current.asPdf};
  if(!writeSaved([item,...saved.filter(o=>o.id!==id)]))return;
  current.id=id;current.dirty=false;current.templateChanged=false;current.letterSettingsChanged=false;updateSave();toast('Report saved in this browser.');
}
function saveReport(){
  if(current.id&&!current.dirty){openSaved();return}
  if((!current.id&&!saved.length)||(current.word&&(!current.id||current.templateChanged))){
    modal('Save on this device?','<p>Your CV drafts, job description, letter and personalisation notes will be stored in this browser profile. '+(current.word?'This includes a copy of the complete original Word document and its metadata. ':'')+' Other people using this profile can view them. You can remove reports in Saved.</p>','Save report',saveNow);
  }else saveNow();
}
function updateSave(){
  const clean=current.id&&!current.dirty;
  $('saveReport').innerHTML=icon('Bookmark')+(clean?'Saved':current.id?'Save changes':'Save');
  $('saveReport').className=clean?'secondary is-saved':'secondary';
  $('saveReport').title=clean?'View saved reports':'Save the full report in this browser';
}
function readSaved(entry){
  const open=()=>{
    try{
      const analysis=CVEngine.analyse(entry.cv,entry.job);
      const ids=Object.fromEntries(['name','role','company'].map(k=>[k,typeof entry.ids?.[k]==='string'?entry.ids[k]:analysis.ids[k]]));
      const word=unpackOriginal(entry.word);
      const letterNotes=Object.fromEntries(['why','story'].map(k=>[k,typeof entry.letterNotes?.[k]==='string'?entry.letterNotes[k]:'']));
      const draft=CVEngine.letter(analysis,ids,letterNotes);
      current={id:entry.id,word,keepWord:!!word&&entry.keepWord!==false,cv:entry.cv,job:entry.job,letter:typeof entry.letter==='string'?entry.letter:draft,analysis,ids,draft,letterNotes,delta:null,dirty:false};
      current.pdfInput=!!entry.pdfInput;current.asPdf=!!entry.asPdf;
      prepareCv(entry.updatedCv);setInputs(current.cv,current.job,word,current.pdfInput);activeTab='overview';renderReport();show('report');
    }catch{toast('This saved report could not be read.')}
  };
  if(hasEdits()||
    ($('cv').value.trim()&&$('cv').value.trim()!==(current?.cv||entry.cv))||
    ($('job').value.trim()&&$('job').value.trim()!==(current?.job||entry.job))){
    modal('Open saved report?','<p>This replaces the current inputs and any unsaved CV or letter edits.</p>','Open report',open);
  }else open();
}
const reportName=ids=>[ids?.role,ids?.company].filter(Boolean).join(' · ')||'Your application';
function openSaved(){
  refreshSaved();
  $('saved').innerHTML='<div class="page-head"><div><h1 tabindex="-1">Saved reports</h1><p class="page-subtitle">Stored only in this browser on this device.</p></div><button class="secondary" id="return">'+icon('ScanLine')+'Back to analyser</button></div>'+
    (saved.length?'<div class="saved-list">'+saved.map((s,i)=>'<div class="panel saved-row"><button class="saved-open" data-open="'+i+'"><span class="saved-score">'+(Number(s.score)||0)+'<small>/100</small></span><span class="saved-details"><strong>'+esc(reportName(s.ids))+'</strong><span>'+esc(new Date(s.at).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'}))+'</span></span></button><button class="icon-button" data-delete="'+i+'" aria-label="Remove '+esc(reportName(s.ids))+'" title="Remove report">'+icon('Trash2')+'</button></div>').join('')+'</div>':
      '<div class="panel empty">'+icon('Bookmark','purple')+'<h2>No saved reports yet</h2><p>After comparing your CV, choose Save report to keep a copy of the analysis and letter here.</p><button id="tryNow" class="primary">Open analyser</button></div>');
  $('return').onclick=leaveSaved;
  if($('tryNow'))$('tryNow').onclick=leaveSaved;
  $('saved').querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>readSaved(saved[b.dataset.open]));
  $('saved').querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{
    const item=saved[b.dataset.delete];
    modal('Remove saved report?','<p>This removes the copy of <strong>'+esc(reportName(item.ids))+'</strong> from this browser. You cannot undo this.</p>','Remove',()=>{
      refreshSaved();if(!writeSaved(saved.filter(x=>x.id!==item.id)))return;
      if(current?.id===item.id){current.id=null;current.dirty=true}
      openSaved();
    });
  });
  show('saved');
}
$('savedNav').onclick=openSaved;
const reportTabs=[['overview','Match'],['cv','Updated CV'],['letter','Cover letter']];
function reportHeading(ids){
  if(!ids.role||!ids.company)return esc(reportName(ids));
  return esc(ids.role)+'<span class="company">'+esc(ids.company)+'</span>';
}
function renderReport(){
  $('report').innerHTML='<div class="page-head"><h1 class="title-block" tabindex="-1" id="roleName">'+reportHeading(current.ids)+'</h1>'+
    '<div class="report-actions"><button class="text-button" id="editInputs">'+icon('PenLine')+'Edit inputs</button><button class="secondary" id="saveReport"></button></div></div>'+
    '<div class="tabs" role="tablist" aria-label="Application">'+reportTabs.map(([k,name])=>'<button id="tab-'+k+'" type="button" role="tab" aria-controls="reportBody" data-tab="'+k+'">'+name+'</button>').join('')+
    '</div><div role="tabpanel" tabindex="0" id="reportBody"></div>';
  updateSave();$('saveReport').onclick=saveReport;
  $('editInputs').onclick=()=>{updateForm();show('editor')};
  $('report').querySelectorAll('[data-tab]').forEach((b,i)=>{
    b.onclick=()=>selectTab(b.dataset.tab,true);
    b.onkeydown=e=>{
      const keys=['ArrowRight','ArrowLeft','Home','End'];
      if(!keys.includes(e.key))return;
      e.preventDefault();
      const count=reportTabs.length;
      const next=e.key==='End'?count-1:e.key==='Home'?0:(i+(e.key==='ArrowRight'?1:count-1))%count;
      selectTab(reportTabs[next][0],true);
    };
  });
  selectTab(activeTab);
}
function selectTab(name,focus=false){
  activeTab=name;
  document.querySelectorAll('[data-tab]').forEach(b=>{
    const on=b.dataset.tab===name;
    b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;
  });
  $('reportBody').setAttribute('aria-labelledby','tab-'+name);
  if(name==='overview')renderOverview(current.analysis);
  if(name==='cv')renderCv();
  if(name==='letter')renderLetter();
  if(focus){
    const b=$('tab-'+name);b.focus({preventScroll:true});b.scrollIntoView({block:'nearest',inline:'nearest'});
  }
}
function keywords(list,a,kind){
  return '<div class="chips '+kind+'">'+list.map(k=>'<button class="chip" data-key="'+a.reqs.indexOf(k)+'">'+icon(kind==='matched'?'Check':'Search')+esc(k.name)+'</button>').join('')+'</div>';
}
function quote(text){return '<blockquote>'+esc(text)+'</blockquote>'}
function fold(title,content,id){
  return '<details name="match-detail" class="fold" id="'+id+'"><summary>'+title+icon('ChevronDown')+'</summary><div class="fold-content">'+content+'</div></details>';
}
function adviceList(list){
  return '<div class="advice">'+list.map(item=>'<article><div><h3>'+esc(item.title)+'</h3><p>'+esc(item.text)+'</p>'+
    (item.source?'<div class="reference"><strong>From the advert</strong> '+esc(item.source)+'</div>':'')+(item.quote?quote(item.quote):'')+
    (item.tag?'<small>'+esc(item.tag)+'</small>':'')+'</div></article>').join('')+'</div>';
}
function renderOverview(a){
  const hit=a.match.length,total=a.reqs.length,change=current.delta;
  const previous=change===null?'':'<p class="delta">'+formatGain(change)+' since last check</p>';
  const short=total<4||wordCount(current.job)<18||wordCount(current.cv)<20;
  const details='<div class="measures">'+a.breakdown.map(([label,value,max])=>'<div class="meter"><div><span>'+label+'</span><strong>'+value+' <span>/ '+max+'</span></strong></div><div class="rail"><div style="width:'+value/max*100+'%"></div></div></div>').join('')+'</div>'+
    '<p class="breakdown-note">Choose a keyword to see where it appears.</p>'+
    '<div class="keyword-grid"><div><h3>'+icon('CircleCheck','mint')+'Matched <span>'+hit+'</span></h3>'+(hit?keywords(a.match,a,'matched'):'<p>No matching terms found.</p>')+'</div>'+
    '<div><h3>'+icon('CircleAlert','orange')+'Missing <span>'+a.missing.length+'</span></h3>'+(a.missing.length?keywords(a.missing,a,'missing'):'<p>All detected terms appear in your CV.</p>')+'</div></div>'+
    '<div class="check-panel"><h3>CV structure</h3><div class="checks">'+a.basics.map(c=>'<span>'+icon(c.ok?'CircleCheck':'CircleX',c.ok?'mint':'orange')+esc(c.label)+'</span>').join('')+'</div></div>'+
    '<div class="report-foot"><button class="text-button" id="scoreHelp">'+icon('CircleHelp')+'How scoring works</button><button id="exportReport" class="text-button">'+icon('FileDown')+'Download feedback</button></div>';
  $('reportBody').innerHTML='<section class="panel score-panel" aria-label="Your CV match"><div class="gauge-wrap"><div class="gauge" role="img" aria-label="'+a.score+' points out of 100"><svg viewBox="0 0 140 140" aria-hidden="true"><defs><linearGradient id="gradient" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#a788ff"/><stop offset="1" stop-color="#598bff"/></linearGradient></defs><circle class="track" cx="70" cy="70" r="61"/><circle class="progress" cx="70" cy="70" r="61" pathLength="100" stroke-dasharray="'+a.score+' 100"/></svg><span><strong>'+a.score+'</strong><small>out of 100</small></span></div>'+
    '<div class="gauge-description"><p>Original CV</p><h2>'+esc(a.band)+'</h2><p>'+hit+' of '+total+' keywords matched</p>'+previous+'</div></div>'+
    '<div id="draftSummary" class="draft-summary"></div></section>'+
    (short?'<p class="caution">'+icon('Info')+'A longer CV or job advert will give you a more reliable comparison.</p>':'')+
    '<div class="panel match-details">'+
    fold('How to improve your match',adviceList(a.action),'improveDetail')+
    fold('Tailoring tips for this job',adviceList(a.tips),'tailorDetail')+
    fold('Score breakdown and keywords',details,'scoreDetail')+'</div>'+
    '<p class="disclosure">This is an estimated ATS match for your original CV. Employers may score it differently.</p>';
  showComparison(current);
  $('scoreHelp').onclick=()=>modal('How scoring works',scoreExplanation());
  $('exportReport').onclick=downloadReport;
  $('reportBody').querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>{
    const k=a.reqs[b.dataset.key];
    const label={essential:'Essential',optional:'Desirable',core:'Standard'}[k.kind];
    const alternatives=k.choices?'<p>One requirement · '+esc(k.choices.join(' or '))+'</p>':'';
    modal(k.name,'<p><strong>'+label+' · Weight '+k.weight+'</strong> '+(k.extra?' · Extracted term':'')+(k.gain?' · Up to '+k.gain+' more '+(k.gain===1?'point':'points'):'')+'</p>'+alternatives+'<h3>In the job description</h3>'+quote(k.source)+'<h3>In your CV</h3>'+(k.matched?quote(k.hit):'<p>No matching wording detected.</p>')+'<p>'+(k.credential?'Your qualification counts as evidence for this subject.':k.proof?'Matched in a statement with an action. This term counts towards both keywords and evidence.':k.matched?'Your CV mentions this term. Link it to an action in a work or project example to show how you used it.':'If you have this experience, give one specific example. Otherwise, keep it out of your CV.')+'</p>');
  });
}
function downloadReport(){
  const a=current.analysis;
  const advice=list=>list.map(o=>[o.title,o.text,o.source?'Advert — '+o.source:'',o.quote||''].filter(Boolean).join('\n')).join('\n\n');
  const text=['Rolefit | '+reportName(current.ids),'Estimated ATS match — '+a.score+'/100 ('+a.band+')',a.breakdown.map(([label,num,max])=>label+' — '+num+'/'+max).join('\n'),'KEYWORD CHECKS',a.reqs.map(k=>k.name+' — '+(k.proof?'Supported':k.matched?'Mentioned':'Missing')+' ('+k.kind+')\nAdvert — '+k.source+(k.hit?'\nCV — '+k.hit:'')).join('\n\n'),'CV STRUCTURE',a.basics.map(c=>c.label+' — '+(c.ok?'Found':'Review')).join('\n'),'IMPROVEMENTS',advice(a.action),'TAILORING TIPS',advice(a.tips),'This rule-based estimate cannot predict an employer’s ranking.'].join('\n\n');
  Documents.download(new Blob([text],{type:'text/plain;charset=utf-8'}),'Rolefit-feedback.txt');
}

function hasEdits(){
  return current&&current.dirty&&(current.letter!==current.draft||!!current.letterSettingsChanged||current.updatedCv!==current.revision.text);
}
function prepareCv(savedText){
  current.revision=CVEngine.revise(current.cv,current.analysis);
  current.updatedCv=typeof savedText==='string'?savedText:current.revision.text;
}
function formatGain(n){
  return n===0?'No score change':(n>0?'+':'')+n+(Math.abs(n)===1?' point':' points');
}
function draftImpact(report){
  if(!report.updatedCv.trim())return null;
  if(report.previewText!==report.updatedCv){
    report.preview=CVEngine.compareDraft(report.analysis,report.updatedCv);
    if(CVEngine.exampleLocations(report.updatedCv).length)report.preview.plan=CVEngine.evidencePlan(report.updatedCv,report.preview.next);
    report.previewText=report.updatedCv;
  }
  return report.preview;
}
function showComparison(report){
  const result=draftImpact(report);
  const firstGap=result?.next.thin.find(k=>!k.extra)||result?.next.missing.find(k=>!k.extra);
  const newTerms=result?[...new Set([...result.gained,...result.evidence,...result.structure])]:[];
  const delta=result?.delta;
  let title='Your draft is ready',note='';
  if(!result){
    title='Your draft is empty';
    note='Open the editor to restore the suggested CV or write your own.';
  }else if(delta>0){
    title='Your draft scores '+result.next.score+'/100';
    note=newTerms.length?'The draft highlights '+newTerms.slice(0,2).join(' and ')+'. Check the wording before downloading.':'Check the changes before downloading your updated CV.';
  }else if(delta<0){
    title='Your draft scores '+result.next.score+'/100';
    note='The draft scores lower. Compare your edits with the original before downloading.';
  }else if(result.next.score===100){
    note='All checks passed. Review the wording before you apply.';
  }else{
    note=firstGap?'Your score hasn’t changed. If you’ve used '+firstGap.name+', add an example to your draft.':'Your score hasn’t changed. Review the draft and check the suggestions below.';
  }
  const gain=delta?'<span class="gain '+(delta>0?'mint':'orange')+'">'+formatGain(delta)+'</span>':'';
  $('draftSummary').innerHTML='<div class="draft-title"><h2>'+esc(title)+'</h2>'+gain+'</div><p>'+esc(note)+'</p>'+
    '<button class="primary" id="reviewDraft">'+(result?'Review updated CV':'Open CV editor')+'</button>';
  $('reviewDraft').onclick=()=>{selectTab('cv',true);window.scrollTo(0,0)};
}
function draftPlan(result){
  const {plan}=result;
  if(!plan?.steps.length)return '';
  const cards=plan.steps.map((s,i)=>
    '<button type="button" class="plan-step" data-step="'+i+'"><span><b>'+esc(s.name)+'</b><span>'+esc(s.question)+'</span></span>'+
    '<strong>'+esc(s.gain?'+'+s.gain+' '+(s.gain===1?'pt':'pts'):'Review')+'</strong></button>');
  return '<section class="score-plan" aria-label="Suggested examples">'+
    '<p>Choose a skill and check the example. Only add it if it describes your work.</p>'+
    '<div class="plan-steps">'+cards.slice(0,3).join('')+'</div>'+
    (cards.length>3?'<details><summary>See '+(cards.length-3)+' more</summary><div class="plan-steps">'+cards.slice(3).join('')+'</div></details>':'')+'</section>';
}
function bindEvidence(report,area){
  const panel=$('evidencePanel');
  const refresh=()=>{
    const result=draftImpact(report);
    if(!result){$('exampleTools').hidden=true;return}
    const terms=[...result.next.thin,...result.next.missing].sort((a,b)=>b.gain-a.gain||b.weight-a.weight);
    const locations=CVEngine.exampleLocations(report.updatedCv);
    const contact=!result.next.basics[0].ok&&/\[(?:e-?mail|phone)(?: address| number)?\]/i.exec(report.updatedCv);
    const offer=terms.length&&locations.length;
    $('exampleTools').hidden=!offer&&!contact;
    if($('exampleTools').hidden)return;
    const count=result.plan?.steps.length||0;
    $('exampleLabel').textContent=count?'Add examples ('+count+')':'Add an example';
    const contactLink=contact?'<button type="button" class="link contact-missing" id="findContact">Fill in your contact details (+3 points)</button>':'';
    const add=offer?'<button type="button" class="secondary small" id="startExample" aria-expanded="false" aria-controls="evidenceForm">'+icon('PenLine')+(count?'Write your own':'Choose a skill')+'</button>':'';
    panel.innerHTML=(offer?draftPlan(result):'')+'<div class="evidence-options">'+add+contactLink+'</div><div id="evidenceForm" hidden></div>';
    if(contact)$('findContact').onclick=()=>{
      area.focus();area.setSelectionRange(contact.index,contact.index+contact[0].length);area.scrollTop=0;
    };
    if(!offer)return;
    const form=$('evidenceForm'),btn=$('startExample');
    let currentStep=null;
    function open(step){
      const i=Math.max(0,terms.findIndex(t=>t.name===step?.name));
      currentStep=step;
      form.hidden=false;btn.setAttribute('aria-expanded','true');
      form.innerHTML='<h3 id="exampleQuestion"></h3><p id="exampleHint"></p>'+
        '<div class="evidence-fields"><label>Skill to support<select id="exampleSkill">'+
        terms.map((k,j)=>'<option value="'+j+'"'+(i===j?' selected':'')+'>'+esc(k.name)+' · '+(k.matched?'Mentioned only':'Missing')+'</option>').join('')+
        '</select></label><label>Where this happened<select id="examplePlace"><option value="">Choose a role or project line</option>'+
        locations.map(p=>'<option value="'+p.offset+'">After '+esc(p.label)+'</option>').join('')+'</select></label></div>'+
        '<label class="example-text">Your example<textarea id="realExample" maxlength="450" rows="3" placeholder="What did you do, how did you do it and what changed?"></textarea></label>'+
        '<label class="confirm-fact" id="confirmFact"><input type="checkbox" id="accurateExample">I’ve checked this describes work I actually did.</label>'+
        '<p id="exampleError" class="error" role="alert" hidden></p><div class="example-actions"><button type="button" class="primary small" id="addEvidence">Add to draft</button><button type="button" class="link" id="closeExample">Cancel</button></div>';
      const choice=()=>terms[Number($('exampleSkill').value)];
      const line=$('realExample'),place=$('examplePlace');
      const hint=()=>{
        const k=choice();
        const idea=currentStep=result.plan?.steps.find(s=>s.name===k.name);
        $('exampleQuestion').textContent=idea?.question||'Where did you use '+k.name+'?';
        $('exampleHint').textContent=idea?'Your CV mentions “'+idea.source+'”. Edit the suggestion to describe your own contribution, or cancel if it doesn’t apply.':CVEngine.exampleHint(k.name)+' The advert says “'+k.source.slice(0,170)+'”';
        line.value=idea?.sentence||'';
        $('confirmFact').hidden=!idea;$('accurateExample').checked=false;
        $('exampleError').hidden=true;
        const existing=idea?.name==='Web applications'&&locations.find(p=>area.value.slice(0,p.offset).endsWith(idea.source));
        place.innerHTML='<option value="">Choose a role or project line</option>'+
          (existing?'<option value="replace">Update the quoted line</option>':'')+
          locations.map(p=>'<option value="'+p.offset+'">After '+esc(p.label)+'</option>').join('');
        place.value=existing?'replace':'';
        $('addEvidence').textContent=existing?'Update draft':'Add to draft';
      };
      $('exampleSkill').onchange=hint;
      $('exampleSkill').value=String(i);hint();
      line.oninput=()=>{$('accurateExample').checked=false};
      $('closeExample').onclick=()=>{form.hidden=true;btn.setAttribute('aria-expanded','false');btn.focus()};
      $('addEvidence').onclick=()=>{
        try{
          if(currentStep&&!$('accurateExample').checked)throw Error('Check that the wording is true for you before adding it.');
          const source=place.value==='replace'&&currentStep?currentStep.source:'';
          const offset=source?locations.find(p=>area.value.slice(0,p.offset).endsWith(source))?.offset:Number(place.value);
          const edit=CVEngine.withExample(area.value,report.job,choice().name,line.value,offset,source);
          const delta=CVEngine.analyse(edit.text,report.job).score-result.next.score;
          area.value=edit.text;area.oninput();area.focus();area.setSelectionRange(edit.start,edit.end);
          form.hidden=true;$('exampleTools').open=false;toast('Draft updated · '+formatGain(delta));
        }catch(err){$('exampleError').textContent=err.message;$('exampleError').hidden=false}
      };
      if(step){form.scrollIntoView({block:'center'});line.focus({preventScroll:true})}else $('exampleSkill').focus();
    }
    panel.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>open(result.plan.steps[Number(b.dataset.step)]));
    btn.onclick=()=>{
      if(!form.hidden){form.hidden=true;btn.setAttribute('aria-expanded','false');return}
      open();
    };
  };
  return refresh;
}
let exportingCv=false;
function updateDownload(){
  const btn=$('downloadEdited');
  if(!current||!btn||activeTab!=='cv')return;
  btn.disabled=exportingCv||!current.updatedCv.trim();
  btn.innerHTML=exportingCv?'Checking file…':icon('Download')+(current.asPdf?'Download PDF':'Download Word');
  btn.title=current.asPdf?'Download a single-column PDF with selectable text':current.word&&current.keepWord?'Download .docx using your original Word layout':'Download .docx with a single-column layout';
}
async function downloadCv(simple=false){
  if(!current||!current.updatedCv.trim()||exportingCv)return;
  const report=current,text=report.updatedCv;
  const pdf=report.asPdf&&simple!==true;
  const original=!pdf&&report.word&&report.keepWord&&simple!==true;
  const who=CVEngine.identify('',text).name.replace(/[^\p{L}\d -]/gu,'').trim().replace(/\s+/g,'-');
  const title=(who?who+'-':'')+'Updated-CV.'+(pdf?'pdf':'docx');
  exportingCv=true;updateDownload();
  try{
    const doc=pdf?await Documents.makePdf(text):original?await Documents.keepLayout(report.word,text):await Documents.makeCv(text);
    // Verify the actual binary with the same reader used on a fresh upload.
    const parsed=await Documents.read(new File([doc],title,{type:doc.type}));
    if(pdf&&!Documents.samePdfText(text,parsed))throw Error('PDF content changed.');
    const verified=CVEngine.analyse(parsed,report.job);
    const draft=CVEngine.analyse(text,report.job);
    if(verified.score!==draft.score){
      if(original||pdf)throw Error('Export score mismatch.');
      toast('The exported file scored differently from the draft. Check your edits and try again.');
      return;
    }
    if(current!==report||text!==report.updatedCv||(simple!==true&&pdf!==report.asPdf)){toast('Your draft changed. Download again to include your latest edits.');return}
    Documents.download(doc,title);
    toast((pdf?'PDF':'Word')+' CV checked · '+verified.score+'/100 · '+formatGain(verified.score-report.analysis.score)+(original?' · Original layout':' · Single column'));
  }catch(err){
    if(current!==report)return;
    if(pdf){
      const reason=/^This PDF font/.test(err.message)?err.message:'Rolefit couldn’t confirm that the PDF kept your wording and score. You can keep editing or download a Word copy.';
      modal('Download a Word copy?', '<p>'+esc(reason)+'</p>','Download .docx',()=>{downloadCv(true)},'Go back');
    }else if(original){
      modal('Use a single-column Word copy?','<p>Rolefit couldn’t verify all the edits against the original document. Your changes are still in the draft. You can go back to review them or download the same text in a simple Word layout.</p>','Download .docx',()=>{downloadCv(true)},'Go back');
    }else{
      toast('Word export failed. Open the downloaded Rolefit file in a recent browser and try again.');
    }
  }finally{
    exportingCv=false;
    if(current)updateDownload();
  }
}
function layoutSettings(report){
  const format='<div class="word-options"><div><strong>Download format</strong><p id="formatHelp"></p></div>'+
    '<div class="switch" role="group" aria-label="Download format"><button id="asPDF" type="button">PDF</button><button id="asWord" type="button">Word (.docx)</button></div></div>';
  if(!report.word)return format;
  return format+'<div class="word-options" id="wordLayout"><div><strong>Word layout (.docx)</strong><p id="layoutHelp"></p></div>'+
    '<div class="switch" role="group" aria-label="Word layout"><button id="keepOriginal" type="button">Original</button><button id="useSimple" type="button">Single column</button></div></div>';
}
function bindLayoutSettings(report){
  const format=pdf=>{
    report.asPdf=pdf;
    $('asPDF').setAttribute('aria-pressed',String(pdf));
    $('asWord').setAttribute('aria-pressed',String(!pdf));
    $('formatHelp').textContent=pdf?'Creates a new single-column PDF with selectable text. Original columns, images and styling are replaced.':report.word?'Keeps the CV editable. Choose the layout below.':'Creates an editable single-column Word document.';
    if($('wordLayout'))$('wordLayout').hidden=pdf;
  };
  $('asPDF').onclick=()=>format(true);
  $('asWord').onclick=()=>format(false);
  format(!!report.asPdf);
  if(!report.word)return;
  const apply=keep=>{
    report.keepWord=keep;
    $('keepOriginal').setAttribute('aria-pressed',String(keep));
    $('useSimple').setAttribute('aria-pressed',String(!keep));
    $('layoutHelp').textContent=keep?'Uses your original styles, columns, tables and headers. Longer text may change page breaks.':'Creates a new Word file from the edited text without the original graphics or columns.';
  };
  $('keepOriginal').onclick=()=>apply(true);
  $('useSimple').onclick=()=>apply(false);
  apply(report.keepWord);
}
function renderCv(){
  const report=current;
  const {revision,cv,analysis}=report;
  const changes=revision.changes.length?revision.changes.map(c=>'<li>'+icon('Check','mint')+esc(c)+'</li>').join(''):'<li>'+icon('Info','sky')+'No automatic changes were needed. You can still edit the draft below.</li>';
  const wording=revision.edits.map(edit=>'<div><b>Original</b><p>'+esc(edit.before)+'</p><b>Suggested</b><p>'+esc(edit.after)+'</p></div>').join('');
  $('reportBody').innerHTML='<div class="panel letter-panel cv-draft">'+
    '<div class="editor-top"><div id="revisionScore" class="score-hint" role="status"></div>'+
    '<div class="file-actions"><button class="text-button" id="formatOptions">'+icon('SlidersHorizontal')+'Format</button><button class="primary" id="downloadEdited"></button></div></div>'+
    '<div class="editor-tools"><button class="link" id="changes">'+icon('ListChecks')+'What changed?</button>'+
    '<button class="link" id="viewSource">'+icon('Eye')+'View original</button></div>'+
    '<details id="exampleTools" class="fold"><summary><span id="exampleLabel">Add an example</span>'+icon('ChevronDown')+'</summary><div id="evidencePanel"></div></details>'+
    '<label class="editor-label" for="revisionText">Edit your CV</label><textarea class="editor-letter" spellcheck="true" id="revisionText"></textarea>'+
    '<div class="letter-meta"><span id="revisionCount"></span><button class="link" id="restoreCv">'+icon('RotateCcw')+'Reset draft</button></div></div>';
  $('formatOptions').onclick=()=>{
    const settings={asPdf:!!report.asPdf,keepWord:!!report.keepWord,word:report.word};
    modal('File settings',layoutSettings(settings),'Done',()=>{
      if(report!==current||(settings.asPdf===!!report.asPdf&&settings.keepWord===!!report.keepWord))return;
      report.asPdf=settings.asPdf;
      report.keepWord=settings.keepWord;
      report.dirty=true;
      updateDownload();
      updateSave();
    });
    bindLayoutSettings(settings);
  };
  $('changes').onclick=()=>modal('What changed?','<p>These are the automatic edits. Any changes you make yourself appear in the editor.</p><ul class="cv-changes">'+changes+'</ul>'+
    (wording?'<div class="wording-review">'+wording+'</div>':''));
  const area=$('revisionText');
  area.value=report.updatedCv;
  const refreshEvidence=bindEvidence(report,area);
  let timer;
  function score(){
    if(current!==report||activeTab!=='cv'||$('revisionText')!==area)return;
    refreshEvidence();
    const el=$('revisionScore');
    if(!area.value.trim()){el.textContent='Add CV text to enable the download.';return}
    try{
      const revised=draftImpact(report).next;
      const delta=revised.score-analysis.score;
      el.innerHTML='<strong>Draft match '+revised.score+'/100</strong><span>Original '+analysis.score+'/100'+(delta?' · '+formatGain(delta):' · No score change')+'</span>';
    }catch{el.textContent='The revised score is unavailable.'}
  }
  function refresh(){
    const n=wordCount(area.value);
    $('revisionCount').textContent=n.toLocaleString('en-GB')+(n===1?' word':' words');
    $('restoreCv').hidden=area.value===revision.text;
    updateDownload();
  }
  area.oninput=()=>{
    report.updatedCv=area.value;report.dirty=true;
    updateSave();refresh();clearTimeout(timer);
    timer=setTimeout(score,320);
  };
  refresh();score();
  $('viewSource').onclick=()=>modal('Original CV','<p class="source-cv">'+esc(cv)+'</p>','Use original text',()=>{
    area.value=cv;area.oninput();area.scrollTop=0;
  },'Close');
  $('restoreCv').onclick=()=>modal('Reset the draft?','<p>This replaces your changes with the suggested CV draft. Your uploaded file stays unchanged.</p>','Reset draft',()=>{
    area.value=revision.text;area.oninput();area.scrollTop=0;
  });
  $('downloadEdited').onclick=downloadCv;
}
function renderLetter(){
  const report=current;
  $('reportBody').innerHTML='<div class="panel letter-panel">'+
    '<div class="editor-top"><button class="text-button" id="adjust">'+icon('SlidersHorizontal')+'Personalise</button>'+
    '<div class="file-actions"><button class="text-button" id="copyLetter">'+icon('Copy')+'Copy</button><button class="primary" id="exportLetter">'+icon('Download')+'Download Word</button></div></div>'+
    '<details class="fold letter-check" id="letterCheck"><summary><span>Letter review</span><strong id="letterPoints"></strong>'+icon('ChevronDown')+'</summary>'+
    '<div class="letter-review"><p>Each check gets 0 for missing, 1 for partial or 2 for clear evidence. These are writing prompts. They don’t affect your CV score or predict an interview.</p>'+
    '<ol id="letterChecks"></ol><p>Check the facts and read it aloud. Only you can judge whether it sounds like you.</p></div></details>'+
    '<p id="letterHint" class="letter-hint"></p>'+
    '<label class="editor-label" for="letterText">Edit your cover letter</label><textarea class="editor-letter" id="letterText" aria-describedby="letterHint" spellcheck="true" maxlength="50000"></textarea>'+
    '<div class="letter-meta"><span id="letterCount"></span><button class="link" id="undoLetter" hidden>'+icon('RotateCcw')+'Undo rewrite</button><button class="link" id="restoreDraft">'+icon('RotateCcw')+'Reset letter</button></div></div>';
  const t=$('letterText');t.value=report.letter;
  let timer,review;
  function refresh(){
    clearTimeout(timer);
    if(report!==current||t!==$('letterText')||activeTab!=='letter')return;
    review=CVEngine.reviewLetter(t.value,report.analysis,report.ids);
    $('letterPoints').textContent=review.score+'/10';
    $('letterChecks').innerHTML=review.checks.map(c=>'<li><strong>'+esc(c.label)+'</strong><span>'+c.points+'/2</span><p>'+esc(c.tip)+'</p></li>').join('');
    const gap=review.checks.find(c=>!c.points)||review.checks.find(c=>c.points===1);
    const hint=$('letterHint');
    hint.classList.toggle('unfinished',review.unfinished);
    hint.textContent=review.unfinished?'Replace the prompts in square brackets or add the missing details in Personalise.':
      !t.value.trim()?'Reset the draft or start writing to see feedback.':
      gap?.key==='why'?'Use Personalise to explain why you want this job in your own words.':
      gap?gap.tip:'Read the letter aloud and check that the suggested approach fits how you’d work.';
  }
  function recount(){
    const n=wordCount(t.value);
    $('letterCount').textContent=n.toLocaleString('en-GB')+(n===1?' word':' words');
    $('restoreDraft').hidden=t.value===report.draft;
    $('undoLetter').hidden=!report.previousLetter||t.value!==report.draft;
    $('copyLetter').disabled=$('exportLetter').disabled=!t.value.trim();
  }
  function apply(value){
    t.value=value;report.letter=value;report.dirty=true;updateSave();recount();refresh();t.scrollTop=0;
  }
  recount();refresh();
  t.oninput=()=>{
    report.letter=t.value;report.dirty=true;updateSave();recount();
    clearTimeout(timer);timer=setTimeout(refresh,200);
  };
  $('adjust').onclick=()=>{
    const fields=[['name','Your name'],['role','Job title'],['company','Employer']];
    const details=fields.map(([k,label])=>'<label class="detail-field">'+label+'<input type="text" maxlength="120" autocomplete="off" id="field-'+k+'" value="'+esc(report.ids[k])+'" placeholder="Optional"></label>').join('');
    const previous=report.letterNotes||{};
    const automatic=CVEngine.letterExample(report.analysis);
    const notes='<p>Use complete sentences. Your answers go directly into the letter.</p>'+
      '<label class="detail-field">Why this role or employer?<textarea id="letterWhy" rows="3" maxlength="550" placeholder="What caught your attention, and why does it matter to you?"></textarea></label>'+
      '<label class="detail-field">What did you do, and who benefited?<textarea id="letterStory" rows="4" maxlength="1000" placeholder="Describe a real example from work, study or volunteering."></textarea></label>'+
      '<p class="note-source">'+(automatic?'The suggested example comes from your CV. Edit it or write your own. Clear it to use the CV suggestion again.':'Choose one specific task, the action you took and what changed.')+'</p>'+
      '<details class="help-detail"'+(!report.ids.name||!report.ids.role?' open':'')+'><summary>Name, job title and employer</summary>'+details+'</details>';
    modal('Personalise your letter',notes+(t.value!==report.draft?'<p class="rewrite-notice">A new draft will replace your manual edits. You can undo the rewrite in the editor.</p>':''),'Update draft',()=>{
      const ids=Object.fromEntries(fields.map(([k])=>[k,$('field-'+k).value.trim()]));
      const example=$('letterStory').value.trim();
      const letterNotes={why:$('letterWhy').value.trim(),story:example===automatic?'':example};
      const draft=CVEngine.letter(report.analysis,ids,letterNotes);
      if(draft===report.draft&&fields.every(([k])=>ids[k]===report.ids[k])&&['why','story'].every(k=>letterNotes[k]===(previous[k]||'')))return;
      report.previousLetter={letter:report.letter,draft:report.draft,ids:report.ids,letterNotes:report.letterNotes};
      Object.assign(report,{ids,draft,letterNotes,letterSettingsChanged:true});
      apply(draft);$('roleName').innerHTML=reportHeading(ids);
    });
    $('letterWhy').value=previous.why||'';
    $('letterStory').value=previous.story||automatic;
  };
  $('undoLetter').onclick=()=>{
    if(!report.previousLetter||t.value!==report.draft)return;
    Object.assign(report,report.previousLetter,{previousLetter:null,letterSettingsChanged:true});
    apply(report.letter);$('roleName').innerHTML=reportHeading(report.ids);
  };
  $('restoreDraft').onclick=()=>modal('Restore the draft?','<p>This replaces your edits with the letter based on your current details and examples.</p>','Restore',()=>{
    report.previousLetter={letter:t.value,draft:report.draft,ids:report.ids,letterNotes:report.letterNotes};
    apply(report.draft);
  });
  function checkBeforeExport(label,run){
    refresh();
    if(!review.unfinished)return run();
    modal('Unfinished letter','<p>Your letter still contains a prompt or placeholder. Replace it before sending it to an employer.</p>',label+' anyway',()=>{run()},'Keep editing');
  }
  $('copyLetter').onclick=()=>checkBeforeExport('Copy',async()=>{
    try{await navigator.clipboard.writeText(t.value);toast('Cover letter copied.')}
    catch{t.focus();t.select();if(document.execCommand?.('copy'))toast('Cover letter copied.');else toast('Your letter is selected. Press Ctrl+C or ⌘C to copy.')}
  });
  $('exportLetter').onclick=()=>checkBeforeExport('Download',async()=>{
    const b=$('exportLetter'),value=t.value,backup=b.innerHTML;
    b.disabled=true;b.textContent='Preparing…';
    try{
      const doc=await Documents.makeDocx(value);
      Documents.download(doc,'Cover-letter.docx');
    }catch{
      Documents.download(new Blob([value],{type:'text/plain;charset=utf-8'}),'Cover-letter.txt');
      toast('Word export is unavailable here. Saved a plain text copy instead.');
    }finally{b.innerHTML=backup;b.disabled=!t.value.trim()}
  });
}

updateForm();
