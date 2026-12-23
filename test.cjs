'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {analyse,letter,wordCount,sample,identify}=require('./dist/engine');
const {readZip,readItems,read}=require('./dist/documents');
const fs=require('node:fs');
function analysePair(cv,job){return analyse(cv,job).reqs.map(x=>[x.name,x.matched])}
test('sample has all four outputs and a grounded personalised draft',()=>{
  const r=analyse(sample.cv,sample.job),l=letter(r);
  assert(r.action.length && r.tips.length && r.match.length && r.missing.length);
  assert(r.score>=40 && r.score<100);
  assert(l.includes('Northbank Studio')&&l.includes('Alex Morgan')&&l.includes('Junior Software Developer'));
  assert(!l.includes('TypeScript'));
  assert(l.includes('28%'));
  assert.equal(r.score,r.breakdown.reduce((sum,row)=>sum+row[1],0));
  assert.deepEqual(r.basics.map(b=>b.ok),Array(5).fill(true));
});
test('the example demonstrates supported wording changes with ordinary scoring',()=>{
  const original=analyse(sample.cv,sample.job);
  const draft=require('./dist/engine').revise(sample.cv,original).text;
  const revised=analyse(draft,sample.job);
  assert.ok(revised.score>original.score);
  assert.match(draft,/version control \(branching and pull requests\)/i);
  assert.match(draft,/troubleshooting \(debugging\)/i);
  assert.doesNotMatch(draft,/\bGit\b|Docker|TypeScript|unit tests/i);
});

test('a letter explains the work and leaves the CV match untouched',()=>{
  const {reviewLetter}=require('./dist/engine');
  const report=analyse(sample.cv,sample.job),score=report.score;
  const draft=letter(report);
  assert.match(draft,/28%/);
  assert.match(draft,/booking software for local venues/);
  assert.match(draft,/test.+phone/i);
  assert.doesNotMatch(draft,/your emphasis on|my background also includes|JavaScript revision tool|passionate|Docker/i);
  const check=reviewLetter(draft,report);
  assert.deepEqual(check.checks.map(c=>c.key),['why','specific','example','offer','clarity']);
  assert.equal(check.checks[0].points,0);
  const why='I want to work on bookings for local venues because I’ve seen how a missed request can cost a small business a customer.';
  const personal=letter(report,report.ids,{why});
  assert.ok(personal.includes(why));
  assert.ok(reviewLetter(personal,report).score>check.score);
  assert.equal(report.score,score);
  assert.equal(analyse(sample.cv,sample.job).score,score);
});
test('review scores visible evidence rather than repeated keywords or generic enthusiasm',()=>{
  const {reviewLetter}=require('./dist/engine');
  const r=analyse(sample.cv,sample.job);
  const review=text=>reviewLetter(text,r);
  assert.equal(review('   ').score,0);
  assert.equal(review('React JavaScript SQL Python '.repeat(100)).checks[2].points,0);
  assert.ok(review('I want this job because I am a passionate developer.').checks[0].points<2);
  assert.ok(review('I am applying for the Junior Software Developer role at Northbank Studio.').checks[1].points<2);
  assert.equal(review('I rewrote the instructions so customers could finish the form without calling us.').checks[2].points,2);
  assert.equal(review('I built a booking form in React.').checks[2].points,1);
  assert.equal(review('I want to write automated tests with Python.').checks[2].points,0);
  assert.ok(review('My background also includes JavaScript, React and SQL.').score<4);
  const unfinished=review(letter(r)+'\n\n[Your name]');
  assert.equal(unfinished.unfinished,true);
  assert.equal(unfinished.checks[4].points,0);
});
test('the draft links a task to its follow-up, keeps actual goals and skips irrelevant examples',()=>{
  const cv='Taylor Green\nI am a tutor looking to return to publishing.\nExperience\n• Built a dashboard to compare regional sales data.\n• Used Python to display the data.\n• Taught Level 3 maths to 80 students a year.';
  const r=analyse(cv,'Data Analyst\nEssential skills\nPython and data quality. Prepare dashboards for colleagues.');
  const draft=letter(r);
  assert.match(draft,/dashboard to compare regional sales data/);
  assert.match(draft,/Python to display the data/);
  assert.doesNotMatch(draft,/return to publishing|80 students/);
  const other=letter(analyse(cv,'Commis Chef\nFood hygiene and time management.\nLevel 2 certificate required.'));
  assert.match(other,/\[Describe one/);
  assert.doesNotMatch(other,/80 students|Python|publishing/);
  assert.match(letter(analyse('Taylor Green\nI am a designer looking to return to teaching.\nTaught basic science to 30 pupils.','Science Teacher\nTeach science to pupils.')),/return to teaching/);
  assert.equal(identify('Science Lecturer\nTeach chemistry to students before they start university.','Sam Lee').company,'');
});
test('personal details take priority and do not manufacture experience for missing skills',()=>{
  const r=analyse('Sam Taylor\nSkills\nSQL','Data Analyst\nEssential skills\nPython and reporting.');
  const notes={story:'I clarified a sales report so managers could compare trends.',why:'I enjoy helping colleagues make sense of a difficult decision.'};
  const personalised=letter(r,{...r.ids,company:'Harbour Ltd'},notes);
  assert.ok(personalised.includes(notes.story)&&personalised.includes(notes.why));
  assert.match(personalised,/Harbour Ltd/);
  assert.doesNotMatch(personalised,/Python|\[Describe one/);
  assert.match(letter(r),/\[Describe one/);
  const noClaim=letter(analyse('Sam Taylor\nI have never used Python in client projects.\nI want to use Python in future.','Developer\nEssential skills\nPython.'));
  assert.doesNotMatch(noClaim,/I (?:used|developed|built|want to use)/);
  assert.match(noClaim,/\[Describe one/);
});

test('high alignment and extra evidence improve the score',()=>{
  const j='Essential skills\nPython, SQL\nDesirable\nDocker';
  const t='Skills\nPython, SQL';
  const s=analyse(t,j);
  assert.equal(s.score,Math.round(65*6/7)+3);
  assert.equal(s.score,analyse(t+'\nPython\nPython\nSQL',j).score);
  assert(s.score<analyse(t+'\nI developed a Python app and wrote SQL queries.',j).score);
  assert(analyse('Python',j).score>analyse('Docker',j).score);
  assert.equal(analyse('Skills\nPython, SQL and Docker\nExperience\nI built an app with Python, SQL and Docker.\nEducation\nBSc 2025\nalex@example.com',j).score,100);
});
test('word boundaries and aliases work with punctuation',()=>{
  const found=new Map(analysePair('JS, React.js, C#, NodeJS, HTML5, Postgres, CSS3 and GitHub','Required skills\nJava, JavaScript, C#, C++, Node.js, React, PostgreSQL, SQL, HTML, CSS and Git'));
  for(const k of ['JavaScript','C#','Node.js','React','PostgreSQL','HTML','CSS'])assert.equal(found.get(k),true,k);
  for(const k of ['Java','SQL','C++','Git'])assert.equal(found.get(k),false,k);
});
test('job headings ignore benefits and preserve optional wording',()=>{
  const r=analyse('I built a course in Python.','Required skills\nPython\nDesirable skills\nExperience with Docker.\nWhat we offer\nAWS training and Excel workshops.');
  assert.equal(r.reqs.find(k=>k.name==='Docker').kind,'optional');
  assert(!r.reqs.some(k=>['Excel','AWS'].includes(k.name)));
});
test('no skill inferred from negation or different words',()=>{
  assert.equal(analyse('I have no experience with Python.','Python required.').match.length,0);
  assert.equal(analyse('I have not used Python.','Python required.').match.length,0);
  assert(!analyse('School 2018 - 2024','Python required.').basics[0].ok);
});
test('role and organisation identification',()=>{
  const ids=identify('Job title: Marketing Manager\nCompany: Example Ltd\nSkills: SEO','Sam Jones\nsam@example.com');
  assert.deepEqual(ids,{name:'Sam Jones',role:'Marketing Manager',company:'Example Ltd'});
  assert.equal(identify('We are looking for a Software Developer with SQL.','CV').role,'Software Developer');
});
test('graduated score outside software development',()=>{
  const r=analyse('I trained 15 colleagues in cash handling and stock control.\nSkills\nCustomer service','Retail Assistant\nEssential skills\nCash handling, stock control and customer service.\nPreferred skills\nMerchandising.');
  assert(r.match.some(k=>k.name==='Customer service'));
  assert(r.missing.some(k=>k.name==='Merchandising'));
  assert(letter(r).includes('15 colleagues'));
  assert(!letter(r).includes('Merchandising'));
});
test('sparse inputs leave editable fields rather than claims',()=>{
  const r=analyse('Skills\nSQL','A role requiring Python and Ruby.');
  assert(!r.match.length);assert(letter(r).includes('[Describe one'));assert(letter(r).includes('[Your name]'));
  assert(!/my skills in (Python|Ruby)/.test(letter(r)));
  assert.throws(()=>analyse('Sample','and the or'),/skills/);
  assert.equal(wordCount(' \n '),0);
});
test('TXT import and error states', async()=>{
  assert.equal(await read(new File(['Alex\r\nSkills\nPython'], 'test.TXT')),'Alex\nSkills\nPython');
  for(const [file,rx] of [[new File(['bad'],'a.doc'),/PDF, DOCX/],[new File([],'a.txt'),/empty/],[new File(['bad'],'a.docx'),/DOCX/],[{name:'a.pdf',size:12000000},/10 MB/]]){
    await assert.rejects(()=>read(file),rx);
  }
});
test('PDF grouping preserves word boundaries and breaks',()=>{
  const word=(str,x,y,eol=false)=>({str,transform:[0,0,0,0,x,y],width:20,height:10,hasEOL:eol});
  assert.equal(readItems([word('C',0,100),word('V',20,100),word('test',45,100),word('Skills',0,80,true)]),'CV test\nSkills\n');
});

test('a JavaScript library name alone is not a JavaScript mention',()=>{
  const r=analyse('React.js, Node.js','JavaScript required');
  assert.equal(r.match.length,0);
});
test('job-specific advice links back to the advert',()=>{
  const a=analyse(sample.cv,sample.job);
  assert(a.action.some(item=>item.source?.includes('unit tests')&&item.tag.includes('points')));
  assert(a.tips.some(item=>item.quote?.includes('28%')));
  const changed=analyse(sample.cv+'\nI wrote unit tests to debug issues before release.',sample.job);
  assert(changed.score>a.score);
});
test('DOCX export can be unzipped, including accented text and special characters',async()=>{
  const {pathToFileURL}=require('node:url');
  globalThis.document={baseURI:new URL('./dist/index.html',pathToFileURL(__filename)).href};
  try{
    const doc=await require('./dist/documents').makeDocx('Dear Hiring Manager,\n\nI worked for Hôtel & Co.\n\nYours faithfully,\nAna');
    const {xml}=(await readZip(await doc.arrayBuffer()))[0];
    assert(xml.includes('Hôtel &amp; Co.') && xml.includes('Yours faithfully,'));
  }finally{delete globalThis.document}
});

test('updated CV puts advertised skills first and never invents missing ones',()=>{
  const cv='Lee Quinn\nSkills\nExcel, SQL, JavaScript, Python\nExperience\n• Developed a dashboard with Python and SQL for 20 students.';
  const job='Essential skills\nPython and SQL\nDesirable skills\nDocker, JavaScript and Kubernetes';
  const {text,changes}=require('./dist/engine').revise(cv,analyse(cv,job));
  assert(text.includes('SQL, Python, JavaScript, Excel'));assert(!/Docker|Kubernetes/.test(text));assert(changes.length>0);
  assert(text.includes('20 students'));
});
test('keep examples under the right role, keep numbers and protect qualified skills',()=>{
  const old='Jo Hill\nPROFILE\nSkills: Excel, limited Python, basic SQL\nWORK HISTORY\nDeveloper 2022\n- Wrote the team induction notes for managers.\n- Built a Python API that reduced delays by 22%.\n\nTrainee 2020\n- Reviewed documents for the new starters.\n- Used SQL to analyse the monthly sales figures.';
  const job='Developer\nEssential skills\nSQL, Python and APIs';
  const {text}=require('./dist/engine').revise(old,analyse(old,job));
  assert(text.includes('Skills: Excel, limited Python, basic SQL'));
  assert(text.includes('Work experience\nDeveloper 2022\n• Built a Python API that reduced delays by 22%.\n• Wrote the team induction notes for managers.'));
  assert(text.includes('Trainee 2020\n• Used SQL'));
  assert(!text.includes('API that reduced delays by 22%.\n• Used SQL'));
});
test('skills summary is based on demonstrated experience and is not duplicated',()=>{
  const e=require('./dist/engine');
  const cv='Lee Quinn\nExperience\nI built reports in Python and SQL for our housing team.\nI have not used Docker.';
  const job='Essential skills\nPython, SQL, Docker, Azure';
  const draft=e.revise(cv,analyse(cv,job));
  assert(draft.text.includes('Skills\nPython, SQL\n\nExperience'));assert(!draft.text.includes('Azure'));
  assert.equal(e.revise(draft.text,analyse(draft.text,job)).text,draft.text);
});
test('API and APIs overlap in both directions',()=>{
  assert(analyse('Built API endpoints for a timetable service.','Experience integrating APIs.').match.some(k=>k.name==='APIs'));
  assert(analyse('Developed APIs with a team of three developers.','API development').match.some(k=>k.name==='APIs'));
});
test('updated Word CV includes manual edits and excludes report text',async()=>{
  globalThis.document={baseURI:new URL('./dist/index.html',require('node:url').pathToFileURL(__filename)).href};
  try{
    const e=require('./dist/engine'),docs=require('./dist/documents');
    const {text}=e.revise(sample.cv,analyse(sample.cv,sample.job));
    const blob=await docs.makeCv(text+'\n• Managed a £420 budget for École & Co.');
    const zip=await docs.readZip(await blob.arrayBuffer());
    const {xml}=zip.find(item=>item.name==='word/document.xml');
    assert(xml.includes('Alex Morgan')&&xml.includes('28%')&&xml.includes('£420 budget for École &amp; Co.'));
    assert(xml.includes('w:numPr')&&xml.includes('w:keepNext')&&xml.includes('w:pgSz'));
    assert(!/Northbank Studio|ATS match|Dear Hiring|Docker|CV score/.test(xml));
    await assert.rejects(()=>docs.makeCv(' \n'),/Add your CV/);
  }finally{delete globalThis.document}
});

async function sourceFixture(){
  const lib=await import('./dist/lib/docx.mjs');
  const {Document,Paragraph,TextRun,Table,TableCell,TableRow,Header,Footer,Packer,WidthType,HeadingLevel}=lib;
  const p=(text,options={})=>new Paragraph({text,...options});
  const heading=text=>p(text,{heading:HeadingLevel.HEADING_2});
  const profile=new Paragraph({children:[
    new TextRun({text:'Software developer',bold:true,font:'Georgia',color:'832735'}),
    new TextRun({text:' with experience in Python and SQL.',italics:true,font:'Verdana'})
  ]});
  const sidebar=new TableCell({width:{size:32,type:WidthType.PERCENTAGE},shading:{fill:'1A3050'},children:[
    new Paragraph({children:[new TextRun({text:'Casey Green',bold:true,color:'FFFFFF',size:42,font:'Georgia'})]}),
    p('casey@example.com'),heading('Skills'),p('Excel, JavaScript, SQL, Python')
  ]});
  const work=new TableCell({children:[heading('Profile'),profile,heading('Experience'),p('Developer | 2024 – Present'),
    p('Wrote induction notes for new staff.',{bullet:{level:0}}),
    new Paragraph({bullet:{level:0},children:[new TextRun({text:'Built a Python service for 300 users.',bold:true,color:'004488'})]}),
    heading('Education'),p('BSc Software Engineering')
  ]});
  const doc=new Document({sections:[{headers:{default:new Header({children:[p('Portfolio 2026')]})},
    footers:{default:new Footer({children:[p('Confidential')]})},
    children:[new Table({rows:[new TableRow({children:[sidebar,work]})]})]}]});
  const blob=await Packer.toBlob(doc);
  return new File([blob],'two-columns.docx');
}
async function wordTest(check){
  globalThis.document={baseURI:new URL('./dist/index.html',require('node:url').pathToFileURL(__filename)).href};
  try{
    const docs=require('./dist/documents'),lib=await import('./dist/lib/docx.mjs');
    const source=await docs.read(await sourceFixture(),true);
    await check(source,docs,lib);
  }finally{delete globalThis.document}
}
test('unchanged Word documents round-trip byte for byte',()=>wordTest(async({text,word},docs)=>{
  assert(text.includes('Portfolio 2026')&&text.includes('Confidential')&&text.includes('casey@example.com'));
  const out=await docs.keepLayout(word,text);
  assert(Buffer.from(await out.arrayBuffer()).equals(Buffer.from(word)));
}));
test('edited DOCX retains both columns, headings, fonts, list styling and other package parts',()=>wordTest(async({word,text},docs,lib)=>{
  const result=analyse(text,'Software Developer\nRequired skills\nPython and SQL\nDesirable skills\nJavaScript');
  const edited=require('./dist/engine').revise(text,result).text
    .replace('Software developer','Web developer').replace('300 users','400 users')
    .replace('BSc Software Engineering','BSc Computing & Design');
  const file=await docs.keepLayout(word,edited);
  const before=await lib.WordZip.loadAsync(word),after=await lib.WordZip.loadAsync(await file.arrayBuffer());
  const diff=[];
  for(const name of Object.keys(before.files)){
    if(before.files[name].dir)continue;
    const a=await before.file(name).async('uint8array'),b=await after.file(name).async('uint8array');
    if(!Buffer.from(a).equals(Buffer.from(b)))diff.push(name);
  }
  assert.deepEqual(diff,['word/document.xml']);
  const xml=await after.file('word/document.xml').async('string');
  assert.equal((xml.match(/<w:tc>/g)||[]).length,2);
  assert(xml.includes('Georgia')&&xml.includes('Verdana')&&xml.includes('1A3050')&&xml.includes('832735'));
  assert(xml.includes('Web developer</w:t>')&&xml.includes('BSc Computing &amp; Design'));
  assert(xml.includes('Heading2')&&xml.includes('w:numPr'));
  assert(xml.indexOf('400 users')<xml.indexOf('induction notes'));
  const paragraph=xml.slice(xml.lastIndexOf('<w:p>',xml.indexOf('400 users')),xml.indexOf('400 users'));
  assert(paragraph.includes('004488')&&paragraph.includes('<w:b'));
  const actual=await docs.read(new File([file],'revised.docx'));
  assert.equal(actual.replace(/\n+/g,'\n'),edited.replace(/\n+/g,'\n'));
}));
test('inserting, removing and editing paragraphs preserves the table and running header',()=>wordTest(async({word,text},docs,lib)=>{
  const edit=text.replace('Developer |','Associate |').replace('BSc Software Engineering','BSc Software Engineering\nPGCE in Computing\nDiploma in IT').replace('Portfolio 2026','Portfolio 2027');
  const out=await docs.keepLayout(word,edit);
  assert.equal((await docs.read(new File([out],'added.docx'))).replace(/\n+/g,'\n'),edit.replace(/\n+/g,'\n'));
  const xml=await (await lib.WordZip.loadAsync(await out.arrayBuffer())).file('word/document.xml').async('string');
  assert(xml.includes('PGCE in Computing')&&!xml.includes('Portfolio 2027'));
  assert(xml.indexOf('Diploma in IT')<xml.lastIndexOf('</w:tc>'));
  const shorter=text.replace('BSc Software Engineering','').replace('Wrote induction notes for new staff.','A revised note.');
  const shortOut=await docs.keepLayout(word,shorter);
  assert(!(await docs.read(new File([shortOut],'shorter.docx'))).includes('BSc Software Engineering'));
}));

test('the downloaded HTML imports, edits and exports Word without network, module loading or native decompression',async()=>{
  const vm=require('node:vm'),html=require('./standalone.cjs');
  // Run the actual inline scripts. The test only supplies DOM controls, a
  // clock and the final file-save destination, never a substitute reader.
  const elements=new Map(),timers=new Map(),noop=()=>{};
  let now=0,download=null,savedName='';
  class Clock extends Date {static now(){return now}}
  class Control{
    value='';innerHTML='';textContent='';classList={toggle:noop,remove:noop,add:noop};
    addEventListener=noop;setAttribute=noop;removeAttribute=noop;focus=noop;
    showModal=noop;close=noop;scrollIntoView=noop;
    getContext=noop;querySelectorAll=()=>[];querySelector=()=>new Control();
  }
  const get=id=>{
    if(!elements.has(id))elements.set(id,new Control());
    return elements.get(id);
  };
  const context=vm.createContext({
    document:{baseURI:'file:///Downloads/Rolefit.html',getElementById:get,documentElement:new Control(),
      querySelectorAll:()=>[],body:{append:noop},createElement:()=>({remove:noop,click(){savedName=this.download}})},
    window:{addEventListener:noop,scrollTo:noop},Date:Clock,console,File,Blob,
    Uint8Array,ArrayBuffer,DataView,TextEncoder,TextDecoder,btoa,atob,crypto,setImmediate,clearImmediate,
    URL:{createObjectURL(blob){
      assert.equal(blob.type,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      download=blob;
      return 'blob:download';
    },revokeObjectURL:noop},
    setTimeout(fn,ms){timers.set(fn,now+ms);return fn},clearTimeout:fn=>timers.delete(fn)
  });
  for(const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(match[1],context);
  const upload=f=>get('file').onchange({target:{files:[f]}});
  const source=await sourceFixture();
  await upload(source);
  assert.equal(get('cvError').textContent,'');
  assert.equal(get('cv').value,'');
  assert.ok(get('analyse').disabled);
  assert.match(get('uploadTime').textContent,/3s/);
  now=3000;
  for(const [fn,deadline] of timers)if(deadline<=now){timers.delete(fn);fn()}
  assert.match(get('cv').value,/Casey Green/);
  assert.match(get('fileStatus').innerHTML,/Original Word layout/);
  get('job').value=sample.job;
  get('compare').onsubmit({preventDefault:noop});
  // A single next step on the match screen. Keep the editor and its download
  // controls off the cover letter and out of the initial results.
  assert.equal((get('report').innerHTML.match(/role="tab"/g)||[]).length,3);
  assert.doesNotMatch(get('report').innerHTML,/downloadCv|downloadEdited/);
  assert.equal((get('reportBody').innerHTML.match(/<details name="match-detail"/g)||[]).length,3);
  assert.doesNotMatch(get('reportBody').innerHTML,/<details[^>]+ open/);
  assert.match(get('reportBody').innerHTML,/Original CV/);
  assert.match(get('draftSummary').innerHTML,/Review updated CV/);
  vm.runInContext("selectTab('letter')",context);
  assert.doesNotMatch(get('reportBody').innerHTML,/draftSummary|revisionText|downloadEdited/);
  assert.match(get('reportBody').innerHTML,/exportLetter/);
  assert.match(get('reportBody').innerHTML,/id="letterCheck"/);
  assert.match(get('letterPoints').textContent,/^\d+\/10$/);
  const before=get('letterText').value;
  get('letterText').value+=' My manual edit.';
  get('letterText').oninput();
  get('adjust').onclick();
  get('field-name').value='Casey Green';
  get('field-role').value='Junior Software Developer';
  get('field-company').value='Northbank Studio';
  get('letterWhy').value='I enjoy helping venue staff because I worked in a busy theatre.';
  get('dialogOk').onclick();
  assert.match(get('letterText').value,/busy theatre/);
  assert.equal(get('undoLetter').hidden,false);
  get('undoLetter').onclick();
  assert.equal(get('letterText').value,before+' My manual edit.');
  vm.runInContext("selectTab('cv')",context);
  assert.match(get('revisionScore').innerHTML,/Original \d+\/100/);
  assert.match(get('revisionScore').innerHTML,/Draft match \d+\/100/);
  assert.match(get('reportBody').innerHTML,/id="revisionText"/);
  assert.equal((get('reportBody').innerHTML.match(/id="downloadEdited"/g)||[]).length,1);
  assert.doesNotMatch(get('reportBody').innerHTML,/id="asPDF"/);
  get('formatOptions').onclick();
  get('asPDF').onclick();
  get('cancelDialog').onclick();
  assert.match(get('downloadEdited').innerHTML,/Download Word/);
  assert.equal(vm.runInContext('current.asPdf',context),false);
  get('formatOptions').onclick();
  get('asPDF').onclick();
  get('dialogOk').onclick();
  assert.match(get('downloadEdited').innerHTML,/Download PDF/);
  get('formatOptions').onclick();
  get('asWord').onclick();
  get('dialogOk').onclick();
  assert.match(get('downloadEdited').innerHTML,/Download Word/);
  const editor=get('revisionText');
  editor.value=editor.value.replace('300 users','420 users');
  editor.oninput();
  await get('downloadEdited').onclick();
  assert.match(savedName,/Updated-CV\.docx$/);
  const reopened=await read(new File([download],savedName));
  assert.match(reopened,/420 users/);
  assert.match(reopened,/Portfolio 2026/);
  assert.equal(reopened.replace(/\n+/g,'\n'),editor.value.replace(/\n+/g,'\n'));
  const parts=await readZip(await download.arrayBuffer());
  assert.match(parts[0].xml,/<w:tbl>/);
  await upload(new File(['bad'],'bad.docx'));
  assert.match(get('cvError').textContent,/DOCX/);
  assert.match(get('cv').value,/Casey Green/);
});

test('mislabeled and protected Word uploads give specific next steps',async()=>{
  await assert.rejects(()=>read(new File(['%PDF-1.4'],'cv.docx')),/\.pdf extension/);
  const ole=Uint8Array.from([208,207,17,224,161,177,26,225]);
  await assert.rejects(()=>read(new File([ole],'cv.docx')),/unlocked/);
  await assert.rejects(()=>read({name:'cv.docx',size:5,arrayBuffer:async()=>{throw Error()}}),/local copy/);
});

test('a Word part stored as UTF-16 can be edited and opened again',async()=>{
  const {WordZip}=await import('./dist/lib/docx.mjs');
  const docs=require('./dist/documents');
  const zip=await WordZip.loadAsync(await (await sourceFixture()).arrayBuffer());
  const xml=await zip.file('word/document.xml').async('string');
  const encoded=Buffer.from('\ufeff'+xml.replace(/utf-8/i,'UTF-16'),'utf16le');
  zip.file('word/document.xml',encoded);
  const input=new File([await zip.generateAsync({type:'uint8array',compression:'DEFLATE'})],'document.docx');
  const {word,text}=await docs.read(input,true);
  const edit=text.replace('Casey Green','Lee Bryant');
  const revised=await docs.keepLayout(word,edit);
  assert.match((await docs.readZip(await revised.arrayBuffer()))[0].xml,/encoding="UTF-8"/i);
  assert.equal(await docs.read(new File([revised],'new.docx')),edit);
});

test('advert markup does not change weights or count benefits as requirements',()=>{
  const md='## **Software Developer**\n**Location:** London\\\n### **Essential requirements**\n- Python and SQL\n### **Desirable requirements**\n- Docker\n### **Benefits**\n- Mentoring and training in React';
  const plain='Software Developer\nLocation: London\nEssential requirements\nPython and SQL\nDesirable requirements\nDocker\nBenefits\nMentoring and training in React';
  const terms=job=>analyse('Skills\nSQL',job).reqs.map(k=>[k.name,k.weight]);
  assert.deepEqual(terms(md),terms(plain));
  assert.deepEqual(Object.fromEntries(terms(md)),{Python:3,SQL:3,Docker:1});
});

test('cosmetic changes earn no points and dates stay out of bullet lists',()=>{
  const e=require('./dist/engine'),job='Essential skills\nPython, SQL and Docker';
  const cv='Skills\nFrench, Python\nExperience\nMay 2025\n- Present\n- Wrote training guides for local businesses.';
  const report=analyse(cv,job),updated=e.revise(cv,report).text;
  assert.match(updated,/Python, French/);
  assert.equal(e.compareDraft(report,updated).delta,0);
  assert.match(updated,/May 2025\n- Present/);
  assert.doesNotMatch(updated,/SQL|Docker/);
  const old=updated.replace('- Present','• Present');
  assert.equal(e.revise(old,analyse(old,job)).text,updated);
});

test('a clearer example earns the previewed points after a real Word export and re-upload',async()=>{
  const e=require('./dist/engine'),docs=require('./dist/documents');
  const job='Essential skills\nSQL, Python, version control, collaboration, Git and REST APIs';
  const cv='Sam Ho\nSkills\nSQL, Python\nBranching and pull requests\nExperience\nData lead\nMay 2025\n- Present\n- Work with colleagues to plan reports.\n- Built a report. Tools used: Python.\nEducation\nBSc 2020';
  const source=await docs.makeCv(cv);
  const {word,text}=await docs.read(new File([source],'source.docx'),true);
  const report=analyse(text,job),draft=e.revise(text,report).text;
  const preview=e.compareDraft(report,draft);
  assert.ok(preview.delta>0);
  assert.ok(preview.gained.includes('Version control')&&preview.gained.includes('Collaboration'));
  assert.ok(preview.evidence.includes('Python'));
  assert.doesNotMatch(draft,/\bGit\b|REST APIs/);
  assert.equal(e.revise(draft,preview.next).text,draft);
  async function reopen(value){
    const doc=await docs.keepLayout(word,value);
    const actual=await docs.read(new File([doc],'updated.docx'));
    assert.equal(analyse(actual,job).score,analyse(value,job).score);
    return actual;
  }
  const checked=await reopen(draft);
  assert.equal(analyse(checked,job).score,report.score+preview.delta);
  const place=e.exampleLocations(draft).at(-1).offset;
  const example='Used SQL to reconcile quarterly sales figures.';
  assert.throws(()=>e.withExample(draft,job,'SQL','I have never used SQL to run reports.',place));
  assert.throws(()=>e.withExample(draft,job,'SQL',example,-1));
  const added=e.withExample(draft,job,'SQL',example,place);
  const withProof=await reopen(added.text);
  assert.match(withProof,/Used SQL to reconcile quarterly sales figures\.\n+Education/);
  assert.ok(analyse(withProof,job).score>preview.next.score);
  assert.throws(()=>e.withExample(added.text,job,'SQL',example,place),/already/);
});

test('one acceptable option satisfies a choice and preserves the right skill in the letter',()=>{
  const cv='Experience\nBuilt an internal Python tool to plan workshop times.';
  for(const ask of ['At least one of Java, Python or JavaScript.', 'Java, Python, or JavaScript', 'Java or Python or JavaScript']){
    const result=analyse(cv,'Essential skills\n'+ask);
    assert.equal(result.reqs.length,1);
    assert.equal(result.match[0].name,'Python');
    assert.equal(result.thin.length,0);
    assert.doesNotMatch(letter(result),/Java/);
  }
  const both=analyse(cv,'Essential skills\nJava and Python');
  assert.equal(both.reqs.length,2);
  assert.equal(both.missing[0].name,'Java');
  const cloud=analyse('Deployed my service on Azure in 2023.','Essential skills\nAWS or Azure');
  assert.equal(cloud.match[0].name,'Azure');
  assert.equal(cloud.missing.length,0);
  const strict=analyse(cv,'Essential skills\nJava or Python\nMust use Java');
  assert.ok(strict.missing.some(k=>k.name==='Java'));
});

test('a relevant qualification counts as evidence, without crediting a student outcome',()=>{
  const job='Essential requirements\nA degree in Computer Science, Software Engineering or equivalent practical experience.';
  for(const major of ['Computer Science','Software Engineering']){
    const r=analyse('Education\nBSc '+major+', 2023',job);
    assert.equal(r.reqs.length,1);
    assert.equal(r.match[0].credential,true);
    assert.match(r.match[0].proof,/BSc/);
  }
  assert.equal(analyse('Students I have taught went on to study Computer Science.\nEducation\nBSc Geography',job).match.length,0);
  assert.equal(analyse('I have no degree in software engineering.',job).match.length,0);
});

test('every example needs related evidence and remains outside automatic CV revisions',()=>{
  const e=require('./dist/engine');
  const cv='Skills\nGitHub, SQL, Python\nExperience\nDeveloper\n• Updated an internal dashboard for the team.';
  const job='Required skills\nGit, SQL and relational databases\nDesirable skills\nAWS or Azure';
  const a=analyse(cv,job),draft=e.revise(cv,a).text;
  const plan=e.evidencePlan(draft,analyse(draft,job));
  assert.ok(plan.steps.some(s=>s.name==='Git'));
  assert.ok(plan.steps.some(s=>s.name==='Relational databases'));
  assert.ok(!plan.steps.some(s=>/AWS|Azure/.test(s.name)));
  assert.doesNotMatch(draft,/\bGit\b|relational databases|AWS|Azure/i);
  const negative=cv+'\nI have never used Git.';
  assert.ok(!e.evidencePlan(negative,analyse(negative,job)).steps.some(s=>s.name==='Git'));
});

test('each estimated gain holds after rescoring, including overlapping terms and rounding',async()=>{
  const e=require('./dist/engine'),docs=require('./dist/documents');
  const input='Lee Brown\nlee@example.org\nSkills\nSQL, Python\nBranches and pull requests\nTesting and debugging\nExperience\nData assistant 2023\n• Wrote a Python script to generate stock reports.\nEducation\nBSc Computer Science';
  const job='Junior Software Developer\nEssential requirements\nAt least one of Java, Python or JavaScript.\nGit and version control\nRelational databases and SQL\nObject-oriented programming\nCode reviews and automated testing';
  const original=await docs.makeCv(input);
  const {word,text}=await docs.read(new File([original],'test.docx'),true);
  let draft=e.revise(text,analyse(text,job)).text;
  const baseline=analyse(draft,job),plan=e.evidencePlan(draft,baseline);
  assert.equal(plan.steps.length,5);
  assert.equal(baseline.score+plan.gain,100);
  for(let i=0;i<plan.steps.length;i++){
    const before=analyse(draft,job);
    const suggested=e.evidencePlan(draft,before);
    const best=suggested.steps[0];
    assert.equal(before.score+suggested.gain,100);
    assert.ok(suggested.steps.every(s=>s.gain<=best.gain));
    draft=e.withExample(draft,job,best.name,best.sentence,e.exampleLocations(draft)[0].offset).text;
    assert.equal(analyse(draft,job).score,before.score+best.gain);
  }
  const output=await docs.keepLayout(word,draft);
  const readBack=await docs.read(new File([output],'reviewed.docx'));
  assert.equal(analyse(readBack,job).score,100);
  assert.equal(e.evidencePlan(readBack,analyse(readBack,job)).steps.length,0);
});

test('reviewed web project can replace the source bullet without duplicating it',()=>{
  const e=require('./dist/engine'),job='Required skills\nWeb applications and SQL';
  const cv='Projects\n• Built a website for a sports team to track match results.';
  const plan=e.evidencePlan(cv,analyse(cv,job));
  const step=plan.steps[0];
  assert.equal(step.name,'Web applications');
  assert.throws(()=>e.withExample(cv,job,step.name,step.sentence,cv.length,'out of date'),/changed/);
  const edited=e.withExample(cv,job,step.name,step.sentence,cv.length,step.source);
  assert.equal(edited.text,'Projects\n• Built a web application for a sports team to track match results.');
});

test('a target heading cannot buy points or rewrite an employment title',()=>{
  const e=require('./dist/engine');
  const job='Marketing Manager\nEssential skills\nSEO and Excel';
  const cv='Lee Hall\nJunior developer\nContact\nlee@example.org\nSkills\nExcel\nExperience\nWeb developer 2022\nI am a tutor looking to move into development. I built a calculator.';
  const draft=e.revise(cv,analyse(cv,job)).text;
  assert.match(draft,/Target role: Marketing Manager/);
  assert.match(draft,/Web developer 2022/);
  assert.doesNotMatch(draft,/move into development/);
  assert.equal(analyse('Target role: SEO Manager\n'+cv,job).score,analyse(cv,job).score);
});

test('teaching and holding a qualification are different evidence',()=>{
  const job='Computing Lecturer\nEssential skills\nPGCE and experience delivering BTEC courses.';
  const degree='Education\nPGCE\nBTEC qualification';
  const held=analyse(degree,job);
  assert.ok(held.match.find(t=>t.name==='PGCE').credential);
  assert.ok(held.missing.some(t=>t.name==='BTEC'));
  assert.ok(analyse(degree+'\nExperience\nTaught BTEC courses to 20 students.',job).match.find(t=>t.name==='BTEC').proof);
});

test('job-specific prompts can improve a draft without automatically claiming qualifications',()=>{
  const e=require('./dist/engine');
  const cases=[
    ['Computing Lecturer','Classroom management and safeguarding','Taught first year college students.','Classroom management'],
    ['Health Data Analyst','Data quality and dashboards','Built a website using health data to compare weekly trends. SQL','Data quality'],
    ['Business Analyst','Process improvement and written communication','Prepared project briefs for a team.','Process improvement'],
    ['E-commerce Assistant','Content management and accessibility','Built a website to share local events.','Content management'],
    ['Commis Chef','Food safety and stock control','Kitchen Porter and Prep Chef','Food safety']
  ];
  for(const [role,needs,fact,skill] of cases){
    const job=role+'\nEssential skills\n'+needs,cv='Lee West\nExperience\n'+fact+'\n2025';
    const auto=e.revise(cv,analyse(cv,job)).text;
    const r=analyse(auto,job),s=e.evidencePlan(auto,r).steps.find(step=>step.name===skill);
    assert.ok(s,skill);
    assert.ok(r.missing.some(t=>t.name===skill));
    assert.ok(!auto.includes(s.sentence));
    const changed=e.withExample(auto,job,s.name,s.sentence,e.exampleLocations(auto)[0].offset).text;
    assert.equal(analyse(changed,job).score,r.score+s.gain);
  }
});

test('PDF reading restores wrapped bullets, roles and dates without joining the next skill',()=>{
  const run=(str,x,y,width)=>({str,transform:[10,0,0,10,x,y],width,height:10});
  const parts=[run('Skills',40,742,35),run('•',40,720,4),run('Customer service',54,720,84),
    run(': I helped customers choose products and',138,720,200),run('resolved enquiries in store.',54,707,136),
    run('• Excel',40,688,42),run('Experience',40,650,55),run('Sales Assistant',40,632,72),run('2022 to 2024',410,632,72)];
  assert.equal(readItems(parts),'Skills\n• Customer service: I helped customers choose products and resolved enquiries in store.\n• Excel\nExperience\nSales Assistant 2022 to 2024');
});

test('a PDF sidebar is read independently even when content streams alternate columns',()=>{
  const view={width:600,convertToViewportPoint:(x,y)=>[x,y]};
  const rows=['Casey Smith','Contact','Skills','Python','Testing','Writing','Education'];
  const main=['Profile','Sales assistant','Work experience','Sales team','Cashier','References','Available'];
  const parts=rows.flatMap((t,i)=>[t,main[i]].map((str,j)=>({str,transform:[10,0,0,10,j?240:22,20+i*18],width:j?120:84,height:10})));
  assert.equal(readItems(parts,view),[...rows,...main].join('\n'));
});

test('page selection separates variants, follows source order, rejects empty ranges and keeps normal continuations',()=>{
  const p=require('./dist/pdf');
  const first='Casey Moss\ncasey@example.org\nProfile\nWeb designer\nSkills\nHTML';
  const next='Experience\nWorked with clients to improve booking forms.\nEducation\nCollege';
  assert.equal(p.isBundle([first,next]),false);
  assert.equal(p.isBundle([first,first.replace('designer','developer')]),true);
  assert.equal(p.textFromPages([first,next],[1,0,0]),first+'\n\n'+next);
  assert.equal(p.textFromPages([first,next],[1]),next);
  assert.throws(()=>p.textFromPages(['',first],[0]),/at least one/);
  assert.throws(()=>p.textFromPages(['a'.repeat(120001)],[0]),/120,000/);
});

test('student project work can show collaboration without inventing a language or a completed degree',()=>{
  const e=require('./dist/engine');
  const cv='Casey Moss\nProfile\nI am a computer science student with two years of experience in retail.\nSkills\n• Project management: I took part in several group projects at university.\nEducation\nComputer Science BSc\nPredicted 2027';
  const job='Software Developer\nEssential skills\nCollaboration and Python.\nA degree in Computer Science.';
  const draft=e.revise(cv,analyse(cv,job)).text;
  assert.match(draft,/I collaborated on several group projects/);
  assert.match(draft,/Predicted 2027/);
  assert.doesNotMatch(draft,/Python|graduated|I hold a degree/);
  assert.equal(e.revise(draft,analyse(draft,job)).text,draft);
  const negative=cv.replace('I took part','I never took part');
  assert.doesNotMatch(e.revise(negative,analyse(negative,job)).text,/collaborated/);
});

test('PDF export is searchable and preserves text, score and page boundaries after re-import',async()=>{
  const d=require('./dist/documents');
  const originalDocument=globalThis.document,originalMatrix=globalThis.DOMMatrix;
  // Text extraction alone needs no canvas. PDF.js constructs an unused
  // graphics matrix at module initialisation in Node without a canvas package.
  globalThis.DOMMatrix??=class {};
  globalThis.document={baseURI:require('node:url').pathToFileURL(__dirname+'/dist/index.html').href};
  try{
    const cv=sample.cv+'\nProjects\n'+Array.from({length:48},(_,i)=>'• Delivered project '+(i+1)+' using Excel to analyse the results of the customer survey.').join('\n');
    const pdf=await d.makePdf(cv);
    assert.equal(pdf.type,'application/pdf');
    const result=await d.read(new File([pdf],'CV.PDF'),true);
    assert(result.pdf.pages.length>1);
    assert.equal(result.pdf.bundle,false);
    assert(d.samePdfText(cv,result.text));
    assert.equal(analyse(result.text,sample.job).score,analyse(cv,sample.job).score);
    assert(!d.samePdfText(cv,result.text+' Extra text'));
    assert.match(await d.read(new File([pdf],'download',{type:'application/pdf'})),/project 48/);
    const {PDFDocument,StandardFonts}=await import('./dist/lib/pdfwrite.mjs');
    const blank=await PDFDocument.create();blank.addPage();
    await assert.rejects(d.read(new File([await blank.save()],'scan.pdf')),/text recognition/);
    blank.addPage().drawText('Skills and experience',{font:await blank.embedFont(StandardFonts.Helvetica),x:30,y:500});
    const mixed=await d.read(new File([await blank.save()],'mixed.pdf'),true);
    assert(mixed.pdf.choose&&mixed.pdf.partial);
    assert.deepEqual(mixed.pdf.selected,[1]);
    await assert.rejects(d.makePdf('李明\nSkills\nPython'),/Choose Word/);
  }finally{
    if(!originalDocument)delete globalThis.document;else globalThis.document=originalDocument;
    if(!originalMatrix)delete globalThis.DOMMatrix;else globalThis.DOMMatrix=originalMatrix;
  }
});
