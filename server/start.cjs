// Single persistent process. Never place the database under the public root.
const {DatabaseSync}=require('node:sqlite');
const {createServer}=require('node:http');
const {randomBytes,createHash}=require('node:crypto');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const rules=require('./rules.cjs');
const root=path.resolve(__dirname,'../public');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.png':'image/png','.json':'application/json','.webp':'image/webp'};
function createGame(file, clock=Date.now) {
  const db=new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS game(id INTEGER PRIMARY KEY, state TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, player INTEGER UNIQUE NOT NULL);`);
  const read=db.prepare('SELECT state FROM game WHERE id=1');
  const save=db.prepare('INSERT OR REPLACE INTO game VALUES (1,?)');
  const lookup=db.prepare('SELECT player FROM sessions WHERE hash=?');
  const bind=db.prepare('INSERT INTO sessions VALUES (?,?)');
  function transact(hash,action) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const now=clock(),row=read.get(),w=row?JSON.parse(row.state):rules.empty(now);
      let id=lookup.get(hash)?.player||0;
      const last=w.time;
      if(action) {
        id=rules.act(w,id,action,now);
        if(action.op==='found') bind.run(hash,id);
      } else rules.advance(w,now);
      if(action||(row&&now-last>=rules.tick))save.run(JSON.stringify(w));
      const result=rules.view(w,id);
      db.exec('COMMIT');
      return result;
    } catch(e) { db.exec('ROLLBACK');throw e; }
  }
  const server=createServer(async (req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control','no-store');
    let url;
    try { url=new URL(req.url,'http://localhost'); } catch {res.writeHead(400);return res.end();}
    if(url.pathname==='/api/realm') {
      res.setHeader('Content-Type','application/json');
      if(req.method!=='POST'||req.headers['content-type']!=='application/json'||
          req.headers['sec-fetch-site']==='cross-site'||req.headers['x-realm']!=='1'){
        res.writeHead(403);return res.end('{}');
      }
      let token=req.headers.cookie?.match(/(?:^|; *)wor=([\da-f]{64})(?:;|$)/)?.[1];
      if(!token) {
        token=randomBytes(32).toString('hex');
        res.setHeader('Set-Cookie','wor='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000'+(process.env.SECURE_COOKIE==='1'?'; Secure':''));
      }
      try {
        let body='';
        req.setEncoding('utf8');
        for await(const chunk of req) {
          body+=chunk;
          if(body.length>2048){res.writeHead(413);return res.end('{}');}
        }
        const action=JSON.parse(body).action;
        return res.end(JSON.stringify(transact(createHash('sha256').update(token).digest('hex'),action)));
      } catch(e) {
        res.writeHead(400);
        return res.end(JSON.stringify({error:/^[a-zA-Z]{2,20}$/.test(e.message)?e.message:'invalid'}));
      }
    }
    try {
      let name=url.pathname;
      if(name.endsWith('/')) name+='index.html';
      if(/^\/gdd\/hex\/\d+-\d+$/.test(name)) name='/gdd/hex.html';
      const file=path.resolve(root,'.'+name);
      if(!file.startsWith(root+path.sep)||!mime[path.extname(file)]) throw Error();
      let data=readFileSync(file);
      if(name==='/index.html') data=data.toString().replace('<head>','<head><meta name="realm-api" content="/api/realm">');
      res.setHeader('Content-Type',mime[path.extname(file)]);
      res.end(data);
    } catch {res.writeHead(404);res.end();}
  });
  server.on('close',()=>db.close());
  return server;
}
module.exports={createGame};
if(require.main===module) createGame(process.env.REALM_DB||'realm.sqlite').listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1');
