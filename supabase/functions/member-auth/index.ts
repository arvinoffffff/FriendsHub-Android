import { createClient } from "npm:@supabase/supabase-js@2";
const URL=Deno.env.get("SUPABASE_URL")!, SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, ANON_KEY=Deno.env.get("SUPABASE_ANON_KEY")!;
const admin=createClient(URL,SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const authClient=createClient(URL,ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const OWNER_ID="c0e7c4ab-d22f-4c91-a5cc-d9b9b0744882";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const json=(body:Record<string,unknown>,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
function norm(v:unknown){return String(v??"").normalize("NFKC").replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[\u064B-\u065F\u0670\u0640]/g,"").replace(/\s+/g," ").trim();}
async function resolveMember(input:unknown){const name=norm(input);if(!name)throw new Error("نام عضو را انتخاب کن.");const {data,error}=await admin.from("members").select("name");if(error)throw new Error("فهرست اعضا از سرور خوانده نشد.");const found=(data??[]).find((m:{name:string})=>norm(m.name)===name);if(!found)throw new Error("این نام در فهرست اعضا وجود ندارد.");return found.name as string;}
function internalEmail(name:string){let h=2166136261;const s=norm(name).toLowerCase();for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return "member-"+(h>>>0).toString(36)+"@accounts.friendshub.invalid";}
async function sessionFor(email:string,password:string){const {data,error}=await authClient.auth.signInWithPassword({email,password});if(error||!data.session)throw new Error("نام عضو یا رمز عبور اشتباه است.");return data.session;}
async function requireAdmin(req:Request){const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");if(!token)throw new Error("برای این کار باید وارد حساب مدیر شوی.");const {data,error}=await admin.auth.getUser(token);if(error||!data.user||data.user.id!==OWNER_ID)throw new Error("فقط مدیر اصلی می‌تواند حساب اعضا را مدیریت کند.");return data.user;}
function tokenSessionId(token:string):string|null{try{const part=token.split(".")[1];if(!part)return null;const b64=part.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(part.length/4)*4,"=");const claims=JSON.parse(atob(b64));return typeof claims.session_id==="string"?claims.session_id:null;}catch{return null;}}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"درخواست نامعتبر است."},405);
 try{
  const body=await req.json(),action=String(body.action??""),password=String(body.password??"");
  if(action==="check_session"){
   const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");if(!token)return json({active:false});
   const {data:userData,error:userError}=await admin.auth.getUser(token);if(userError||!userData.user)return json({active:false});
   const sessionId=tokenSessionId(token);if(!sessionId)return json({active:false});
   const {data,error}=await admin.rpc("fh_is_session_active",{p_session_id:sessionId});if(error)throw new Error("وضعیت نشست بررسی نشد.");
   return json({active:data===true});
  }
  if(action==="manage_account"){
   const owner=await requireAdmin(req),name=await resolveMember(body.name),mode=String(body.mode??"");
   if(norm(name)==="آروین")throw new Error("حساب مدیر اصلی از این بخش قابل مدیریت نیست.");
   if(mode!=="kick"&&mode!=="set_password")throw new Error("نوع عملیات نامعتبر است.");
   if(mode==="set_password"&&(password.length<6||password.length>72))throw new Error("رمز جدید باید بین ۶ تا ۷۲ نویسه باشد.");
   const {data:profile,error:profileError}=await admin.from("profiles").select("id").eq("display_name",name).maybeSingle();
   if(profileError)throw new Error("پروفایل عضو خوانده نشد.");
   let userId=profile?.id as string|undefined;
   let createdNow=false;
   if(!userId&&mode==="set_password"){
    const email=internalEmail(name);
    const {data:created,error:createError}=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{display_name:name,auth_method:"member_name"}});
    if(createError||!created.user)throw new Error("ساخت حساب عضو انجام نشد: "+(createError?.message||"خطای سرور"));
    userId=created.user.id;createdNow=true;
    const {error:insertError}=await admin.from("profiles").insert({id:userId,display_name:name});
    if(insertError){await admin.auth.admin.deleteUser(userId);throw new Error("ثبت پروفایل عضو انجام نشد: "+insertError.message);}
   }
   if(!userId)throw new Error("این عضو هنوز حساب کاربری نساخته است؛ برایش ابتدا رمز تعیین کن.");
   if(userId===owner.id)throw new Error("مدیریت حساب خود مدیر از این بخش مجاز نیست.");
   if(mode==="set_password"&&!createdNow){const {error}=await admin.auth.admin.updateUserById(userId,{password});if(error)throw new Error("تغییر رمز انجام نشد: "+error.message);}
   const {data:revoked,error:revokeError}=await admin.rpc("fh_revoke_member_sessions",{p_user_id:userId});
   if(revokeError)throw new Error("عملیات نشست‌ها کامل نشد: "+revokeError.message);
   return json({success:true,mode,new_account:createdNow,revoked_sessions:Number(revoked??0)});
  }
  if(action==="create_member"){
   const owner=await requireAdmin(req);
   const name=norm(body.name);
   if(name.length<2||name.length>40)throw new Error("نام عضو باید بین ۲ تا ۴۰ نویسه باشد.");
   if(norm(name)==="آروین")throw new Error("نام مدیر اصلی برای عضو جدید قابل استفاده نیست.");
   if(password.length<6||password.length>72)throw new Error("رمز عبور باید بین ۶ تا ۷۲ نویسه باشد.");
   const {data:existing,error:readError}=await admin.from("members").select("name");
   if(readError)throw new Error("فهرست اعضا خوانده نشد.");
   if((existing??[]).some((m:{name:string})=>norm(m.name).toLocaleLowerCase()===name.toLocaleLowerCase()))throw new Error("این نام از قبل در فهرست اعضا وجود دارد.");
   const {error:memberError}=await admin.from("members").insert({name,role:"عضو گروه",bio:"یکی از اعضای Friends Hub",seed:name,created_by:owner.id});
   if(memberError)throw new Error("ثبت عضو در فهرست انجام نشد: "+memberError.message);
   const email=internalEmail(name);
   const {data:created,error:createError}=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{display_name:name,auth_method:"member_name"}});
   if(createError||!created.user){await admin.from("members").delete().eq("name",name);throw new Error("ساخت حساب ورود انجام نشد: "+(createError?.message||"خطای سرور"));}
   const userId=created.user.id;
   const {error:profileError}=await admin.from("profiles").insert({id:userId,display_name:name});
   if(profileError){await admin.auth.admin.deleteUser(userId);await admin.from("members").delete().eq("name",name);throw new Error("ساخت پروفایل انجام نشد: "+profileError.message);}
   return json({success:true,name});
  }
  if(action==="delete"){
   const owner=await requireAdmin(req),name=await resolveMember(body.name);if(norm(name)==="آروین")throw new Error("حساب مدیر اصلی قابل حذف از این بخش نیست.");
   const {data:profile,error:pErr}=await admin.from("profiles").select("id").eq("display_name",name).maybeSingle();if(pErr)throw new Error("پروفایل عضو خوانده نشد.");
   if(profile?.id===owner.id)throw new Error("نمی‌توانی حساب خودت را از این بخش حذف کنی.");
   if(profile?.id){const {error:delAuth}=await admin.auth.admin.deleteUser(profile.id);if(delAuth&&!/not found|user.*does not exist/i.test(delAuth.message))throw new Error("حذف حساب کاربری انجام نشد: "+delAuth.message);const {error:delProfile}=await admin.from("profiles").delete().eq("id",profile.id);if(delProfile)throw new Error("حساب ورود حذف شده، اما حذف پروفایل انجام نشد: "+delProfile.message);}
   const {error:delMember}=await admin.from("members").delete().eq("name",name);if(delMember)throw new Error("حساب حذف شد، اما حذف عضو از فهرست انجام نشد: "+delMember.message);
   return json({success:true});
  }
  if(action!=="login")throw new Error("عملیات نامعتبر است.");
  if(password.length<6||password.length>72)throw new Error("رمز عبور باید بین ۶ تا ۷۲ نویسه باشد.");
  const name=await resolveMember(body.name),email=internalEmail(name);
  const {data:profile,error:pErr}=await admin.from("profiles").select("id,display_name").eq("display_name",name).maybeSingle();
  if(pErr)throw new Error("بررسی حساب عضو انجام نشد.");
  if(profile){const {data:userData,error:userErr}=await admin.auth.admin.getUserById(profile.id);if(userErr||!userData.user)throw new Error("حساب عضو پیدا نشد؛ مدیر باید حساب قدیمی را بررسی کند.");const session=await sessionFor(userData.user.email||email,password);return json({access_token:session.access_token,refresh_token:session.refresh_token});}
  const {data:created,error:createErr}=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{display_name:name,auth_method:"member_name"}});
  if(createErr||!created.user)throw new Error(createErr?.message?.includes("already been registered")?"این عضو قبلاً حساب ساخته است؛ با رمز خودش وارد شود.":"ساخت حساب انجام نشد: "+(createErr?.message||"خطای سرور"));
  const {error:profileErr}=await admin.from("profiles").insert({id:created.user.id,display_name:name});
  if(profileErr){await admin.auth.admin.deleteUser(created.user.id);if(profileErr.code==="23505")throw new Error("این نام هم‌اکنون به حساب دیگری متصل شده است.");throw new Error("ساخت پروفایل انجام نشد: "+profileErr.message);}
  const session=await sessionFor(email,password);return json({access_token:session.access_token,refresh_token:session.refresh_token,new_account:true});
 }catch(error){const e=error as Error;return json({error:e.message||"عملیات انجام نشد."},400);}
});