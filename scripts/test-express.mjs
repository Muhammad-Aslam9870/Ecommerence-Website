// Exercise the real Express transport without external services or credentials.
import assert from 'node:assert/strict';
import {once} from 'node:events';
delete process.env.STORE_ORIGIN;
delete process.env.TURSO_DATABASE_URL;
delete process.env.TURSO_AUTH_TOKEN;
const {default:app}=await import('../index.js');
const server=app.listen(0,'127.0.0.1');
try{
 await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 const home=await fetch(base+'/');assert.equal(home.status,200);assert.match(await home.text(),/Collections in motion/i);
 const motion=await fetch(base+'/motion/fashion.mp4',{headers:{range:'bytes=0-31'}});
 assert.equal(motion.status,206);assert.equal((await motion.arrayBuffer()).byteLength,32);
 const head=await fetch(base+'/motion/fashion.mp4',{method:'HEAD'});assert.equal(head.status,200);assert.equal((await head.arrayBuffer()).byteLength,0);
 const cat=await fetch(base+'/api/catalog');assert.equal(cat.status,503);
 assert.match((await cat.json()).error,/Checkout is disabled/);
 const admin=await fetch(base+'/admin',{headers:{'oai-authenticated-user-id':'spoof','oai-authenticated-user-email':'owner@example.test'}});assert.equal(admin.status,503);
 const denied=await fetch(base+'/api/admin/upload',{method:'POST',headers:{'content-type':'image/jpeg'},body:new Uint8Array(4000001)});assert.equal(denied.status,413);
 console.log('PASS actual Express transport: homepage, MP4 byte range and HEAD, missing service credentials fail closed, upload body limit.');
}finally{await new Promise(resolve=>server.close(resolve))}
