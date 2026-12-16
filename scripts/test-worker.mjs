import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from '../dist/server/index.js';
const sql=new DatabaseSync(':memory:');
sql.exec('PRAGMA foreign_keys=ON;');sql.exec(readFileSync('drizzle/0000_commerce.sql','utf8'));
class Statement{
 constructor(query,params=[]){this.query=query;this.params=params}
 bind(...params){return new Statement(this.query,params)}
 async first(){return sql.prepare(this.query).get(...this.params)||null}
 async all(){return {results:sql.prepare(this.query).all(...this.params)}}
 async run(){const r=sql.prepare(this.query).run(...this.params);return {meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}}}
}
const DB={prepare:q=>new Statement(q),async batch(stmts){sql.exec('BEGIN IMMEDIATE');try{const out=[];for(const s of stmts)out.push(await s.run());sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
const images=new Map();
const PRODUCT_IMAGES={async head(k){return images.has(k)?{}:null},async put(k,b,opt){images.set(k,{body:b,httpMetadata:opt.httpMetadata})},async get(k){return images.get(k)||null}};
const env={DB,PRODUCT_IMAGES,ADMIN_EMAIL:'owner@example.test'};
const base='https://store.example.test';
const actors={admin:{id:'owner',email:'owner@example.test'},buyer:{id:'buyer',email:'buyer@example.test'},other:{id:'other',email:'other@example.test'}};
async function call(path,{method='GET',data,actor='admin',origin=base,raw,contentType}={}){
 const h=new Headers();if(actor&&actors[actor]){h.set('oai-authenticated-user-id',actors[actor].id);h.set('oai-authenticated-user-email',actors[actor].email)}
 if(method!=='GET')h.set('origin',origin);
 if(data!==undefined){h.set('content-type','application/json');raw=JSON.stringify(data)}
 if(contentType)h.set('content-type',contentType);
 const res=await worker.fetch(new Request(base+path,{method,headers:h,body:raw}),env);
 return {status:res.status,data:res.headers.get('content-type')?.includes('json')?await res.json():null,response:res};
}
const ok=(r,s=200)=>{assert.equal(r.status,s,JSON.stringify(r.data));return r.data};
let cat=ok(await call('/api/catalog',{actor:null}));assert.equal(cat.initialized,false);
assert.equal((await call('/admin',{actor:'buyer'})).status,403);
assert.equal((await call('/api/admin/data',{actor:'buyer'})).status,403);
assert.equal((await call('/api/admin/data',{actor:null})).status,401);
assert.equal((await call('/api/admin/seed',{method:'POST',actor:'admin',origin:'https://evil.example',data:{}})).status,403);
ok(await call('/api/admin/seed',{method:'POST',data:{}}),201);
assert.equal((await call('/api/admin/seed',{method:'POST',data:{}})).status,409);
cat=ok(await call('/api/catalog',{actor:'buyer'}));assert.equal(cat.products.length,9);assert.equal(cat.products[0].stock,10);assert.equal(cat.isAdmin,false);
const dashboard=ok(await call('/api/admin/data'));assert.equal(dashboard.products.length,9);assert.equal(dashboard.metrics.orders,0);
console.log('PASS private authorization, origin guard, schema, seeding and catalog');
const patch=(id,data)=>call('/api/admin/orders/'+id,{method:'PATCH',data});
const create=(key,qty=2,ack=true)=>call('/api/orders',{method:'POST',actor:'buyer',data:{checkout_key:key,items:[{id:1,qty}],name:'Sample Customer',phone:'0300 0000000',city:'Sample City',address:'Sample delivery address',test_ack:ack,promo:'NORTH10'}});
assert.equal((await create('test-key-123456',2,false)).status,400);
let o=ok(await create('test-key-123456'),201).order;
assert.equal(o.is_test,1);assert.equal(o.subtotal,29980);assert.equal(o.total,29980);assert.equal(o.payment_status,'awaiting_link');
assert.equal((await call('/api/orders/'+o.id,{actor:'other'})).status,404);
assert(!('user_id' in o));assert(!('customer_email' in o));
assert.equal(ok(await create('test-key-123456')).order.id,o.id);
assert.equal(ok(await call('/api/catalog')).products[0].stock,8);
assert.equal((await create('oversell-123456',99)).status,409);
assert.equal((await patch(o.id,{action:'attach_link',url:'https://example.com/fraud'})).status,400);
assert.equal((await patch(o.id,{action:'attach_link',url:'https://payments.bankalfalah.com/checkout/id'})).status,400);
ok(await patch(o.id,{action:'attach_link',url:'https://sandbox.bankalfalah.com/demo-payment/reference'}));
assert.equal(ok(await call('/api/orders/'+o.id,{actor:'buyer'})).order.payment_status,'awaiting_payment');
assert.equal((await patch(o.id,{action:'mark_paid',transaction_ref:'TESTREF01',verified:false})).status,400);
ok(await patch(o.id,{action:'mark_paid',transaction_ref:'TESTREF01',verified:true}));
assert.equal((await patch(o.id,{action:'status',status:'shipped',carrier:'Example',tracking:'TEST'})).status,409);
ok(await patch(o.id,{action:'status',status:'processing'}));
assert.equal((await patch(o.id,{action:'status',status:'shipped'})).status,400);
ok(await patch(o.id,{action:'status',status:'shipped',carrier:'Sample courier',tracking:'TRACK-TEST'}));
ok(await patch(o.id,{action:'status',status:'delivered'}));
assert.equal(ok(await call('/api/orders/'+o.id,{actor:'buyer'})).order.status,'delivered');
let cancel=ok(await create('cancel-key-123456',1),201).order;
assert.equal(ok(await call('/api/catalog')).products[0].stock,7);
ok(await patch(cancel.id,{action:'status',status:'cancelled'}));
assert.equal(ok(await call('/api/catalog')).products[0].stock,8);
assert.equal((await patch(cancel.id,{action:'status',status:'cancelled'})).status,409);
assert.equal(ok(await call('/api/catalog')).products[0].stock,8);
console.log('PASS idempotency, customer ownership, totals, stock reservation, payment link restrictions, manual reconciliation, status transitions and stock release');
let p=ok(await call('/api/admin/products',{method:'POST',data:{sku:'NL-CUSTOM',name:'Sample custom product',category:'Fashion',type:'Accessory',desc:'Test',detail:'Sample',price:6000,old:7000,stock:4,active:true,new:true,img:'handbag'}}),201).product;
assert.equal(p.stock,4);
assert.equal((await call('/api/admin/products/'+p.id,{method:'PUT',data:{...p,stock:2,original_stock:99}})).status,409);
p=ok(await call('/api/admin/products/'+p.id,{method:'PUT',data:{...p,stock:7,original_stock:4}})).product;
assert.equal(p.stock,7);
assert.equal((await call('/api/admin/products',{method:'POST',data:{...p,price:1,stock:1}})).status,409);
let upload=ok(await call('/api/admin/upload',{method:'POST',raw:readFileSync('src/assets/watch.jpg'),contentType:'image/jpeg'}),201);
assert(upload.key.startsWith('upload/'));assert.equal((await call(upload.url,{actor:null})).status,200);
assert.equal((await call('/api/admin/upload',{method:'POST',actor:'buyer',raw:readFileSync('src/assets/watch.jpg'),contentType:'image/jpeg'})).status,403);
p=ok(await call('/api/admin/products/'+p.id,{method:'PUT',data:{...p,stock:7,original_stock:7,img:upload.key,active:false}})).product;assert.equal(p.active,false);
assert(!ok(await call('/api/catalog')).products.some(x=>x.id===p.id));
assert.equal((await call('/api/admin/settings',{method:'PUT',data:{live:true,confirm_live:false}})).status,400);
ok(await call('/api/admin/settings',{method:'PUT',data:{live:false,promo:true,whatsapp:'+92 300 0000000',facebook:'https://www.facebook.com/example-page'}}));
cat=ok(await call('/api/catalog'));assert(cat.promoEnabled);assert.equal(cat.contact.whatsapp,'923000000000');
const discounted=ok(await create('promo-order-123456',1),201).order;assert.equal(discounted.discount,1499);assert.equal(discounted.total,13741);
const d=ok(await call('/api/admin/data'));assert.equal(d.customers.length,1);assert.equal(d.metrics.revenue,0);assert(d.inventory.some(i=>i.reason==='cancellation'));assert(d.inventory.some(i=>i.reason==='manual adjustment'));
console.log('PASS product CRUD, optimistic stock edit, upload, archiving, central contact settings, promo, reporting');
const page=await call('/',{actor:'buyer'});assert.equal(page.status,200);const html=await page.response.text();assert(html.includes('<header class="header">')&&html.includes('<footer class="store-footer">'));assert((html.match(/src="data:image\/jpeg;base64,/g)||[]).length===17);
const adminPage=await call('/admin');assert.equal(adminPage.status,200);assert((await adminPage.response.text()).includes('Commerce Admin'));
assert.equal((await call('/assets/hero.jpg')).status,200);
console.log('PASS storefront, embedded hero/catalog photos, admin route and static assets');

for(const name of ['hero','technology','fashion']){
  const expected=readFileSync('src/motion/'+name+'.mp4');
  const full=await worker.fetch(new Request(base+'/motion/'+name+'.mp4'),env);
  assert.equal(full.status,200);assert.equal(full.headers.get('content-type'),'video/mp4');assert.equal(full.headers.get('accept-ranges'),'bytes');assert.equal(Number(full.headers.get('content-length')),expected.length);
  assert.deepEqual(Buffer.from(await full.arrayBuffer()),expected);
  const head=await worker.fetch(new Request(base+'/motion/'+name+'.mp4',{method:'HEAD'}),env);assert.equal(Number(head.headers.get('content-length')),expected.length);assert.equal((await head.arrayBuffer()).byteLength,0);
  const range=await worker.fetch(new Request(base+'/motion/'+name+'.mp4',{headers:{range:'bytes=12-99'}}),env);
  assert.equal(range.status,206);assert.equal(range.headers.get('content-range'),'bytes 12-99/'+expected.length);assert.deepEqual(Buffer.from(await range.arrayBuffer()),expected.subarray(12,100));
  const suffix=await worker.fetch(new Request(base+'/motion/'+name+'.mp4',{headers:{range:'bytes=-40'}}),env);assert.equal(suffix.status,206);assert.deepEqual(Buffer.from(await suffix.arrayBuffer()),expected.subarray(-40));
  const invalid=await worker.fetch(new Request(base+'/motion/'+name+'.mp4',{headers:{range:'bytes=9999999-'}}),env);assert.equal(invalid.status,416);
}
assert.equal((await worker.fetch(new Request(base+'/motion/unknown.mp4'),env)).status,404);
console.log('PASS three MP4 routes, byte-range video seeking, HEAD and invalid-range handling');
