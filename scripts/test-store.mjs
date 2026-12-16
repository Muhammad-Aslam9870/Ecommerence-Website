import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync('src/app.js','utf8'),first=src.indexOf('let catalog=['),last=src.indexOf('\nlet categories=',first);
const products=runInNewContext(src.slice(first,last)+'\ncatalog').map(p=>({...p,sku:'NL-'+p.id,stock:10,active:true}));
const nodes=new Map(),handlers=new Map(),storage=new Map(),opened=[];
const node=s=>{if(!nodes.has(s)){const events={};nodes.set(s,{innerHTML:'',textContent:'',value:'',hidden:false,open:false,style:{},formValues:{},handlers:events,addEventListener(k,fn){events[k]=fn},classList:{toggle(){}},focus(){},scrollIntoView(){},setAttribute(){},showModal(){this.open=true},close(){this.open=false},select(){}})}return nodes.get(s)};
const document={body:{style:{}},querySelector:node,querySelectorAll:()=>[],addEventListener(k,fn){handlers.set(k,fn)}};
const window={location:{search:''},open(url,target,rel){opened.push({url,target,rel})}};
const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
class FormData{constructor(el){this.v=el.formValues}get(k){return this.v[k]??null}}
const order={id:'NL-TEST-REFERENCE',status:'pending_payment',payment_status:'awaiting_link',is_test:1,total:13741,subtotal:14990,shipping:250,discount:1499,items:[{product_id:1,name:'Studio Wireless Headphones',unit_price:14990,quantity:1}]};
let created=false,request;
const response=(v,status=200)=>({ok:status>=200&&status<300,async json(){return v}});
async function fetch(path,options={}){
 if(path==='/api/catalog')return response({products,initialized:true,live:false,promoEnabled:true,contact:{whatsapp:'923000000000'},signedIn:true,isAdmin:true});
 if(path==='/api/orders'&&options.method==='POST'){created=true;request=JSON.parse(options.body);return response({order},201)}
 if(path==='/api/orders')return response({orders:created?[order]:[]});
 if(path==='/api/orders/'+order.id)return response({order:{...order,payment_status:'awaiting_payment',payment_url:'https://sandbox.bankalfalah.com/sandbox-link/example'}});
 return response({error:'Order not found.'},404)
}
runInNewContext(src,{window,document,localStorage,FormData,fetch,URL,URLSearchParams,Date,crypto,console,setTimeout:()=>0,clearTimeout(){}});
const flush=()=>new Promise(resolve=>setImmediate(resolve));await flush();
const click=(d={},id='')=>handlers.get('click')({target:{closest:()=>({dataset:d,id})}});
const trigger=(s,k,v)=>{const e=node(s);if(v!==undefined)e.value=v;return e.handlers[k]({target:e,currentTarget:e,preventDefault(){}})};
const contains=(s,t)=>assert(node(s).innerHTML.includes(t),s+' does not contain '+t);
assert.equal(node('#results').textContent,'9 products');assert.equal(node('#admin-link').hidden,false);assert.equal(node('#store-mode').textContent,'Pakistan · Test mode');
click({category:'Fashion'});assert.equal(node('#results').textContent,'2 products');trigger('#search','input','speaker');assert.equal(node('#results').textContent,'1 product');
click({category:'All'});click({wish:'1'});trigger('#wishlist-button','click');contains('#drawer-content','Studio Wireless Headphones');trigger('#drawer-close','click');
click({compare:'1'});click({compare:'2'});trigger('#compare-button','click');contains('#modal-content','Core Stainless Smartwatch');trigger('#modal-close','click');
click({product:'6'});contains('#recent-grid','Transit Daypack');click({shareProduct:'6'});contains('#modal-content','?product=6');click({sharePlatform:'whatsapp',shareId:'6'});assert(opened.at(-1).url.startsWith('https://wa.me/?text='));trigger('#modal-close','click');
click({social:'whatsapp'});contains('#modal-content','Open WhatsApp chat');click({waChat:''});assert(opened.at(-1).url.startsWith('https://wa.me/923000000000?'));trigger('#modal-close','click');
click({add:'1'});trigger('#bag-button','click');contains('#drawer-footer','Rs. 15,240');node('#coupon').value='north10';trigger('#coupon-form','submit');contains('#drawer-footer','Rs. 13,741');
click({},'checkout-button');contains('#modal-content','Bank Alfalah');contains('#modal-content','Rs. 13,741');node('#checkout-form').formValues={name:'Sample Customer',phone:'0300 0000000',city:'Sample City',address:'Sample address',test_ack:'on'};
await trigger('#checkout-form','submit');await flush();assert(created);assert.equal(request.items[0].id,1);assert.equal(request.promo,'NORTH10');assert.equal(request.test_ack,true);assert.equal(node('#bag-count').textContent,0);contains('#modal-content','central database');
click({info:'Order history'});await flush();contains('#modal-content',order.id);click({trackId:order.id});await flush();contains('#track-result','Open Bank Alfalah sandbox');contains('#track-result','Rs. 13,741');
console.log('PASS storefront UI logic: server catalog, browse, compare, wishlist, WhatsApp, checkout, account history, payment link.');
