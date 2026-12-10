import { createClient } from "npm:@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const admin = createClient(URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const authClient = createClient(URL, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};
const json = (body: Record<string, unknown>, status=200) =>
  new Response(JSON.stringify(body), { status, headers: cors });

function normalizeName(value: unknown) {
  return String(value ?? "").normalize("NFKC")
    .replace(/[يى]/g,"ی").replace(/ك/g,"ک")
    .replace(/[\u064B-\u065F\u0670\u0640]/g,"")
    .replace(/\s+/g," ").trim();
}
async function resolveMember(input: unknown) {
  const name=normalizeName(input);
  if(!name) throw new Error("نام عضو را وارد کن.");
  const {data,error}=await admin.from("members").select("name");
  if(error) throw new Error("فهرست اعضا از سرور خوانده نشد.");
  const match=(data??[]).find((row:{name:string})=>normalizeName(row.name)===name);
  if(!match) throw new Error("این نام در فهرست اعضای Friends Hub وجود ندارد.");
  return match.name as string;
}
async function sessionFor(email:string,password:string) {
  const {data,error}=await authClient.auth.signInWithPassword({email,password});
  if(error||!data.session) {
    const code=String((error as {code?:string})?.code??"");
    const message=String((error as Error)?.message??"");
    if(code==="email_not_confirmed"||message.toLowerCase().includes("email not confirmed"))
      throw Object.assign(new Error("ایمیل این حساب هنوز تأیید نشده است."),{code:"EMAIL_NOT_CONFIRMED"});
    throw new Error("نام یا رمز عبور اشتباه است.");
  }
  return data.session;
}
async function findUserByEmail(email:string) {
  for(let page=1;page<=5;page++){
    const {data,error}=await admin.auth.admin.listUsers({page,perPage:1000});
    if(error) throw new Error("بررسی حساب قبلی انجام نشد.");
    const user=data.users.find(u=>(u.email??"").toLowerCase()===email);
    if(user)return user;
    if(data.users.length<1000)break;
  }
  return null;
}

Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
  if(req.method!=="POST")return json({error:"درخواست نامعتبر است."},405);
  try{
    const body=await req.json();
    const action=String(body.action??"");
    const password=String(body.password??"");
    if(password.length<6)throw new Error("رمز عبور باید حداقل ۶ نویسه باشد.");

    if(action==="login"){
      const name=await resolveMember(body.name);
      const {data:profile,error}=await admin.from("profiles")
        .select("id,display_name").eq("display_name",name).maybeSingle();
      if(error)throw new Error("حساب عضو پیدا نشد.");
      if(!profile)throw new Error("این عضو هنوز حسابش را تکمیل نکرده است. یک‌بار از گزینه «ثبت‌نام / تکمیل حساب» استفاده کن.");
      const {data:userData,error:userError}=await admin.auth.admin.getUserById(profile.id);
      if(userError||!userData.user?.email)throw new Error("اطلاعات ورود این حساب در دسترس نیست.");
      const session=await sessionFor(userData.user.email,password);
      return json({access_token:session.access_token,refresh_token:session.refresh_token});
    }

    if(action==="link"){
      const name=await resolveMember(body.name);
      const email=String(body.email??"").trim().toLowerCase();
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error("ایمیل معتبر وارد کن.");
      const user=await findUserByEmail(email);
      if(!user)return json({error:"NO_ACCOUNT",code:"NO_ACCOUNT"},404);
      const session=await sessionFor(email,password);
      const {data:existing,error}=await admin.from("profiles")
        .select("id,display_name").eq("id",user.id).maybeSingle();
      if(error)throw new Error("پروفایل حساب خوانده نشد.");
      if(existing&&existing.display_name!==name)throw new Error("این ایمیل قبلاً به نام عضو دیگری متصل شده است.");
      if(!existing){
        const {data:claimed,error:claimError}=await admin.from("profiles")
          .select("id").eq("display_name",name).maybeSingle();
        if(claimError)throw new Error("بررسی نام عضو انجام نشد.");
        if(claimed)throw new Error("این نام قبلاً به حساب دیگری متصل شده است.");
      }
      return json({access_token:session.access_token,refresh_token:session.refresh_token});
    }
    return json({error:"عملیات ورود نامعتبر است."},400);
  }catch(error){
    const e=error as Error & {code?:string};
    return json({error:e.message||"عملیات انجام نشد.",code:e.code||""},400);
  }
});
