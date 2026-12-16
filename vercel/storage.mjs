// D1-compatible adapter over a durable libSQL database. No serverless disk writes.
export function createDatabase(client) {
  function convert(r) {
    const id = r.lastInsertRowid == null ? undefined : Number(r.lastInsertRowid);
    return {results:Array.from(r.rows || [], row=>({...row})),meta:{changes:r.rowsAffected || 0,last_row_id:id}};
  }
  class Statement {
    constructor(sql,args=[]){this.sql=sql;this.args=args}
    bind(...args){return new Statement(this.sql,args)}
    async all(){return convert(await client.execute({sql:this.sql,args:this.args}))}
    async first(){return (await this.all()).results[0] || null}
    async run(){return this.all()}
  }
  return {
    prepare:sql=>new Statement(sql),
    // libSQL write batches are transactional. Preserve the order and same-connection changes().
    async batch(stmts){return (await client.batch(stmts.map(s=>({sql:s.sql,args:s.args})), 'write')).map(convert)}
  };
}
const authSchema = [
  'CREATE TABLE IF NOT EXISTS northline_sessions (token_hash TEXT PRIMARY KEY, subject TEXT NOT NULL, email TEXT NOT NULL, expires INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS northline_sessions_expiry ON northline_sessions(expires)',
  'CREATE TABLE IF NOT EXISTS northline_oauth_states (state_hash TEXT PRIMARY KEY, nonce TEXT NOT NULL, verifier TEXT NOT NULL, return_to TEXT NOT NULL, expires INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS northline_oauth_expiry ON northline_oauth_states(expires)'
];
export async function migrate(client, statements){
  // Fresh deployment initialization is safe on retries and concurrent instances.
  const idempotent = statements.map(s=>s.replace(/^CREATE (TABLE|INDEX|TRIGGER)\s+/i,'CREATE $1 IF NOT EXISTS '));
  await client.batch([...idempotent,...authSchema].map(sql=>({sql,args:[]})), 'write');
}
export function createImageStore(blob, token) {
  const options={token,access:'private'};
  const assertKey=k=>{if(!/^upload\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(k))throw new Error('Invalid image path');};
  return {
    async put(k,bytes,opt){assertKey(k);await blob.put(k,Buffer.from(bytes),{...options,contentType:opt.httpMetadata.contentType,addRandomSuffix:false,allowOverwrite:false})},
    async head(k){assertKey(k);try{return await blob.head(k,{token})}catch(e){if(e instanceof blob.BlobNotFoundError)return null;throw e}},
    async get(k){assertKey(k);const x=await blob.get(k,options);return x?.statusCode===200?{body:x.stream,httpMetadata:{contentType:x.blob.contentType}}:null}
  };
}
