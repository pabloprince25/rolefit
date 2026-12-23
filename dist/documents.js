'use strict';

/* Client-only import and export. Binary readers are loaded on demand. */
const Documents=(()=>{
  const MAX_TEXT=120000,MAX_XML=12*1024*1024;
  const moduleCache=new Map();
  const offline=typeof OFFLINE_LIBS!=='undefined';
  async function library(name){
    if(!moduleCache.has(name)){
      const pending=offline?Promise.resolve().then(()=>OFFLINE_LIBS[name]()):import('./lib/'+name);
      moduleCache.set(name,pending);
    }
    try{return await moduleCache.get(name)}
    catch{
      moduleCache.delete(name);
      const format=name==='docx.mjs'?'Word':'PDF';
      throw Error('The '+format+' reader could not start. Open the latest Rolefit.html in a recent browser and try again.');
    }
  }
  const invalidWord=()=>Error('This file isn’t a readable DOCX. Open it in Word and save a new .docx copy.');
  // Use the same bundled JSZip reader on all browsers. Stop a growing entry
  // at its declared length rather than trusting the compressed file size.
  function unpack(entry,expected){
    if(!entry||entry.dir)throw invalidWord();
    return new Promise((resolve,reject)=>{
      const out=new Uint8Array(expected);
      const stream=entry.internalStream('uint8array');
      let cursor=0;
      stream.on('data',chunk=>{
        if(cursor+chunk.length>expected){stream.pause();reject(invalidWord());return}
        out.set(chunk,cursor);cursor+=chunk.length;
      });
      stream.on('error',()=>reject(invalidWord()));
      stream.on('end',()=>cursor===expected?resolve(out):reject(invalidWord()));
      stream.resume();
    });
  }
  async function readZip(buffer){
    // Read only Word body and running heads, never macros, attachments or external links.
    const bytes=new Uint8Array(buffer),view=new DataView(buffer);
    const short=i=>view.getUint16(i,true),long=i=>view.getUint32(i,true);
    const decode=new TextDecoder(),bad=()=>{throw invalidWord()};
    if(bytes.length<4)bad();
    if(long(0)===0xe011cfd0)throw Error('This looks like an old Word file or a password-protected document. Save an unlocked .docx copy in Word.');
    if(long(0)===0x46445025)throw Error('This is a PDF with a Word filename. Give it a .pdf extension and try again.');
    let end=bytes.length-22;
    while(end>=0&&end>=bytes.length-65557&&long(end)!==0x06054b50)end--;
    if(end<0||end<bytes.length-65557)bad();
    const count=short(end+10);
    if(count>10000)bad();
    let idx=long(end+16),total=0;
    const entries=new Map();
    for(let i=0;i<count;i++){
      if(idx+46>end)bad();
      if(long(idx)!==0x02014b50)bad();
      const nameLength=short(idx+28),extra=short(idx+30)+short(idx+32);
      const name=decode.decode(bytes.slice(idx+46,idx+46+nameLength));
      const method=short(idx+10),size=long(idx+20),unpacked=long(idx+24),offset=long(idx+42);
      idx+=46+nameLength+extra;
      if(idx>end)bad();
      if(!/^word\/(?:document|header\d*|footer\d*)\.xml$/.test(name))continue;
      if(entries.has(name)||offset+30>end)bad();
      if(unpacked+total>MAX_XML)throw Error('This Word file expands to too much text. Paste the CV text instead.');
      if(long(offset)!==0x04034b50||short(offset+6)&1)bad();
      const start=offset+30+short(offset+26)+short(offset+28);
      if(start+size>long(end+16)||(method!==8&&(method!==0||size!==unpacked)))bad();
      entries.set(name,unpacked);
      total+=unpacked;
    }
    if(!entries.has('word/document.xml'))bad();
    const {WordZip}=await library('docx.mjs');
    const zip=await WordZip.loadAsync(bytes,{createFolders:false}).catch(bad);
    const texts=[];
    for(const [name,size] of entries){
      const data=await unpack(zip.file(name),size);
      const encoding=data[0]===255&&data[1]===254?'utf-16le':data[0]===254&&data[1]===255?'utf-16be':'utf-8';
      const xml=(encoding==='utf-8'?decode:new TextDecoder(encoding)).decode(data);
      if(/<!DOCTYPE|<!ENTITY/i.test(xml))bad();
      texts.push({name,xml});
    }
    return texts.sort((a,b)=>a.name.localeCompare(b.name));
  }
  const wordEditor=()=>typeof WordLayout==='undefined'?require('./word.js'):WordLayout;
  async function docx(buffer){
    const parts=await readZip(buffer);
    const lib=await library('docx.mjs');
    return wordEditor().parse(parts,lib.wordSax()).text;
  }
  async function keepLayout(buffer,text){
    if(!text.trim()||!buffer||buffer.byteLength>10*1024*1024)throw Error('Invalid Word source.');
    const parts=await readZip(buffer);
    const lib=await library('docx.mjs');
    const engine=typeof CVEngine==='undefined'?require('./engine.js'):CVEngine;
    return wordEditor().build(buffer,parts,text,lib,engine.sectionName);
  }
  const pdfLayout=()=>typeof PdfLayout==='undefined'?require('./pdf.js'):PdfLayout;
  const readItems=(items,view)=>pdfLayout().readItems(items,view);
  const fromPages=(pages,indices)=>pdfLayout().textFromPages(pages,indices);
  const tidy=s=>s.replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim();
  async function pdf(buffer){
    const lib=await library('pdf.min.mjs');
    if(offline)globalThis.pdfjsWorker=await library('pdf.worker.min.mjs');
    else lib.GlobalWorkerOptions.workerSrc=new URL('./lib/pdf.worker.min.mjs',document.baseURI).href;
    const opts={data:new Uint8Array(buffer),isEvalSupported:false,disableFontFace:true,useSystemFonts:true,enableXfa:false,useWasm:false};
    if(!offline)opts.standardFontDataUrl=new URL('./lib/standard_fonts/',document.baseURI).href;
    const task=lib.getDocument(opts);
    try{
      const doc=await task.promise;
      if(doc.numPages>50)throw Error('Use a CV with 50 pages or fewer, or paste the main text.');
      const pages=[];
      let size=0;
      for(let i=1;i<=doc.numPages;i++){
        const page=await doc.getPage(i);
        const text=await page.getTextContent();
        const content=tidy(readItems(text.items,page.getViewport({scale:1})));
        size+=content.length;
        if(size>600000)throw Error('This PDF contains too much text. Save only the pages you need and try again.');
        pages.push(/\p{L}{2}/u.test(content)?content:'');
        page.cleanup();
      }
      return pages;
    }catch(err){
      if(err.name==='PasswordException')throw Error('This PDF needs a password. Paste the CV text or choose an unlocked copy.');
      if(/^(Use a CV|This PDF)/.test(err.message))throw err;
      throw Error('Couldn’t read this PDF. Try a text-based PDF or paste your CV.');
    }finally{await task.destroy().catch(()=>{})}
  }
  async function read(file,withSource=false){
    const ext=file.type==='application/pdf'&&!/\.(?:docx|txt)$/i.test(file.name)?'pdf':file.name.split('.').pop().toLowerCase();
    if(!['pdf','docx','txt'].includes(ext))throw Error('Choose a PDF, DOCX or TXT file, or paste your CV.');
    if(file.size>10*1024*1024)throw Error('This file exceeds 10 MB. Choose a smaller copy or paste the text.');
    if(!file.size)throw Error('The selected file is empty.');
    let buffer;
    try{buffer=await file.arrayBuffer()}
    catch{throw Error('The browser could not open this file. Save a local copy, then choose it again.')}
    let result,source=null;
    try{
      if(ext==='pdf'){
        const pages=await pdf(buffer);
        const valid=pages.map((t,i)=>t?i:-1).filter(i=>i>=0);
        if(!valid.length)throw Error('This PDF has no selectable text. For a scan, use text recognition (OCR) first or paste the CV text.');
        const bundle=pages.length>1&&pdfLayout().isBundle(pages);
        const partial=valid.length!==pages.length;
        const choose=withSource&&(bundle||partial||pages.join('\n\n').length>MAX_TEXT);
        const selected=choose?[valid[0]]:valid;
        result=fromPages(pages,selected);
        source={pages,selected,choose:!!choose,bundle,partial};
      }
      else if(ext==='docx')result=await docx(buffer);
      else{
        const first=new Uint8Array(buffer).slice(0,2);
        const encoding=first[0]===255&&first[1]===254?'utf-16le':first[0]===254&&first[1]===255?'utf-16be':'utf-8';
        result=new TextDecoder(encoding).decode(buffer);
        if(encoding==='utf-8'&&result.includes('\ufffd'))result=new TextDecoder('windows-1252').decode(buffer);
        if(result.includes('\0'))throw Error('This file does not look like plain text. Paste your CV instead.');
      }
    }catch(err){
      if(/^(?:This |The (?:Word|PDF) reader |Couldn’t |Use a |Choose )/.test(err?.message))throw err;
      if(ext==='docx')throw Error('Rolefit couldn’t read this Word document. Save a new .docx copy in Word and try again.');
      if(ext==='pdf')throw Error('Couldn’t read this PDF. Choose an unlocked copy with selectable text.');
      throw Error('Couldn’t read this text file. Save it as UTF-8 or paste the text.');
    }
    result=tidy(result);
    if(!/\p{L}{2}/u.test(result))throw Error(ext==='pdf'?'No text found. Scanned PDFs need text recognition first. You can also paste your CV.':'No readable text found. Try another file or paste your CV.');
    if(result.length>MAX_TEXT)throw Error('This CV contains too much text. Paste up to 120,000 characters.');
    if(withSource)return {text:result,word:ext==='docx'?buffer:null,pdf:source};
    return result;
  }
  async function makeDocx(letter){
    const {Document,Paragraph,TextRun,Packer}=await library('docx.mjs');
    const children=letter.replace(/\r/g,'').trim().split(/\n\s*\n/).map(block=>{
      return new Paragraph({spacing:{after:245,line:300},children:block.split('\n').map((text,i)=>new TextRun({text:text.replace(/[\x00-\x08\x0B-\x1F]/g,''),break:i?1:0,font:'Calibri',size:23,color:'20222A'}))});
    });
    return Packer.toBlob(new Document({creator:'Rolefit',title:'Cover letter',sections:[{properties:{page:{size:{width:11906,height:16838},margin:{left:1350,top:1350,right:1350,bottom:1350}}},children}]}));
  }
  async function makeCv(text){
    if(!text.trim())throw Error('Add your CV text before downloading.');
    const {Document,Paragraph,TextRun,Packer,BorderStyle,HeadingLevel}=await library('docx.mjs');
    const engine=typeof CVEngine==='undefined'?require('./engine.js'):CVEngine;
    const rows=text.trim().replace(/\r\n?/g,'\n').split('\n');
    const name=engine.identify('',text).name;
    const children=[];
    let gap=false,contact=true;
    for(let i=0;i<rows.length;i++){
      const row=rows[i].replace(/[\x00-\x08\x0B-\x1F]/g,'').trim();
      if(!row){gap=true;continue}
      const heading=engine.sectionName(row);
      const bullet=row.match(engine.bulletPattern);
      const title=i===0&&name&&row===name;
      const info=contact&&!heading&&!title&&(/@|linkedin\.com|github\.com|(?:\d[\s()+-]*){9}/i.test(row));
      const job=!heading&&!bullet&&!info&&!title&&row.length<115&&/\b(?:19|20)\d{2}\b/.test(row)&&!/[.!?]$/.test(row);
      if(heading||bullet)contact=false;
      const paragraph={
        spacing:{before:heading?(i?185:0):gap?100:job?70:0,after:heading?95:bullet?50:65,line:266},
        widowControl:true,keepNext:Boolean(heading||title||job)
      };
      if(heading){
        paragraph.heading=HeadingLevel.HEADING_1;
        paragraph.border={bottom:{style:BorderStyle.SINGLE,size:5,color:'C7D5E4',space:3}};
      }
      if(bullet)paragraph.bullet={level:0};
      const run=new TextRun({
        text:bullet?bullet[2]:row,
        font:'Calibri',size:title?38:heading?25:info?20:22,
        bold:Boolean(title||heading||job),
        color:title?'152743':heading?'214D84':info?'43546A':'202B3A'
      });
      children.push(new Paragraph({...paragraph,children:[run]}));
      gap=false;
    }
    // No report data, job advert, tracked changes or unapproved text in the file.
    const layout={size:{width:11906,height:16838},margin:{top:930,bottom:930,left:1060,right:1060}};
    return Packer.toBlob(new Document({creator:'Rolefit',title:'CV',sections:[{properties:{page:layout},children}]}));
  }
  function download(blob,name){
    const url=URL.createObjectURL(blob),anchor=document.createElement('a');
    anchor.href=url;anchor.download=name;document.body.append(anchor);anchor.click();anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  const makePdf=async text=>pdfLayout().build(text,await library('pdfwrite.mjs'));
  const samePdfText=(before,after)=>pdfLayout().equivalent(before,after);
  return {read,makeDocx,makeCv,makePdf,samePdfText,keepLayout,download,readZip,readItems,fromPages};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Documents;
