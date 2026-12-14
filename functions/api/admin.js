/* =====================================================================
   admin.js — الصادق: لوحة مالك المنصة (المشرف العام)
   /bootstrap    إنشاء أول مشرف بمفتاح إعداد سري (مرة واحدة)
   /tenants      قائمة الصالونات
   /subscription تفعيل/تجديد اشتراك
   /tenant-status تعليق/تفعيل صالون
   /waitlist     قائمة الانتظار
   /settings     إعدادات المنصة (فودافون كاش…)
   ===================================================================== */
import {
  securityJson, strictParse, rateOk,
  vEmail, vPassword, vName, vPhoneAny, vInfo, vSlug,
  hashPassword, verifyPassword, signSession, sessionCookie, getAuth,
} from "./_lib.js";

const PLANS = { basic: 149, growth: 249, pro: 449 };
const T_STATUSES = ["trial", "active", "suspended", "cancelled"];

export async function onRequestPost({ request, env }) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  /* العملية عبر ?op= — التوجيه على المسار المضبوط /api/admin فقط */
  const action = new URL(request.url).searchParams.get("op") || new URL(request.url).pathname.split("/").pop();
  if (!(await rateOk(env.KV, ip, "admin", 20))) return securityJson(429, { ok: false, message: "طلبات كثيرة" });

  /* إنشاء أول مشرف — لا جلسة ولا Origin، لكن يتطلب المفتاح السري وأن يسبق الجميع */
  if (action === "bootstrap") {
    if (!env.ADMIN_SETUP_KEY) return securityJson(503, { ok: false, message: "مفتاح الإعداد غير مضبوط" });
    let b;
    try { b = await strictParse(request, 1024); } catch { return securityJson(400, { ok: false, message: "بيانات غير صالحة" }); }
    if (String(b.key || "") !== String(env.ADMIN_SETUP_KEY)) return securityJson(403, { ok: false, message: "مفتاح خاطئ" });
    if (await env.DB.prepare("SELECT 1 AS x FROM users WHERE role = 'superadmin' LIMIT 1").first()) {
      return securityJson(409, { ok: false, message: "المشرف موجود مسبقًا" });
    }
    const email = vEmail(b.email), pw = vPassword(b.password), name = vName(b.name);
    if (!email || !pw || !name) return securityJson(400, { ok: false, message: "بيانات غير صالحة" });
    const { salt, hash } = await hashPassword(pw);
    const r = await env.DB.prepare("INSERT INTO users (email, pw_hash, pw_salt, role, name) VALUES (?, ?, ?, 'superadmin', ?)").bind(email, hash, salt, name).run();
    const token = await signSession({ uid: r.meta.last_row_id }, env.SESSION_SECRET);
    const res = securityJson(200, { ok: true, message: "تم إنشاء المشرف" });
    res.headers.append("Set-Cookie", sessionCookie(token));
    return res;
  }

  /* ما عدا bootstrap يتطلب جلسة مشرف */
  const me = await getAuth(request, env);
  if (!me || me.role !== "superadmin") return securityJson(403, { ok: false, message: "للمشرف العام فقط" });

  let b;
  try { b = await strictParse(request, 2048); } catch { return securityJson(400, { ok: false, message: "بيانات غير صالحة" }); }

  if (action === "subscription") {
    const tid = Number(b.tenant_id), months = Number(b.months);
    const plan = String(b.plan || "");
    if (!Number.isInteger(tid) || !PLANS[plan] || !Number.isInteger(months) || months < 1 || months > 24) {
      return securityJson(400, { ok: false, message: "بيانات غير صالحة" });
    }
    const t = await env.DB.prepare("SELECT id FROM tenants WHERE id = ?").bind(tid).first();
    if (!t) return securityJson(404, { ok: false, message: "الصالون غير موجود" });
    const last = await env.DB.prepare("SELECT MAX(expires_at) AS e FROM subscriptions WHERE tenant_id = ? AND status = 'active'").bind(tid).first();
    const base = last && last.e && last.e > ksaToday() ? last.e : ksaToday();
    const expires = new Date(new Date(`${base}T12:00:00Z`).getTime() + months * 31 * 86400000).toISOString().slice(0, 10);
    await env.DB.batch([
      env.DB.prepare("INSERT INTO subscriptions (tenant_id, plan, amount, months, expires_at) VALUES (?, ?, ?, ?, ?)").bind(tid, plan, PLANS[plan], months, expires),
      env.DB.prepare("UPDATE tenants SET plan = ?, status = 'active' WHERE id = ?").bind(plan, tid),
    ]);
    return securityJson(200, { ok: true, expires });
  }

  if (action === "tenant-status") {
    const tid = Number(b.tenant_id), status = String(b.status || "");
    if (!Number.isInteger(tid) || !T_STATUSES.includes(status)) return securityJson(400, { ok: false, message: "بيانات غير صالحة" });
    await env.DB.prepare("UPDATE tenants SET status = ? WHERE id = ?").bind(status, tid).run();
    return securityJson(200, { ok: true });
  }

  if (action === "settings") {
    if (b.vodafone !== undefined) {
      const v = vPhoneAny(b.vodafone) || "";
      if (b.vodafone && !v) return securityJson(400, { ok: false, message: "رقم فودافون كاش غير صالح" });
      await env.DB.prepare("INSERT INTO platform_settings (key, value) VALUES ('vodafone_cash', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").bind(v).run();
    }
    if (b.instructions !== undefined) {
      const ins = vInfo(b.instructions, 300);
      if (ins === null) return securityJson(400, { ok: false, message: "نص طويل جدًا" });
      await env.DB.prepare("INSERT INTO platform_settings (key, value) VALUES ('payment_instructions', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").bind(ins || "").run();
    }
    return securityJson(200, { ok: true });
  }

  return securityJson(404, { ok: false, message: "غير موجود" });
}

export async function onRequestGet({ request, env }) {
  const me = await getAuth(request, env);
  if (!me || me.role !== "superadmin") return securityJson(403, { ok: false, message: "للمشرف العام فقط" });
  const u = new URL(request.url);
  const action = u.searchParams.get("op") || u.pathname.split("/").pop();

  if (action === "tenants") {
    const rows = (await env.DB.prepare(
      `SELECT t.id, t.slug, t.name, t.city, t.phone, t.plan, t.status, t.trial_ends_at, t.created_at,
              u.email AS owner_email,
              (SELECT COUNT(*) FROM bookings b WHERE b.tenant_id = t.id) AS bookings_count,
              (SELECT COUNT(*) FROM clients c WHERE c.tenant_id = t.id) AS clients_count,
              (SELECT MAX(expires_at) FROM subscriptions s WHERE s.tenant_id = t.id AND s.status = 'active') AS active_until
       FROM tenants t LEFT JOIN users u ON u.tenant_id = t.id AND u.role = 'salon_owner'
       ORDER BY t.id DESC LIMIT 200`
    ).all()).results || [];
    return securityJson(200, { ok: true, tenants: rows });
  }

  if (action === "waitlist") {
    const rows = (await env.DB.prepare("SELECT id, name, phone, city, business_type, created_at FROM waitlist ORDER BY id DESC LIMIT 200").all()).results || [];
    return securityJson(200, { ok: true, waitlist: rows });
  }

  if (action === "settings") {
    const rows = (await env.DB.prepare("SELECT key, value FROM platform_settings").all()).results || [];
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return securityJson(200, { ok: true, settings: { vodafone: map.vodafone_cash || "", instructions: map.payment_instructions || "" } });
  }

  return securityJson(404, { ok: false, message: "غير موجود" });
}

const ksaToday = () => new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
