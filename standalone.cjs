'use strict';
const fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'dist');
function data(file,encoding='utf8'){return fs.readFileSync(path.join(root,file),encoding)}
// file:// and sandboxed HTML viewers can block imports from blob: URLs.
// Wrap our three pinned, self-contained modules at build time. The browser
// runs an ordinary local script on first use, with no runtime code generator.
function embeddedModule(file) {
  const names=[];
  const source=data('lib/'+file)
    .replace(/\bimport\.meta\.url/g,'document.baseURI')
    .replace(/\bexport\s*\{([^}]+)\};/g,(_,list)=>{
      for(const item of list.split(',')){
        const match=/^([\w$]+)(?: as ([\w$]+))?$/.exec(item.trim());
        if(!match)throw Error('Unexpected export in '+file);
        names.push((match[2]||match[1])+':'+match[1]);
      }
      return '';
    })
    .replace(/<(?=!--|\/?script\b)/ig,'\\x3c');
  if(!names.length||/^\s*(?:export|import)\s+/m.test(source))throw Error('Unsupported module format in '+file);
  const script='OFFLINE_LIBS['+JSON.stringify(file)+']=function(){\n"use strict";\n'+source+'\nreturn {'+names.join(',')+'};\n};';
  new (require('node:vm').Script)(script,{filename:file});
  return '<script>\n'+script+'\n</script>';
}
const lib=['docx.mjs','pdf.min.mjs','pdf.worker.min.mjs','pdfwrite.mjs'].map(embeddedModule).join('\n');
const licence=['lucide','pdfjs-dist','docx','jszip','sax','pdfwrite'].map(f=>f+'\n'+data('lib/'+f+'-LICENSE.txt')).join('\n\n');
let doc=data('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+data('style.css')+'\n</style>');
doc=doc.replace(/"(document|rolefit)\.svg"/g,(_,f)=>'"data:image/svg+xml;base64,'+data(f+'.svg','base64')+'"');
doc=doc.replace('<script src="icons.js"></script>',()=>'<script type="text/plain" id="third-party-notices">\n'+licence+'\n</script>\n  <script>const OFFLINE_LIBS=Object.create(null);</script>\n'+lib+'\n  <script src="icons.js"></script>');
doc=doc.replace(/<script src="([a-z]+\.js)"><\/script>/g,(_,file)=>'<script>\n'+data(file).replace(/<\/script/gi,'<\\/script')+'\n</script>');
const markup=doc.replace(/<script(?: [^>]*)?>[\s\S]*?<\/script>/gi,'');
if(/(?:href|src)="(?!data:)[^"]+"/.test(markup))throw Error('Some assets are missing');
if(require.main===module){
  const dest=path.resolve(process.argv[2]||'Rolefit.html');
  fs.writeFileSync(dest,doc);
  console.log('Built '+path.basename(dest)+' ('+fs.statSync(dest).size+' bytes)');
}
module.exports=doc;
