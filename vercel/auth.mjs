import { randomBytes,createHash,timingSafeEqual } from 'node:crypto';
const sessionName='__Host-northline_session', stateName='__Host-northline_oauth';
const ttl=7*24*60*60, stateTtl=600;
const random=()=>randomBytes(32).toString('base64url');
const hash=s=>createHash('sha256').update(s).digest('hex');
const equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const validToken=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v);
const cookie=(name,value,maxAge)=>name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+maxAge;
const values=req=>Object.fromEntries((req.headers.get('cookie')||'').split(';').map(v=>{const n=v.indexOf('=');return n<0?['','']:[v.slice(0,n).trim(),v.slice(n+1).trim()]}));
const back=v=>v==='/admin'||v==='/auth/account'?v:'/';
const noStore={'cache-control':'private, no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff'};
const page=(markup,status=200)=>new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NORTHLINE · Account</title><style>body{font:16px system-ui,sans-serif;background:#f4f5f7;color:#20252b;margin:0;display:grid;min-height:100vh;place-items:center}main{background:white;border:1px solid #e2e4e7;border-radius:18px;padding:34px;max-width:480px;margin:20px;box-shadow:0 20px 80px #10162012}a,button{color:#111820;font:inherit}button{padding:12px 20px;border:1px solid #d3d5d8;border-radius:8px;background:white;cursor:pointer}small{word-break:break-all}h1{font-size:27px}</style><main><strong>NORTHLINE</strong>'+markup+'</main></html>',{status,headers:{...noStore,'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"}});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function redirect(location,cookies=[],status=303){const headers=new Headers({...noStore,location});for(const v of cookies)headers.append('set-cookie',v);return new Response(null,{status,headers})}
const one=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const run=(db,sql,...args)=>db.prepare(sql).bind(...args).run();

export function createAuth({db,config,verifyGoogle,fetchImpl=fetch,now=()=>Math.floor(Date.now()/1000)}){
 const available=!!(config.googleClientId&&config.googleClientSecret&&config.origin);
 async function identity(req){
   if(!available)return null;const tok=values(req)[sessionName];if(!validToken(tok))return null;
   const row=await one(db,'SELECT subject,email FROM northline_sessions WHERE token_hash=? AND expires>?',hash(tok),now());
   return row?{id:'google:'+row.subject,subject:row.subject,email:row.email}:null;
 }
 async function login(req,url){
   if(!available)return page('<h1>Sign-in not configured</h1><p>The owner needs to connect Google sign-in.</p><p><a href="/">Return to store</a></p>',503);
   const state=random(),nonce=random(),verifier=random(),exp=now()+stateTtl,returnTo=back(url.searchParams.get('return_to'));
   await db.batch([
     db.prepare('DELETE FROM northline_oauth_states WHERE expires<=?').bind(now()),
     db.prepare('DELETE FROM northline_sessions WHERE expires<=?').bind(now()),
     db.prepare('INSERT INTO northline_oauth_states(state_hash,nonce,verifier,return_to,expires) VALUES(?,?,?,?,?)').bind(hash(state),nonce,verifier,returnTo,exp)
   ]);
   const auth=new URL('https://accounts.google.com/o/oauth2/v2/auth');
   for(const [k,v] of Object.entries({client_id:config.googleClientId,redirect_uri:config.origin+'/auth/callback',response_type:'code',scope:'openid email',state,nonce,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',prompt:'select_account'}))auth.searchParams.set(k,v);
   return redirect(auth.href,[cookie(stateName,state,stateTtl)],302);
 }
 async function callback(req,url){
   if(!available)return page('<h1>Sign-in not configured</h1>',503);
   const saved=values(req)[stateName],state=url.searchParams.get('state'),code=url.searchParams.get('code');
   if(!validToken(saved)||!validToken(state)||!equal(saved,state)||!code||code.length>2048||url.searchParams.has('error'))return page('<h1>Sign-in could not be completed</h1><p><a href="/auth/login">Try again</a></p>',400);
   // Consume OAuth state exactly once, before contacting Google.
   const pending=await one(db,'DELETE FROM northline_oauth_states WHERE state_hash=? AND expires>? RETURNING nonce,verifier,return_to',hash(state),now());
   if(!pending)return page('<h1>Sign-in expired</h1><p><a href="/auth/login">Try again</a></p>',400);
   try{
     const exchange=await fetchImpl('https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded','accept':'application/json'},body:new URLSearchParams({code,client_id:config.googleClientId,client_secret:config.googleClientSecret,redirect_uri:config.origin+'/auth/callback',grant_type:'authorization_code',code_verifier:pending.verifier}),redirect:'error',signal:AbortSignal.timeout(12000)});
     if(!exchange.ok)throw Error('Identity exchange failed');
     const result=await exchange.json();if(typeof result.id_token!=='string'||result.id_token.length>16000)throw Error('Missing identity token');
     const user=await verifyGoogle(result.id_token,config.googleClientId);
     // The SDK validates signature, issuer, expiry and audience. Bind it to this exact OAuth attempt.
     if(!user||!equal(user.nonce,pending.nonce)||user.email_verified!==true||typeof user.sub!=='string'||!/^[0-9]{1,128}$/.test(user.sub)||typeof user.email!=='string'||!user.email.includes('@')||user.email.length>320)throw Error('Identity validation failed');
     const tok=random(),old=values(req)[sessionName],steps=[];
     if(validToken(old))steps.push(db.prepare('DELETE FROM northline_sessions WHERE token_hash=?').bind(hash(old)));
     steps.push(db.prepare('INSERT INTO northline_sessions(token_hash,subject,email,expires) VALUES(?,?,?,?)').bind(hash(tok),user.sub,user.email.trim().toLowerCase(),now()+ttl));
     await db.batch(steps);
     return redirect(back(pending.return_to),[cookie(stateName,'',0),cookie(sessionName,tok,ttl)]);
   }catch{return page('<h1>Sign-in failed</h1><p>Please try signing in again.</p><p><a href="/auth/login">Sign in with Google</a></p>',401)}
 }
 async function handle(req){
   const url=new URL(req.url),p=url.pathname;
   if(p==='/auth/login'&&req.method==='GET')return login(req,url);
   if(p==='/auth/callback'&&req.method==='GET')return callback(req,url);
   if(p==='/auth/logout'&&req.method==='POST'){
     if(req.headers.get('origin')!==config.origin)return page('<h1>Invalid request origin</h1>',403);
     const tok=values(req)[sessionName];if(validToken(tok))await run(db,'DELETE FROM northline_sessions WHERE token_hash=?',hash(tok));
     return redirect('/',[cookie(sessionName,'',0)]);
   }
   if(p==='/auth/account'&&req.method==='GET'){
     const user=await identity(req);if(!user)return redirect('/auth/login?return_to=%2Fauth%2Faccount',[],302);
     return page('<h1>Your account</h1><p>'+esc(user.email)+'</p><p><small>Account ID: '+esc(user.subject)+'</small></p>'+(user.subject===config.adminSubject?'<p><a href="/admin">Administration</a></p>':'')+'<form method="post" action="/auth/logout"><button type="submit">Sign out</button></form><p><a href="/">Return to store</a></p>');
   }
   return page('<h1>Not found</h1><p><a href="/">Return to store</a></p>',404);
 }
 return {identity,handle};
}
