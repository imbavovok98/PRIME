import {administer} from './prime-club-admin';
import {joinSchema,syncSchema,validDates} from './prime-club-schema';

export function randomHex(bytes:number) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function hashToken(value:string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
}
function reply(status:number,body:unknown={}) {
  return Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
async function readBody(request:Request) {
  if(!request.headers.get('content-type')?.startsWith('application/json')) throw new Error('type');
  const reader=request.body?.getReader();
  if(!reader) throw new Error('body');
  const parts:Uint8Array[]=[];let length=0;
  try {
    for(;;) {const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>160000){await reader.cancel();throw new RangeError('size');}parts.push(value);}
  } finally {reader.releaseLock();}
  const bytes=new Uint8Array(length);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
}
export async function handleClub(request:Request,action:'join'|'sync'|'leave') {
  const origin=request.headers.get('origin');
  if(origin && origin!==new URL(request.url).origin) return reply(403);
  try {
    const body=await readBody(request);
    const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
    if(action==='join') {
      const parsed=joinSchema.safeParse(body);if(!parsed.success)return reply(400);
      // Required invite-code guessing protection, atomic and persistent, not an in-memory limiter.
      const key=await hashToken('prime-join:'+(request.headers.get('cf-connecting-ip')??'none'));
      const attempt=await supabaseAdmin.rpc('prime_club_take_attempt',{p_key:key});
      if(attempt.error)return reply(503);if(attempt.data!==true)return reply(429);
      const token=randomHex(24),code=parsed.data.code??(await hashToken('prime-owner:'+await hashToken(token))).slice(0,24);
      const result=await supabaseAdmin.rpc('prime_club_action',{
        p_action:parsed.data.code?'join':'create',p_token_hash:await hashToken(token),p_code:code,p_nick:parsed.data.nick,
      });
      if(result.error)return reply(503);
      const data=result.data as {status:number;body:Record<string,unknown>};
      return reply(data.status,data.status===200?{...data.body,token}:data.body);
    }
    const token=request.headers.get('authorization')??'';
    if(!/^[a-f0-9]{48}$/.test(token))return reply(401);
    if(action==='sync'&&body&&typeof body==='object'&&'manage' in body){
      const actor=await hashToken(token),since=new Date(Date.now()-30*86400000).toISOString();
      const membership=await supabaseAdmin.from('prime_club_members').select('team_code')
        .eq('token_hash',actor).gt('seen',since).maybeSingle();
      if(membership.error)return reply(503);
      if(!membership.data)return reply(401);
      const room=membership.data.team_code;
      const list=await supabaseAdmin.from('prime_club_members').select('token_hash,nick,rows')
        .eq('team_code',room).gt('seen',since);
      if(list.error||!list.data)return reply(503);
      const result=await administer(body,room,actor,list.data.map(m=>({
        key:m.token_hash,nick:m.nick,vote:(m.rows as unknown as {extras?:{vote?:string}}[])[0]?.extras?.vote
      })),hashToken,async target=>{
        const deletion=await supabaseAdmin.from('prime_club_members').delete()
          .eq('team_code',room).eq('token_hash',target).select('nick');
        return !deletion.error&&deletion.data?.length===1;
      });
      return reply(result.status,result.body);
    }
    const parsed=body===null?null:syncSchema.safeParse(body);
    if(action==='leave' && body!==null)return reply(400);
    if(action==='sync' && parsed && (!parsed.success||!validDates(parsed.data.rows,Date.now())))return reply(400);
    const result=await supabaseAdmin.rpc('prime_club_action',{
      p_action:action,p_token_hash:await hashToken(token),
      ...(action==='sync'&&parsed?.success?{p_rows:parsed.data.extras?[{...parsed.data.rows[0],extras:parsed.data.extras},...parsed.data.rows.slice(1)]:parsed.data.rows,p_version:parsed.data.version}:{}),
    });
    if(result.error)return reply(503);
    const data=result.data as {status:number;body:unknown};
    if(action==='sync'&&data.status===200&&Array.isArray(data.body)){
      for(const member of data.body){
        const first=member.rows[0];
        if(first?.extras){
          member.extras=first.extras;
          delete first.extras;
          if(!first.date)member.rows.shift();
        }
      }
    }
    return reply(data.status,data.body);
  } catch(e) {return reply(e instanceof RangeError?413:400);}
}