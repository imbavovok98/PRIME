import {writeSteps,stepInput,preserveSteps} from "./hosting/prime-club-steps.ts";
import {administer} from "./hosting/prime-club-admin.ts";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { validActivity,activities } from "./src/library.ts";

const secret = () => randomBytes(24).toString("hex");
const hash = (value:string) => createHash("sha256").update(value).digest("hex");
const entry = z.strictObject({
  date:z.iso.date(), at:z.int().positive(), anchor:z.int().positive().optional(), complete:z.boolean(), quick:z.literal(true).optional(),
  blocks:z.array(z.strictObject({
    name:z.string().min(1).max(80),unit:z.string().max(8).optional(),
    reps:z.array(z.int().min(1).max(9999)).min(1).max(12),
  }).refine(b=>validActivity(b.name,b.unit))).min(1).max(50),
}).refine(r=>r.quick?!r.complete&&r.blocks.length===1:r.blocks.every(b=>!b.unit));
const join = z.strictObject({
  nick:z.string().trim().regex(/^[\p{L}\d _.-]{1,22}$/u),
  code:z.string().regex(/^[a-f0-9]{24}$/).optional(),
});
const totals=z.strictObject({days:z.int().min(0).max(100000),sets:z.int().min(0).max(100000000)});
const extras=z.strictObject({
  career:z.strictObject({
    days:z.int().min(0).max(100000),credit:z.int().min(0).max(1500000),
    chain:z.int().min(0),best:z.int().min(0),
    records:z.array(z.strictObject({name:z.string().min(1).max(80),unit:z.string().min(1).max(8),
      best:z.int().min(1).max(9999),volume:z.int().min(1).max(1000000000)})
      .refine(r=>validActivity(r.name,r.unit)&&r.volume>=r.best)).max(300)
      .refine(arr=>new Set(arr.map(r=>r.name+" · "+r.unit)).size===arr.length)
  }).refine(c=>c.chain<=c.best&&c.best<=c.days&&c.credit>=c.days&&c.credit<=c.days*15).optional(),
  seasons:z.array(z.strictObject({month:z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),days:z.int().min(0).max(31),sets:z.int().min(0).max(100000000)})
    .refine(s=>s.days<=s.sets&&Boolean(s.days)===Boolean(s.sets))).max(13)
    .refine(a=>new Set(a.map(s=>s.month)).size===a.length).optional(),
  totals:z.strictObject({month:z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),current:totals,all:totals}).optional(),
  challenge:z.strictObject({id:z.uuid(),week:z.iso.date(),to:z.string().regex(/^[\p{L}\d _.-]{1,22}$/u),target:z.int().min(1).max(1000000),exercise:z.string().max(80).refine(n=>activities.some(a=>a.name===n)).optional(),
    steps:z.boolean().optional(),start:z.iso.date().optional(),end:z.iso.date().optional()
  }).refine(c=>!(c.steps&&c.exercise)&&((!c.start&&!c.end)||!!(c.start&&c.end&&c.start>=c.week&&c.end>=c.start&&Date.parse(c.end)-Date.parse(c.week)<=6*86400000))).optional(),
  accepted:z.uuid().optional(),
  vote:z.string().regex(/^[a-f0-9]{32}$/).optional(),
  stepProof:z.string().regex(/^[0-9a-f]{64}$/).optional(),
  steps:z.array(z.strictObject({date:z.iso.date(),count:z.int().min(0).max(250000),source:z.enum(["Apple XML","Вручную"]),updated:z.int().positive()})).max(7).refine(a=>new Set(a.map(x=>x.date)).size===a.length).optional(),
  comments:z.array(z.strictObject({id:z.uuid(),to:z.string().min(1).max(22),at:z.int().positive(),
    date:z.iso.date(),sent:z.int().positive(),text:z.string().trim().min(1).max(160)})).max(40).optional(),
  reactions:z.array(z.strictObject({to:z.string().min(1).max(22),at:z.int().positive(),emoji:z.enum(["🔥","💪","👏"])})).max(100).optional(),
});
const sync = z.strictObject({rows:z.array(entry).max(350),extras:extras.optional(), version:z.int().positive()});

export function club(file:string) {
  const db=new DatabaseSync(file);
  db.exec("CREATE TABLE IF NOT EXISTS members(token TEXT PRIMARY KEY, room TEXT, nick TEXT, data TEXT DEFAULT '[]', version INTEGER DEFAULT 0, seen INTEGER, UNIQUE(room,nick)); CREATE INDEX IF NOT EXISTS rooms ON members(room)");
  const prune=()=>db.prepare("DELETE FROM members WHERE seen < ?").run(Date.now()-30*86400000);
  prune();
  const cleanup=setInterval(prune,3600000);
  cleanup.unref();
  let requests=0, minute=0;
  async function api(req:IncomingMessage,res:ServerResponse) {
    const reply=(status:number,data:unknown={})=>{
      res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"}).end(JSON.stringify(data));
    };
    if(req.method!=="POST"||req.headers["content-type"]!=="application/json")return reply(400);
    const now=Date.now();
    if(minute!==Math.floor(now/60000)){minute=Math.floor(now/60000);requests=0}
    if(++requests>1200)return reply(429);
    try {
      let raw="";
      req.setEncoding("utf8");
      for await(const part of req){
        raw+=part;
        if(raw.length>160000)return reply(413);
      }
      const body=JSON.parse(raw);
      if(req.url==="/club/join"){
        const {nick,code}=join.parse(body);
        const token=secret();
        const room=code??hash("prime-owner:"+hash(token)).slice(0,24);
        const users=db.prepare("SELECT nick FROM members WHERE room=?").all(room);
        if(code&&!users.length)return reply(404);
        if(users.length>=16||users.some(u=>String(u.nick).toLowerCase()===nick.toLowerCase()))return reply(409);
        db.prepare("INSERT INTO members(token,room,nick,seen) VALUES(?,?,?,?)").run(hash(token),room,nick,now);
        return reply(200,{token,code:room,nick});
      }
      const key=hash(req.headers.authorization??"");
      if(req.url==="/club/sync"&&/^[a-f0-9]{72}$/.test(req.headers.authorization??"")){
        const update=stepInput.parse(body);
        const account=db.prepare("SELECT token,data FROM members WHERE json_extract(data,'$[0].extras.stepProof')=? AND seen>?").get(key,now-30*86400000);
        if(!account)return reply(401);
        const rows=JSON.parse(String(account.data));
        if(!writeSteps(rows,key,update))return reply(401);
        db.prepare("UPDATE members SET data=? WHERE token=?").run(JSON.stringify(rows),account.token);
        return reply(200,{ok:true});
      }
      const user=db.prepare("SELECT room,data FROM members WHERE token=?").get(key);
      if(!user)return reply(401);
      if(req.url==="/club/leave"){
        db.prepare("DELETE FROM members WHERE token=?").run(key);
        return reply(200);
      }
      if(req.url!=="/club/sync")return reply(404);
      if(body&&typeof body==="object"&&"device" in body){
        const {device}=z.strictObject({device:z.string().regex(/^[0-9a-f]{64}$/)}).parse(body);
        return reply(200,{ready:JSON.parse(String(user.data))[0]?.extras?.stepProof===device});
      }
      if(body&&typeof body==="object"&&"manage" in body){
        const list=db.prepare("SELECT token,nick,data FROM members WHERE room=? AND seen>?").all(user.room,now-30*86400000);
        const result=await administer(body,String(user.room),key,list.map(m=>({
          key:String(m.token),nick:String(m.nick),vote:JSON.parse(String(m.data))[0]?.extras?.vote
        })),hash,target=>db.prepare("DELETE FROM members WHERE room=? AND token=?").run(user.room,target).changes===1);
        return reply(result.status,result.body);
      }
      if(body!==null){
        const {rows,version,extras:extra}=sync.parse(body);
        if(rows.some(r=>Math.abs(Date.parse(r.date+"T12:00Z")-now)>8*86400000 ||
          Math.abs(r.at-Date.parse(r.date+"T12:00Z"))>86400000 || r.at>now+300000))return reply(400);
        const preserved=extra?.stepProof?{...extra,steps:preserveSteps(JSON.parse(String(user.data)),extra.stepProof)}:extra;
        db.prepare("UPDATE members SET data=?,version=?,seen=? WHERE token=? AND version<?")
          .run(JSON.stringify(preserved?[{...rows[0],extras:preserved},...rows.slice(1)]:rows),version,now,key,version);
      }
      const members=db.prepare("SELECT nick,data FROM members WHERE room=?").all(user.room);
      reply(200,members.map(m=>{
        const rows=JSON.parse(String(m.data));
        const extra=rows[0]?.extras;
        if(extra){delete extra.stepProof;delete rows[0].extras;if(!rows[0].date)rows.shift()}
        return {nick:m.nick,rows,extras:extra};
      }));
    } catch { reply(400) }
  }
  return {api,close(){clearInterval(cleanup);db.close()}};
}

if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const service=club(process.env.CLUB_DB||"prime-club.sqlite");
  const types:Record<string,string>={".html":"text/html",".css":"text/css",".js":"application/javascript",".webmanifest":"application/manifest+json",".woff2":"font/woff2",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp"};
  createServer(async(req,res)=>{
    const path=req.url?.split("?")[0]??"";
    if(path.startsWith("/club/"))return service.api(req,res);
    const file=path==="/"?"index.html":path.slice(1);
    const mime=types[extname(file)];
    if(!mime||!/^\/(?:assets\/)?[\w.-]*$/.test(path)||file.includes("..")){
      res.writeHead(404).end();return;
    }
    try{
      const data=await readFile("dist/"+file);
      res.writeHead(200,{"Content-Type":mime,"Cache-Control":"no-cache","X-Content-Type-Options":"nosniff"}).end(data);
    }catch{res.writeHead(404).end()}
  }).listen(Number(process.env.PORT||4190),process.env.HOST||"127.0.0.1");
}
