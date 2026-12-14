/* =====================================================================
   waitlist.js — الصادق: قائمة انتظار المهتمين من صفحة الهبوط (عام)
   ===================================================================== */
import { securityJson, strictParse, originOk, rateOk, vName, vPhoneAny, vInfo } from "./_lib.js";

export async function onRequestPost({ request, env }) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  if (!originOk(request, env)) return securityJson(403, { ok: false, message: "طلب غير مسموح" });
  if (!(await rateOk(env.KV, ip, "waitlist", 10))) return securityJson(429, { ok: false, message: "طلبات كثيرة — حاول لاحقًا" });

  let b;
  try { b = await strictParse(request, 1024); } catch { return securityJson(400, { ok: false, message: "بيانات غير صالحة" }); }

  const name = vName(b.name), phone = vPhoneAny(b.phone), city = vInfo(b.city, 40), type = vInfo(b.businessType, 60);
  if (!name || !phone) return securityJson(400, { ok: false, message: "الاسم ورقم الجوال مطلوبان" });

  await env.DB.prepare("INSERT INTO waitlist (name, phone, city, business_type) VALUES (?, ?, ?, ?)")
    .bind(name, phone, city || "", type || "").run();
  return securityJson(200, { ok: true, message: "تم تسجيلك — سنتواصل معك فور فتح التسجيل 🌟" });
}

export async function onRequestGet() {
  return securityJson(405, { ok: false, message: "غير مسموح" });
}
