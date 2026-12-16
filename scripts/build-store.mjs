import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const read = p => readFileSync(p, 'utf8');
const htmlTemplate = read('src/index.template.html');
const style = read('src/style.css');
const script = read('src/app.js');
const nodes = new Map();
const node = selector => {
  if (!nodes.has(selector)) nodes.set(selector, {innerHTML:'',textContent:'',hidden:false,value:'',addEventListener(){},classList:{toggle(){}}});
  return nodes.get(selector);
};
const window = {};
const document={querySelector:node,querySelectorAll:()=>[],addEventListener(){}};
const localStorage={getItem:()=>null,setItem(){}};
runInNewContext(script,{window,document,localStorage,console,clearTimeout,setTimeout});
let html=htmlTemplate;
for (const [id, cls] of [['category-grid','category-grid'],['product-grid','product-grid'],['filters','filter-chips']]) {
  const empty=html.match(new RegExp('<div(?=[^>]*id="'+id+'")[^>]*></div>'))?.[0];
  if(!html.includes(empty)) throw new Error('Missing container '+id);
  html=html.replace(empty, '<div id="'+id+'" class="'+cls+'">'+node('#'+id).innerHTML+'</div>');
}
html=html.replace('<span class="result-count" id="results"></span>','<span class="result-count" id="results">'+node('#results').textContent+'</span>');
const assets=Object.fromEntries(readdirSync('src/assets').filter(f=>f.endsWith('.jpg')).map(f=>[f,'data:image/jpeg;base64,'+readFileSync('src/assets/'+f).toString('base64')]));
html=html.replace(/src="(?:\.\/|\/)?assets\/([^"]+\.jpg)"/g,(all,name)=>'src="'+assets[name]+'"');
html=html.replace('<!-- INLINE_STYLES -->',()=>'<style>'+style+'</style>');
html=html.replace('<!-- INLINE_SCRIPT -->',()=>'<script>'+script+'</script>');
export { html, style, script };
console.log(JSON.stringify({cards:(html.match(/<article class="product-card">/g)||[]).length,categories:(html.match(/<button class="category-card"/g)||[]).length,embeddedImages:(html.match(/src="data:image\/jpeg;base64,/g)||[]).length,bytes:Buffer.byteLength(html),header:html.includes('<header class="header">'),footer:html.includes('<footer class="store-footer">')}));
