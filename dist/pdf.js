'use strict';

// PDF.js returns positioned glyph runs. Reconstruct each page separately so
// page ranges, continued bullets and sidebars are handled before analysis.
const PdfLayout=(()=>{
  const engine=()=>typeof CVEngine==='undefined'?require('./engine.js'):CVEngine;
  const date=/^(?:(?:[a-z]{3,9}\.?\s+)?(?:19|20)\d{2}|(?:0?[1-9]|1[012])[./]\d{2,4})(?:\s*(?:-|–|—|to)\s*(?:present|now|current|(?:[a-z]{3,9}\.?\s+)?(?:19|20)\d{2}))?$/i;
  const dateTail=/^[-–—]\s*(?:present|now|current|(?:[a-z]{3,9}\.?\s+)?(?:19|20)\d{2})$/i;
  const marker=/^[•●▪‣◦►◆*–—-](?:\s|$)/u;
  const contact=/@|(?:https?:\/\/|www\.|linkedin\.com|github\.com)|(?:\d[\s()+-]*){9}/i;
  function linesFrom(items,viewport){
    const glyphs=[];
    for(const item of items){
      if(!item.str?.trim()||!item.transform)continue;
      const [a,b,,,tx,ty]=item.transform;
      const [x,y]=viewport?viewport.convertToViewportPoint(tx,ty):[tx,-ty];
      const h=Math.abs(item.height)||Math.hypot(a,b)||10;
      if(![x,y,h,item.width].every(Number.isFinite))continue;
      const clean=item.str.replace(/[\u00ad\u200b\ufeff]/g,'').replace(/[\uf0b7\uf0a7]/g,'•').replace(/[\ufb00-\ufb06]/g,s=>s.normalize('NFKC')).replace(/\s+/g,' ');
      if(clean.trim())glyphs.push({x,y,h,end:x+item.width,t:clean});
    }
    glyphs.sort((a,b)=>a.y-b.y||a.x-b.x);
    const rows=[];
    for(const part of glyphs){
      const row=rows.at(-1);
      if(!row||Math.abs(row.y-part.y)>Math.max(1.4,Math.min(part.h,row.h)*.3))rows.push({y:part.y,h:part.h,parts:[part]});
      else row.parts.push(part);
    }
    for(const row of rows)row.parts.sort((a,b)=>a.x-b.x);
    return rows;
  }
  function joinRuns(parts){
    let out='',last=null;
    for(const p of parts){
      if(last&&Math.abs(p.x-last.x)<.8&&p.t===last.t)continue;
      if(last&&p.x-last.end>Math.max(.7,Math.min(last.h,p.h)*.125)&&!/\s$/.test(out)&&!/^\s/.test(p.t))out+=' ';
      out+=p.t;
      last=p;
    }
    return {x:parts[0].x,end:parts.at(-1).end,y:parts[0].y,h:parts.at(-1).h,t:out.trim().replace(/\s+/g,' ').replace(/^([•●▪‣◦►◆])(?=\S)/u,'$1 ')};
  }
  // Choose a persistent empty gutter. A row of dates alone isn't a column.
  function lanes(rows,width){
    if(rows.length<7||!width)return [rows];
    let candidate=null;
    for(let i=22;i<=78;i++){
      const x=width*i/100;
      let left=0,right=0,across=0,bodyLeft=0,bodyRight=0;
      let minL=Infinity,maxL=-Infinity,minR=Infinity,maxR=-Infinity;
      for(const {parts,y} of rows){
        if(parts.some(p=>p.x<x+4&&p.end>x-4)){across++;continue}
        const l=parts.filter(p=>p.end<=x-4),r=parts.filter(p=>p.x>=x+4);
        if(l.length){
          left++;minL=Math.min(y,minL);maxL=Math.max(y,maxL);
          if(l.some(p=>p.t.trim().length>4&&!date.test(p.t.trim())&&!dateTail.test(p.t.trim())))bodyLeft++;
        }
        if(r.length){
          right++;minR=Math.min(y,minR);maxR=Math.max(y,maxR);
          if(r.some(p=>p.t.trim().length>4&&!date.test(p.t.trim())&&!dateTail.test(p.t.trim())))bodyRight++;
        }
      }
      if(Math.min(left,right)<4||Math.min(bodyLeft,bodyRight)<3||across>Math.max(1,rows.length*.075))continue;
      if(Math.min(maxL,maxR)-Math.max(minL,minR)<42)continue;
      const score=Math.min(bodyLeft,bodyRight)*2+left+right-across*12;
      if(!candidate||score>candidate.score)candidate={x,score};
    }
    if(!candidate)return [rows];
    const groups=[];
    let left=[],right=[];
    const flush=()=>{if(left.length)groups.push(left);if(right.length)groups.push(right);left=[];right=[]};
    for(const row of rows){
      if(row.parts.some(p=>p.x<candidate.x+4&&p.end>candidate.x-4)){
        flush();groups.push([row]);continue;
      }
      const l=row.parts.filter(p=>p.x<candidate.x),r=row.parts.filter(p=>p.x>=candidate.x);
      if(l.length)left.push({...row,parts:l});
      if(r.length)right.push({...row,parts:r});
    }
    flush();return groups;
  }
  function paragraphs(rows){
    const lines=[];
    for(let i=0;i<rows.length;i++){
      let parts=rows[i].parts;
      // In date rails the end of a date range is often on the next line.
      const next=rows[i+1];
      if(date.test(parts[0].t.trim())&&next&&dateTail.test(next.parts[0].t.trim())&&
          Math.abs(parts[0].x-next.parts[0].x)<4&&next.y-rows[i].y<parts[0].h*2.3){
        lines.push({...parts[0],t:parts[0].t.trim()+' '+next.parts[0].t.trim()});
        parts=parts.slice(1);next.parts=next.parts.slice(1);
        if(!next.parts.length)i++;
      }
      if(parts.length)lines.push(joinRuns(parts));
    }
    const result=[];
    let last=null,block=null;
    const right=lines.reduce((r,t)=>Math.max(r,t.end),0);
    for(const line of lines){
      const t=line.t,section=engine().sectionName(t),bullet=marker.test(t)&&!dateTail.test(t);
      const standalone=section||date.test(t)||dateTail.test(t)||contact.test(t)||/^[A-Z &/]{3,38}$/.test(t);
      const dy=last?line.y-last.y:0;
      const same=last&&dy>0&&dy<=Math.max(last.h,line.h)*1.57&&Math.abs(last.h-line.h)<Math.max(.6,line.h*.08);
      const isContinuation=same&&!bullet&&!standalone&&!block.fixed&&
        Math.abs(line.x-last.x)<Math.max(6,line.h*(block.bullet?2.3:.6))&&
        (block.bullet&&last.t.length>18||last.t.length>=44&&
          (right-last.end<last.h*5||/^[\p{Ll}]/u.test(t)||last.t.length>=67)||
          last.t.length>=17&&/^[\p{Ll}]/u.test(t)&&!/[.!?:]$/.test(last.t)||
          last.t.length>8&&/[,/-]$/.test(last.t)&&right-last.end<last.h*3);
      if(isContinuation){
        block.t+=(/-$/.test(block.t)&&/^[a-z]/.test(t)?'':' ')+t;
      }else{
        block={t,bullet,fixed:!!standalone};
        result.push(block);
      }
      last=line;
    }
    return result.map(b=>b.t).join('\n');
  }
  function readItems(items,viewport){
    // Keep input sizes bounded even for PDFs containing text as individual glyphs.
    if(items.length>140000)throw Error('This PDF has too many text fragments. Export just the CV pages or paste the text.');
    const rows=linesFrom(items,viewport);
    const groups=lanes(rows,viewport?.width);
    const blocks=groups.map(group=>paragraphs(group)).filter(Boolean);
    // An unlabelled opening paragraph in the main column belongs near
    // contact information, not in the last (often unrelated) sidebar section.
    if(blocks.length===2){
      const left=blocks[0].split('\n'),right=blocks[1].split('\n');
      const skills=left.findIndex(t=>/^(?:key |technical )?skills$/i.test(t));
      const opening=right.findIndex(t=>engine().sectionName(t));
      if(skills>0&&opening===1&&right[0].length>95&&
          left.slice(0,skills).some(t=>contact.test(t))&&
          /^(?:(?:professional|work) )?(?:experience|employment|projects)$/i.test(right[1])){
        left.splice(skills,0,'',right.shift(),'');
        blocks[0]=left.join('\n');blocks[1]=right.join('\n');
      }
    }
    return blocks.join('\n')+(items.at(-1)?.hasEOL?'\n':'');
  }
  function isBundle(pages){
    const seen=new Set();
    for(const text of pages){
      const lines=text.trim().split('\n');
      if(lines.filter(line=>engine().sectionName(line)).length<2)continue;
      const contacts=lines.slice(0,18).join(' ').toLowerCase().match(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/g)||[];
      const names=engine().identify('',text).name;
      const ids=[...contacts,...(names?[names.toLowerCase()]:[])];
      if(!ids.length)continue;
      if(seen.size&&(ids.some(id=>seen.has(id))||contacts.length&&[...seen].some(id=>id.includes('@'))))return true;
      ids.forEach(id=>seen.add(id));
    }
    return false;
  }
  function textFromPages(pages,indices){
    const selected=[...new Set(indices)].filter(i=>Number.isInteger(i)&&i>=0&&i<pages.length).sort((a,b)=>a-b);
    const text=selected.map(i=>pages[i]).filter(Boolean).join('\n\n').trim();
    if(!text)throw Error('Choose at least one page with readable text.');
    if(text.length>120000)throw Error('Choose fewer pages or paste up to 120,000 characters.');
    return text;
  }
  // Rebuild selectable text. Never use a screenshot or put new text on top
  // of old PDF content, which would leave stale statements in the text layer.
  async function build(text,lib){
    const {PDFDocument,StandardFonts,rgb}=lib;
    if(!text.trim()||text.length>120000)throw Error('Check the length of your CV before exporting.');
    const doc=await PDFDocument.create();
    const regular=await doc.embedFont(StandardFonts.Helvetica);
    const bold=await doc.embedFont(StandardFonts.HelveticaBold);
    doc.setCreator('Rolefit');doc.setTitle('CV');
    const w=595.28,h=841.89,margin=45,top=39,bottom=38,usable=h-top-bottom;
    const ink=rgb(.10,.15,.22),navy=rgb(.09,.25,.43),rule=rgb(.76,.82,.88);
    const cv=engine(),name=cv.identify('',text).name;
    const rows=text.trim().replace(/\r\n?/g,'\n').split('\n').map(s=>s.trim().replace(/\s+/g,' ').replace(/[\ufb00-\ufb06]/g,c=>c.normalize('NFKC')));
    const items=[];
    let gap=false,header=true;
    for(const line of rows){
      if(!line){gap=true;continue}
      const heading=!!cv.sectionName(line);
      const bullet=line.match(cv.bulletPattern);
      const title=!items.length&&name===line;
      if(heading||bullet||line.length>105)header=false;
      const job=!heading&&!title&&!bullet&&!contact.test(line)&&line.length<118&&/\b(?:19|20)\d{2}\b/.test(line)&&!/[.!?]$/.test(line);
      const body=bullet?bullet[2]:line;
      try{regular.encodeText(body)}catch{
        throw Error('This PDF font cannot display every character in your CV. Choose Word to keep the original text.');
      }
      items.push({heading,title,bullet:!!bullet,job,body,gap,header:header&&!title});
      gap=false;
    }
    function wrap(body,font,size,width){
      const rows=[];let row='',used=0;
      const space=font.widthOfTextAtSize(' ',size);
      for(const token of body.split(' ')){
        const length=font.widthOfTextAtSize(token,size);
        if(row&&used+space+length>width){rows.push(row);row='';used=0}
        if(length>width){
          for(const ch of token){
            const n=font.widthOfTextAtSize(ch,size);
            if(used+n>width){rows.push(row);row='';used=0}
            row+=ch;used+=n;
          }
        }else{
          if(row){row+=' ';used+=space}
          row+=token;used+=length;
        }
      }
      if(row)rows.push(row);
      return rows;
    }
    function design(base){
      return items.map(o=>{
        const {heading,title,bullet,job,header}=o;
        const font=heading||title||job?bold:regular;
        const size=title?base*1.87:heading?base*1.16:header?base*.95:base;
        const indent=bullet?13:0,leading=size*1.27;
        const wrapped=wrap(o.body,font,size,w-2*margin-indent-2);
        const before=heading?base*.75:o.gap?base*.33:0;
        const after=heading?base*.76:base*.42;
        return {...o,font,size,indent,leading,wrapped,before,after,height:before+after+wrapped.length*leading};
      });
    }
    const variants=[11.3,10.8,10.3,10];
    let blocks=design(variants[0]);
    const pages=b=>Math.ceil(b.reduce((sum,x)=>sum+x.height,0)/(usable-24));
    if(pages(blocks)>1&&items.length<155){
      for(const base of variants.slice(1)){
        const fit=design(base);
        if(pages(fit)<pages(blocks)){blocks=fit;break}
      }
    }
    let page,y;
    function start(){
      if(doc.getPageCount()>=50)throw Error('This CV needs more than 50 pages. Shorten it before exporting.');
      page=doc.addPage([w,h]);y=h-top;
    }
    start();
    for(let i=0;i<blocks.length;i++){
      const b=blocks[i],next=blocks[i+1];
      const trailingDate=next&&date.test(next.body)&&!b.job&&!b.bullet&&b.body.length<85&&(!blocks[i+2]||blocks[i+2].heading);
      const newSection=next&&next.heading;
      const keep=!newSection&&(b.heading||b.title||b.job||trailingDate);
      const follow=next&&keep?next.before+Math.min(next.wrapped.length,2)*next.leading:0;
      const need=b.height+follow;
      if(y<h-top&&y-bottom<Math.min(need,usable))start();
      if(y<h-top)y-=b.before;
      for(let j=0;j<b.wrapped.length;j++){
        if(y-bottom<b.leading)start();
        const t=b.wrapped[j],baseY=y-b.size;
        if(!j&&b.bullet)page.drawText('•',{x:margin+1,y:baseY,size:b.size,font:regular,color:navy});
        page.drawText(t,{x:margin+b.indent,y:baseY,font:b.font,size:b.size,color:b.heading||b.title?navy:ink});
        y-=b.leading;
      }
      if(b.heading)page.drawLine({start:{x:margin,y:y-1},end:{x:w-margin,y:y-1},thickness:.65,color:rule});
      y-=b.after;
    }
    return new Blob([await doc.save()],{type:'application/pdf'});
  }
  function equivalent(before,after){
    const simplify=s=>s.normalize('NFKC').replace(/^[ \t]*[•●▪‣◦►◆*–—-]\s+/gmu,'').replace(/\s+/gu,'');
    return simplify(before)===simplify(after);
  }
  return {readItems,isBundle,textFromPages,build,equivalent};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=PdfLayout;
