import express from 'express';
import {Readable} from 'node:stream';
import {createClient} from '@libsql/client/web';
import * as blob from '@vercel/blob';
import {OAuth2Client} from 'google-auth-library';
import worker from './dist/server/vercel.js';
import schema from './dist/server/commerce-schema.mjs';
import {readConfig,createHandler} from './vercel/runtime.mjs';
import {createDatabase,createImageStore,migrate} from './vercel/storage.mjs';

const config=readConfig(process.env),google=new OAuth2Client();
let services;
async function getServices(){
  if(!services)services=(async()=>{
    // Use HTTP transport for Vercel serverless. Never use a local file/database in production.
    const url=config.dbUrl.replace(/^libsql:\/\//,'https://');
    const parsed=new URL(url);if(parsed.protocol!=='https:'||parsed.username||parsed.password)throw Error('Turso HTTPS URL required');
    const client=createClient({url,authToken:config.dbToken});
    try{await migrate(client,schema);}catch(e){client.close();throw e;}
    const DB=createDatabase(client);
    const PRODUCT_IMAGES=config.blobToken?createImageStore(blob,config.blobToken):{
      async head(){return null},async get(){return null},async put(){throw Object.assign(new Error('Image storage is not configured.'),{status:503})}
    };
    return {DB,PRODUCT_IMAGES};
  })().catch(e=>{services=undefined;throw e});
  return services;
}
async function verifyGoogle(token,audience){
  const ticket=await google.verifyIdToken({idToken:token,audience});return ticket.getPayload();
}
const handle=createHandler({worker,config,getServices,verifyGoogle});
const app=express();
app.disable('x-powered-by');
app.use(express.raw({type:()=>true,limit:4000000}));
app.use(async(req,res,next)=>{
  try{
    // Do not build redirects from forwarded headers. Sensitive paths enforce the configured canonical origin.
    const host=req.get('host'),original=req.originalUrl;
    if(!host||!/^[a-zA-Z0-9.-]+(?::[0-9]{1,5})?$/.test(host)||!original.startsWith('/')||original.startsWith('//'))return res.sendStatus(400);
    const origin='https://'+host,headers=new Headers();
    for(const [key,value] of Object.entries(req.headers)){
      if(value==null||key.startsWith('oai-authenticated-')||key==='content-length'||key==='transfer-encoding')continue;
      for(const v of Array.isArray(value)?value:[value])headers.append(key,v);
    }
    const method=req.method,body=method==='GET'||method==='HEAD'?undefined:Buffer.isBuffer(req.body)?req.body:undefined;
    if(body!==undefined)headers.set('content-length',String(body.byteLength));
    const url=new URL(original,origin);if(url.origin!==new URL(origin).origin)return res.sendStatus(400);
    const request=new Request(url,{method,headers,body});
    const response=await handle(request);
    res.status(response.status);
    response.headers.forEach((value,key)=>{if(key!=='set-cookie')res.setHeader(key,value)});
    const cookies=response.headers.getSetCookie();if(cookies.length)res.setHeader('set-cookie',cookies);
    if(method==='HEAD'||!response.body)return res.end();
    const stream=Readable.fromWeb(response.body);stream.on('error',next);res.on('close',()=>stream.destroy());stream.pipe(res);
  }catch(e){next(e)}
});
app.use((error,req,res,next)=>{
  if(res.headersSent)return next(error);
  const status=error.type==='entity.too.large'?413:500;
  res.status(status).set('cache-control','no-store').json({error:status===413?'Image or request exceeds 4 MB.':'Service unavailable. Please retry.'});
});
export default app;
