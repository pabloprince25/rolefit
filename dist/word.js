'use strict';
/* Change the visible text of an existing DOCX. SAX positions let us keep unrelated
   Word XML, drawing data, style definitions and package relationships intact. */
const WordLayout=(()=>{
  const bullet=/^[•●▪‣◦►◆*–—-]\s+/u;
  const tidy=s=>s.replace(/[\x00-\x08\x0b-\x1f]/g,'').replace(/[ \t]+/g,' ').trim();
  const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const fail=()=>{throw Error('This edit could not be matched to the original Word layout.')};
  const mime='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  function readPart(part,sax){
    if(/<!DOCTYPE|<!ENTITY/i.test(part.xml))fail();
    const parser=sax.parser(true,{position:true,strictEntities:true});
    const stack=[],paragraphs=[],parents=[];
    let p=null,atom=null,skip=0;
    parser.onopentag=tag=>{
      const tagName=tag.name;
      const entry={tagName,start:parser.startTagPosition-1};
      stack.push(entry);
      if(skip||['w:del','w:moveFrom','mc:Fallback'].includes(tagName)){
        skip++;
        return;
      }
      if(tagName==='w:p'){
        if(p)p.complex=true;
        parents.push(p);
        p={part,start:entry.start,parent:stack.at(-2)?.start??0,rows:[],slices:[[]],num:false,complex:false};
        paragraphs.push(p);
      }
      if(!p)return;
      if(/^w:(?:drawing|pict|fldSimple|fldChar|sectPr|object|footnoteReference|bookmarkStart|bookmarkEnd|hyperlink|commentRangeStart|ins|txbxContent)$/.test(tagName))p.complex=true;
      if(tagName==='w:numPr'||(tagName==='w:pStyle'&&/^ListBullet/i.test(tag.attributes['w:val']||'')))p.num=true;
      if(tagName==='w:numId'&&tag.attributes['w:val']==='0')p.num=false;
      if(tagName==='w:t'&&!tag.isSelfClosing){
        atom={start:entry.start,openEnd:parser.position,value:''};
        p.slices.at(-1).push(atom);
      }
      if(tagName==='w:tab'&&stack.at(-2)?.tagName==='w:r'){
        p.slices.at(-1).push({start:entry.start,end:parser.position,value:' ',tab:true});
      }
      if(tagName==='w:br'||tagName==='w:cr')p.slices.push([]);
    };
    parser.ontext=t=>{if(!skip&&atom)atom.value+=t};
    parser.oncdata=parser.ontext;
    parser.onclosetag=name=>{
      const tag=stack.pop();
      if(skip){skip--;return}
      if(!p)return;
      if(name==='w:t'&&atom){atom.end=parser.position;atom=null}
      if(name==='w:pPr'||name==='w:rPr'){
        const key=name==='w:pPr'?'props':'font';
        if(!p[key])p[key]=part.xml.slice(tag.start,parser.position);
      }
      if(name!=='w:p')return;
      p.end=parser.position;
      for(const atoms of p.slices){
        const raw=atoms.map(a=>a.value).join('');
        const clean=tidy(raw);
        if(!clean)continue;
        const list=p.num&&!p.rows.length&&!bullet.test(clean);
        const text=(list?'• ':'')+clean;
        p.rows.push({p,atoms,raw,text,list});
      }
      p=parents.pop();
    };
    parser.onerror=fail;
    parser.write(part.xml).close();
    return paragraphs.flatMap(p=>p.rows);
  }
  function parse(parts,sax){
    const rows=parts.flatMap(part=>readPart(part,sax));
    const lines=[];
    for(let i=0;i<rows.length;i++){
      const prev=rows[i-1]?.p,here=rows[i].p;
      if(prev&&(prev.part!==here.part||prev.parent!==here.parent))lines.push('');
      lines.push(rows[i].text);
    }
    return {rows,text:lines.join('\n')};
  }

  // Find unchanged anchors without diffing the entire document character by character.
  function anchors(a,b,limit){
    let left=0,right=0;
    const keep=[];
    while(left<a.length&&left<b.length&&a[left]===b[left]){keep.push([left,left]);left++}
    while(a.length-right>left&&b.length-right>left&&a[a.length-right-1]===b[b.length-right-1])right++;
    const n=a.length-left-right,m=b.length-left-right;
    if(n&&m&&(n+1)*(m+1)<=limit){
      const w=m+1,dp=new Uint16Array((n+1)*w);
      for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--){
        const k=i*w+j;
        dp[k]=a[left+i]===b[left+j]?1+dp[k+w+1]:Math.max(dp[k+1],dp[k+w]);
      }
      let i=0,j=0;
      while(i<n&&j<m){
        if(a[left+i]===b[left+j]){keep.push([left+i++,left+j++]);continue}
        if(dp[(i+1)*w+j]>dp[i*w+j+1])i++;else j++;
      }
    }else if(n&&m&&n!==m&&limit>1000000)fail();
    for(let i=right;i>0;i--)keep.push([a.length-i,b.length-i]);
    keep.push([a.length,b.length]);
    return keep;
  }
  function align(rows,lines){
    const old=rows.map(r=>r.text);
    const mapped=Array(old.length).fill(null),additions=[];
    if(old.length===lines.length)return {mapped:lines.slice(),additions};
    let i=0,j=0;
    for(const [x,y] of anchors(old,lines,2500000)){
      while(i<x&&j<y)mapped[i++]=lines[j++];
      if(j<y)additions.push({at:x,lines:lines.slice(j,y)});
      if(x<old.length)mapped[x]=lines[y];
      i=x+1;j=y+1;
    }
    return {mapped,additions};
  }

  // Preserve styling of unchanged runs on either side of an edit, including hyperlinks.
  function patchRow(row,line,put){
    if(line===row.text)return;
    const {p,atoms,raw,list}=row;
    if(list&&line&&!bullet.test(line))fail();
    const wanted=list&&line?line.replace(bullet,''):line||'';
    const desired=wanted?raw.match(/^\s*/)[0]+wanted+raw.match(/\s*$/)[0]:'';
    const old=[],owners=[],pieces=atoms.map(()=>'');
    atoms.forEach((a,k)=>{for(const c of a.value){old.push(c);owners.push(k)}});
    const next=Array.from(desired);
    let i=0,j=0;
    for(const [x,y] of anchors(old,next,600000)){
      if(j<y){
        let slot=owners[i]??owners.at(-1);
        if(i===x&&i>0&&(!/\s/.test(old[i-1])||atoms[slot].tab))slot=owners[i-1];
        if(atoms[slot].tab)slot=owners[x]??owners[i-1]??slot;
        pieces[slot]+=next.slice(j,y).join('');
      }
      if(x<old.length)pieces[owners[x]]+=next[y];
      i=x+1;j=y+1;
    }
    atoms.forEach((a,k)=>{
      if(a.value===pieces[k])return;
      let opening=a.tab?'<w:t>':p.part.xml.slice(a.start,a.openEnd);
      if(/^\s|\s$/.test(pieces[k])&&!opening.includes('xml:space'))opening=opening.slice(0,-1)+' xml:space="preserve">';
      put(p.part,a.start,a.end,opening+escape(pieces[k])+'</w:t>');
    });
  }

  // Add new lines by borrowing nearby paragraph and font properties, never copying
  // drawings, field codes, bookmarks, section breaks or other unique identifiers.
  function addition(lines,at,rows,heading){
    const after=rows[at],before=rows[at-1];
    if(!after&&!before)fail();
    if(before&&after&&before.p===after.p)fail();
    const usePrevious=before&&(!after||after.p.part!==before.p.part||
      (before.p.parent!==after.p.parent&&bullet.test(lines[0])&&bullet.test(before.text)));
    const p=usePrevious?before.p:after.p;
    if(p.part.name!=='word/document.xml'&&before?.p.part.name==='word/document.xml')fail();
    const within=rows.filter(r=>r.p.part===p.part&&r.p.parent===p.parent);
    const candidates=within.length?within:rows;
    let result='';
    for(const line of lines){
      const isTitle=!!heading(line),isBullet=bullet.test(line);
      const eligible=r=>!r.p.complex&&!!heading(r.text)===isTitle&&bullet.test(r.text)===isBullet
        &&!/@/.test(r.text)&&!(r.p.props||'').match(/w:(sectPr|pageBreakBefore|framePr)/);
      let style=candidates.filter(eligible).sort((a,b)=>Math.abs(a.p.start-p.start)-Math.abs(b.p.start-p.start))[0];
      if(!isTitle&&!isBullet&&style===rows[0])style=candidates.find(r=>r!==rows[0]&&eligible(r));
      const props=style?.p.props||'';
      const font=style?.p.font||(isTitle?'<w:rPr><w:b/></w:rPr>':'');
      const text=style?.list&&isBullet?line.replace(bullet,''):line;
      result+='<w:p>'+props+'<w:r>'+font+'<w:t xml:space="preserve">'+escape(text)+'</w:t></w:r></w:p>';
    }
    return {part:p.part,where:usePrevious?p.end:p.start,xml:result};
  }
  function patch(parts,nextText,sax,heading){
    const {rows}=parse(parts,sax);
    const lines=nextText.replace(/\r\n?/g,'\n').split('\n').map(tidy).filter(Boolean);
    if(!lines.length||!rows.length||lines.length>6000||rows.length>6000)fail();
    const {mapped,additions}=align(rows,lines);
    const changes=new Map();
    function put(part,start,end,xml){
      if(!changes.has(part))changes.set(part,[]);
      changes.get(part).push({start,end,xml});
    }
    // Where existing bullets are re-ordered, move the complete paragraphs so their
    // emphasis and list properties travel with their content.
    const done=new Set();
    for(let i=0;i<rows.length;){
      const first=rows[i].p;
      let end=i;
      while(end<rows.length){
        const {p,text}=rows[end];
        if(p.complex||p.rows.length!==1||p.part!==first.part||p.parent!==first.parent||!bullet.test(text)||!mapped[end])break;
        end++;
      }
      if(end>i+1){
        const lookup=new Map(rows.slice(i,end).map(r=>[r.text,r.p]));
        const dest=mapped.slice(i,end);
        const unique=new Set(dest);
        const unmatched=dest.filter(t=>!lookup.has(t));
        // A manual correction often follows reordering. When exactly one item
        // changed, the unpaired source paragraph still identifies its formatting.
        if(lookup.size===dest.length&&unique.size===dest.length&&unmatched.length<=1&&dest.every(t=>bullet.test(t))){
          const left=rows.slice(i,end).find(r=>!unique.has(r.text));
          for(let k=i;k<end;k++){
            const from=lookup.get(mapped[k])||left.p,to=rows[k].p;
            if(from===to&&mapped[k]!==rows[k].text)continue;
            if(from!==to){
              let xml=from.part.xml.slice(from.start,from.end);
              if(!lookup.has(mapped[k])){
                const edits=[];
                patchRow(left,mapped[k],(part,a,b,value)=>edits.push({a:a-from.start,b:b-from.start,value}));
                for(const {a,b,value} of edits.reverse())xml=xml.slice(0,a)+value+xml.slice(b);
              }
              put(to.part,to.start,to.end,xml);
            }
            done.add(k);
          }
        }
      }
      i=Math.max(i+1,end);
    }
    for(let i=0;i<rows.length;i++){
      if(done.has(i))continue;
      const row=rows[i],p=row.p;
      if(mapped[i]===null&&p.rows.length===1&&!p.complex){
        const xml=p.part.xml.slice(p.start,p.end);
        if(!/<w:(?:fldSimple|fldChar|drawing|sectPr|comment|customXml|bookmark|object|pict|sdt|br |lastRenderedPageBreak|permStart|del|ins|hyperlink)/.test(xml)){
          put(p.part,p.start,p.end,'<w:p/>');
          continue;
        }
      }
      patchRow(row,mapped[i],put);
    }
    for(const more of additions){
      const a=addition(more.lines,more.at,rows,heading);
      put(a.part,a.where,a.where,a.xml);
    }
    const touched=[];
    for(const [part,updates] of changes){
      updates.sort((a,b)=>a.start-b.start||a.end-b.end);
      let cursor=0,xml='';
      for(const op of updates){
        if(op.start<cursor)fail();
        xml+=part.xml.slice(cursor,op.start)+op.xml;cursor=op.end;
      }
      part.xml=xml+part.xml.slice(cursor);
      touched.push(part);
    }
    const check=parse(parts,sax).rows.map(r=>r.text);
    if(check.length!==lines.length||check.some((v,i)=>v!==lines[i]))fail();
    return touched;
  }
  async function build(bytes,parts,text,lib,heading){
    const changes=patch(parts,text,lib.wordSax(),heading);
    if(!changes.length)return new Blob([bytes],{type:mime});
    const zip=await lib.WordZip.loadAsync(bytes,{createFolders:false});
    if(Object.keys(zip.files).some(n=>/(?:^|\/)(?:vbaProject\.bin|_xmlsignatures\/)/i.test(n)))fail();
    // JSZip writes strings as UTF-8, including edits to UTF-16 XML parts.
    for(const part of changes){
      const xml=part.xml.replace(/^(<\?xml\b[^?>]*?\bencoding\s*=\s*["'])utf-16(?:le|be)?(["'])/i,'$1UTF-8$2');
      zip.file(part.name,xml,{createFolders:false,compression:'DEFLATE'});
    }
    return zip.generateAsync({type:'blob',mimeType:mime,compression:'DEFLATE',compressionOptions:{level:6}});
  }
  return {parse,build};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=WordLayout;
