import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});
const authClient = createClient(SUPABASE_URL, ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};

function reply(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}
function normalizeName(value: unknown) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
async function resolveMember(inputName: unknown) {
  const normalized = normalizeName(inputName);
  if (!normalized) throw new Error("نام عضو را وارد کن.");
  const { data, error } = await admin.from("members").select("name");
  if (error) throw new Error("فهرست اعضا از سرور خوانده نشد.");
  const member = (data ?? []).find((row: { name: string }) => normalizeName(row.name) === normalized);
  if (!member) throw new Error("این نام در فهرست اعضای Friends Hub وجود ندارد.");
  return member.name as string;
}
async function signIn(email: string, password: string) {
  const { data, error } = await authClient.auth.signInWithPassword({ email, password });
  if (error || !data.session) throw new Error("نام یا رمز عبور اشتباه است.");
  return data.session;
}
async function findAuthUserByEmail(email: string) {
  for (let page = 1; page <= 5; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error("بررسی حساب قبلی انجام نشد.");
    const found = data.users.find((user) => (user.email ?? "").toLowerCase() === email);
    if (found) return found;
    if (data.users.length < 1000) break;
  }
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "درخواست نامعتبر است." }, 405);

  try {
    const body = await req.json();
    const action = String(body.action ?? "");
    const password = String(body.password ?? "");
    if (password.length < 6) throw new Error("رمز عبور باید حداقل ۶ نویسه باشد.");

    if (action === "login") {
      const memberName = await resolveMember(body.name);
      const { data: profile, error: profileError } = await admin
        .from("profiles")
        .select("id,display_name")
        .eq("display_name", memberName)
        .maybeSingle();
      if (profileError) throw new Error("حساب عضو پیدا نشد.");
      if (!profile) throw new Error("این عضو هنوز حسابش را تکمیل نکرده است. یک‌بار از گزینه «ثبت‌نام / تکمیل حساب» استفاده کن.");
      const { data: authData, error: userError } = await admin.auth.admin.getUserById(profile.id);
      if (userError || !authData.user?.email) throw new Error("اطلاعات ورود این حساب در دسترس نیست.");
      const session = await signIn(authData.user.email, password);
      return reply({
        access_token: session.access_token,
        refresh_token: session.refresh_token
      });
    }

    if (action === "signup") {
      const memberName = await resolveMember(body.name);
      const email = String(body.email ?? "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("ایمیل معتبر وارد کن.");

      const { data: existingProfile, error: profileError } = await admin
        .from("profiles")
        .select("id,display_name")
        .eq("display_name", memberName)
        .maybeSingle();
      if (profileError) throw new Error("بررسی حساب قبلی انجام نشد.");
      if (existingProfile) throw new Error("این عضو قبلاً حساب دارد؛ از گزینه ورود با نام و رمز استفاده کن.");

      let user = await findAuthUserByEmail(email);
      let createdNow = false;
      if (!user) {
        const { data, error } = await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { display_name: memberName }
        });
        if (error || !data.user) throw new Error(error?.message || "ساخت حساب انجام نشد.");
        user = data.user;
        createdNow = true;
      }

      // For a previous unconfirmed signup, confirm only after the supplied password
      // has been accepted by Supabase Auth. No email change or email is exposed to login.
      let session;
      try {
        session = await signIn(email, password);
      } catch (firstError) {
        const message = String((firstError as Error)?.message ?? "");
        if (!message.includes("نام یا رمز عبور اشتباه است") || createdNow) throw firstError;
        const { error: confirmError } = await admin.auth.admin.updateUserById(user.id, {
          email_confirm: true
        });
        if (confirmError) throw new Error("فعال‌سازی حساب قبلی انجام نشد.");
        session = await signIn(email, password);
      }

      const { data: linkedProfile, error: linkedError } = await admin
        .from("profiles")
        .select("id,display_name")
        .eq("id", user.id)
        .maybeSingle();
      if (linkedError) throw new Error("اتصال پروفایل به حساب انجام نشد.");
      if (linkedProfile && linkedProfile.display_name !== memberName) {
        throw new Error("این ایمیل قبلاً به نام عضو دیگری متصل شده است.");
      }
      if (!linkedProfile) {
        const { error: insertError } = await admin.from("profiles").insert({
          id: user.id,
          display_name: memberName
        });
        if (insertError) throw new Error("ثبت نام عضو برای حساب انجام نشد: " + insertError.message);
      }

      return reply({
        access_token: session.access_token,
        refresh_token: session.refresh_token
      });
    }

    return reply({ error: "عملیات ورود نامعتبر است." }, 400);
  } catch (error) {
    return reply({ error: (error as Error)?.message || "عملیات انجام نشد." }, 400);
  }
});
