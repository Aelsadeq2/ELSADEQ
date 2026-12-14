/* =====================================================================
   auth.js — الصادق: تسجيل صالون جديد + دخول/خروج + جلسة + تغيير المرور
   ===================================================================== */
import {
  securityJson, strictParse, originOk, rateOk,
  vEmail, vPassword, vName, vPhoneAny, vInfo, vSlug,
  hashPassword, verifyPassword, signSession, sessionCookie, clearCookie, getAuth,
} from "./_lib.js";

const ALPHA = "abcdefghijklmnopqrstuvwxyz0123456789";
const rndStr = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => ALPHA[b % 36]).join("");

function slugFromName(name) {
  const latin = name.toLowerCase().match(/[a-z0-9]+/g);
  if (latin && latin.join("").length >= 3) return latin.join("").slice(0, 20).replace(/-+$/, "");
  return `s${rndStr(6)}`;
}

export async function onRequestPost({ request, env }) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  if (!originOk(request, env)) return securityJson(403, { ok: false, message: "طلب غير مسموح" });
  /* العملية عبر ?op= — التوجيه على المسار المضبوط /api/auth فقط */
  const url = new URL(request.url);
  const action = url.searchParams.get("op") || url.pathname.split("/").pop();

  if (action === "logout") {
    const res = securityJson(200, { ok: true, message: "تم الخروج" });
    res.headers.append("Set-Cookie", clearCookie());
    return res;
  }

  let b;
  try { b = await strictParse(request, 2048); } catch { return securityJson(400, { ok: false, message: "بيانات غير صالحة" }); }

  /* تسجيل الدخول */
  if (action === "login") {
    if (!(await rateOk(env.KV, ip, "login", 12))) return securityJson(429, { ok: false, message: "محاولات كثيرة — انتظر قليلًا ثم أعد المحاولة" });
    const email = vEmail(b.email), pw = String(b.password || "");
    if (!email || !pw) return securityJson(400, { ok: false, message: "البريد وكلمة المرور مطلوبان" });
    const row = await env.DB.prepare("SELECT id, pw_hash, pw_salt, role FROM users WHERE email = ?").bind(email).first();
    if (!row || !(await verifyPassword(pw, row.pw_salt, row.pw_hash))) {
      return securityJson(401, { ok: false, message: "البريد أو كلمة المرور غير صحيحة" });
    }
    const token = await signSession({ uid: row.id }, env.SESSION_SECRET);
    const res = securityJson(200, { ok: true, role: row.role });
    res.headers.append("Set-Cookie", sessionCookie(token));
    return res;
  }

  /* تسجيل صالون جديد — تجربة 14 يوم */
  if (action === "register") {
    if (!(await rateOk(env.KV, ip, "register", 20, 3600))) return securityJson(429, { ok: false, message: "طلبات كثيرة — حاول لاحقًا" });
    const salonName = vInfo(b.salonName, 60), ownerName = vName(b.name), email = vEmail(b.email);
    const pw = vPassword(b.password), phone = vPhoneAny(b.phone), city = vInfo(b.city, 40);
    if (!salonName || !ownerName || !email || !pw || !phone || !city) {
      return securityJson(400, { ok: false, message: "أكمل جميع الحقول بشكل صحيح (كلمة المرور 8 أحرف على الأقل)" });
    }
    if (await env.DB.prepare("SELECT 1 AS x FROM users WHERE email = ?").bind(email).first()) {
      return securityJson(409, { ok: false, message: "هذا البريد مسجل مسبقًا — سجّل الدخول" });
    }
    let slug = vSlug(b.slug) || slugFromName(salonName);
    if (await env.DB.prepare("SELECT 1 AS x FROM tenants WHERE slug = ?").bind(slug).first()) {
      slug = `${slug}-${rndStr(4)}`.slice(0, 25);
    }
    const trialEnd = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    const { salt, hash } = await hashPassword(pw);
    const paymentConfig = JSON.stringify({
      methods: [
        { id: "cash", label: "نقدي في المركز", enabled: true, account: "" },
        { id: "bank", label: "تحويل بنكي", enabled: false, account: "" },
        { id: "wallet", label: "محفظة إلكترونية", enabled: false, account: "" },
        { id: "link", label: "رابط بوابة دفع", enabled: false, account: "" },
      ],
    });
    const tRes = await env.DB.prepare(
      "INSERT INTO tenants (slug, name, city, phone, plan, status, trial_ends_at, payment_config) VALUES (?, ?, ?, ?, 'growth', 'trial', ?, ?)"
    ).bind(slug, salonName, city, phone, trialEnd, paymentConfig).run();
    const tid = tRes.meta.last_row_id;
    const uRes = await env.DB.prepare(
      "INSERT INTO users (tenant_id, email, pw_hash, pw_salt, role, name) VALUES (?, ?, ?, ?, 'salon_owner', ?)"
    ).bind(tid, email, hash, salt, ownerName).run();
    const hours = [];
    for (let d = 0; d <= 6; d++) {
      hours.push(env.DB.prepare("INSERT INTO working_hours (tenant_id, weekday, open_time, close_time, closed) VALUES (?, ?, '10:00', '22:00', ?)").bind(tid, d, d === 5 ? 1 : 0));
    }
    await env.DB.batch(hours);
    const token = await signSession({ uid: uRes.meta.last_row_id }, env.SESSION_SECRET);
    const res = securityJson(200, { ok: true, slug, role: "salon_owner" });
    res.headers.append("Set-Cookie", sessionCookie(token));
    return res;
  }

  /* تغيير كلمة المرور */
  if (action === "password") {
    const me = await getAuth(request, env);
    if (!me) return securityJson(401, { ok: false, message: "سجّل الدخول أولًا" });
    const next = vPassword(b.next);
    if (!next) return securityJson(400, { ok: false, message: "كلمة المرور الجديدة 8 أحرف على الأقل" });
    const row = await env.DB.prepare("SELECT pw_hash, pw_salt FROM users WHERE id = ?").bind(me.id).first();
    if (!row || !(await verifyPassword(String(b.current || ""), row.pw_salt, row.pw_hash))) {
      return securityJson(400, { ok: false, message: "كلمة المرور الحالية غير صحيحة" });
    }
    const { salt, hash } = await hashPassword(next);
    await env.DB.prepare("UPDATE users SET pw_hash = ?, pw_salt = ? WHERE id = ?").bind(hash, salt, me.id).run();
    return securityJson(200, { ok: true, message: "تم تغيير كلمة المرور" });
  }

  return securityJson(404, { ok: false, message: "غير موجود" });
}

/** GET /api/auth — من أنا؟ للزائر يرجع 200 بلا مستخدم (لا خطأ كونسول في الصفحات العامة) */
export async function onRequestGet({ request, env }) {
  const me = await getAuth(request, env);
  if (!me) return securityJson(200, { ok: true, user: null });
  return securityJson(200, {
    ok: true,
    user: {
      id: me.id, email: me.email, role: me.role, name: me.name,
      tenantId: me.tenant_id, tenantSlug: me.tenant_slug, tenantName: me.tenant_name,
      tenantStatus: me.tenant_status, tenantPlan: me.tenant_plan,
    },
  });
}
