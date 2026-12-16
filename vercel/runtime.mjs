import {createAuth} from './auth.mjs';
const json=(error,status)=>Response.json({error},{status,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff'}});
const unavailable=()=>json('Store services are not configured or temporarily unavailable. Checkout is disabled.',503);
const servicePath=p=>p.startsWith('/api/')||p==='/admin'||p==='/admin/'||p.startsWith('/auth/')||p.startsWith('/media/');
const writeMethod=m=>m!=='GET'&&m!=='HEAD';
export function readConfig(env){
  let origin='';
  if(env.STORE_ORIGIN){const u=new URL(env.STORE_ORIGIN);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('STORE_ORIGIN must be a canonical HTTPS origin');origin=u.origin;}
  return {origin,dbUrl:env.TURSO_DATABASE_URL||'',dbToken:env.TURSO_AUTH_TOKEN||'',blobToken:env.BLOB_READ_WRITE_TOKEN||'',googleClientId:env.GOOGLE_CLIENT_ID||'',googleClientSecret:env.GOOGLE_CLIENT_SECRET||'',adminSubject:env.ADMIN_GOOGLE_SUB||'',allowLive:env.ENABLE_LIVE_ORDERS==='true'};
}
export function createHandler({worker,config,getServices,verifyGoogle,fetchImpl,now}){
 return async req=>{
   const url=new URL(req.url),p=url.pathname;
   if(!servicePath(p))return worker.fetch(req,{}); // HTML, catalog posters, motion clips work without credentials.
   if(!config.origin||!config.dbUrl||!config.dbToken)return unavailable();
   if(url.origin!==config.origin)return json('Open the configured store domain.',421);
   if(writeMethod(req.method)&&req.headers.get('origin')!==config.origin)return json('Request must originate from the store.',403);
   try{
     const {DB,PRODUCT_IMAGES}=await getServices();
     const auth=createAuth({db:DB,config,verifyGoogle,fetchImpl,now});
     if(p.startsWith('/auth/'))return auth.handle(req);
     // Ignore every externally supplied identity header. Only a server-validated opaque session can supply identity.
     const verified=await auth.identity(req);
     const isAdmin=!!verified&&verified.subject===config.adminSubject;
     const env={DB,PRODUCT_IMAGES,ADMIN_EMAIL:isAdmin?verified.email:undefined,getIdentity:()=>verified,
       UPLOAD_MAX:4000000,ALLOW_LIVE:config.allowLive};
     return await worker.fetch(req,env);
   }catch(e){console.error('Northline service request failed:',p,e?.name||'Error');return unavailable();}
 };
}
