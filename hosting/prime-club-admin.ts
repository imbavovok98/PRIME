import {z} from "zod";

// Only server-side callers supply account hashes. The client sees public IDs.
const admin=z.union([
  z.strictObject({manage:z.literal("list")}),
  z.strictObject({manage:z.literal("remove"),id:z.string().regex(/^[0-9a-f]{32}$/)})
]);
type Account={key:string;nick:string;vote?:string};
export async function administer(
  body:unknown,room:string,actor:string,accounts:Account[],
  digest:(s:string)=>string|Promise<string>,
  remove:(key:string)=>boolean|Promise<boolean>
){
  const cmd=admin.safeParse(body);
  if(!cmd.success)return {status:400};
  const users=await Promise.all(accounts.map(async a=>({
    ...a,id:(await digest("prime-public:"+a.key)).slice(0,32),
    founder:(await digest("prime-owner:"+a.key)).slice(0,24)===room
  })));
  const self=users.find(a=>a.key===actor);
  if(!self)return {status:401};
  const founder=users.find(a=>a.founder);
  const captain=founder??users.find(a=>users.every(b=>b.vote===a.id));
  if(cmd.data.manage==="remove"){
    const id=cmd.data.id;
    const target=users.find(a=>a.id===id);
    if(!target||target===self||captain!==self)return {status:403};
    if(!await remove(target.key))return {status:409};
  }
  return {status:200,body:{
    founder:!!founder,captain:captain?.id,me:self.id,
    members:users.filter(a=>!("id" in cmd.data&&cmd.data.id===a.id)).map(a=>({
      nick:a.nick,id:a.id,votes:users.filter(u=>u.vote===a.id).length
    }))
  }};
}
