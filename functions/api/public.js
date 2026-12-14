/* =====================================================================
   public.js — الصادق: الواجهة العامة
   GET  ?slug=… → بيانات الصالون + الخدمات + ساعات العمل
   POST         → إنشاء حجز جديد من ويدجت الحجز (/b/:slug)
   ===================================================================== */
import { securityJson, strictParse, originOk, rateOk, vName, vPhone, vInfo, vDate, vTime } from "./_lib.js";

/** تاريخ اليوم بتوقيت السعودية */
const ksaToday = () => new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const slug = String(url.searchParams.get("slug") || "");
  if (!/^[a-z0-9-]{3,25}$/.test(slug)) return securityJson(400, { ok: false, message: "رابط غير صالح" });

  const t = await env.DB.prepare(
    "SELECT id, slug, name, city, payment_config, status, trial_ends_at FROM tenants WHERE slug = ? AND status IN ('trial','active')"
  ).bind(slug).first();
  if (!t) return securityJson(404, { ok: false, message: "الصالون غير متاح" });
  /* قفل التجربة المنتهية */
  if (t.status === "trial" && t.trial_ends_at && t.trial_ends_at < ksaToday()) {
    return securityJson(423, { ok: false, message: "انتهت فترة التجربة المجانية لهذا الصالون — التواصل مع إدارة المنصة للتفعيل" });
  }

  const services = (await env.DB.prepare("SELECT id, name, price, minutes FROM services WHERE tenant_id = ? AND active = 1 ORDER BY price DESC").bind(t.id).all()).results || [];
  const hours = (await env.DB.prepare("SELECT weekday, open_time, close_time, closed FROM working_hours WHERE tenant_id = ?").bind(t.id).all()).results || [];
  let paymentMethods = [];
  try { paymentMethods = (JSON.parse(t.payment_config || "{}").methods || []).filter((m) => m && m.enabled && m.label); } catch {}

  return securityJson(200, {
    ok: true,
    salon: { slug: t.slug, name: t.name, city: t.city },
    services: services.map((s) => ({ id: s.id, name: s.name, price: s.price, minutes: s.minutes })),
    hours: hours.map((h) => ({ weekday: h.weekday, open: h.open_time, close: h.close_time, closed: !!h.closed })),
    paymentMethods: paymentMethods.map((m) => ({ label: m.label, account: m.account || "" })),
  });
}

export async function onRequestPost({ request, env, ctx }) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  if (!originOk(request, env)) return securityJson(403, { ok: false, message: "طلب غير مسموح" });
  if (!(await rateOk(env.KV, ip, "booking", 12))) return securityJson(429, { ok: false, message: "طلبات كثيرة — حاول لاحقًا" });

  let b;
  try { b = await strictParse(request, 2048); } catch { return securityJson(400, { ok: false, message: "بيانات غير صالحة" }); }

  const slug = String(b.slug || "");
  if (!/^[a-z0-9-]{3,25}$/.test(slug)) return securityJson(400, { ok: false, message: "رابط غير صالح" });
  const name = vName(b.name, 60), phone = vPhone(b.phone), date = vDate(b.date), time = vTime(b.time);
  const notes = vInfo(b.notes, 200), paymentMethod = vInfo(b.payment_method, 40);
  const ids = Array.isArray(b.service_ids) ? [...new Set(b.service_ids.map(Number).filter(Number.isInteger))].slice(0, 10) : [];
  if (!name || !phone || !date || !time || ids.length === 0) {
    return securityJson(400, { ok: false, message: "أكمل البيانات واختاري خدمة واحدة على الأقل" });
  }

  const t = await env.DB.prepare(
    "SELECT id, name, status, trial_ends_at, whatsapp_number, whatsapp_apikey, whatsapp_provider FROM tenants WHERE slug = ? AND status IN ('trial','active')"
  ).bind(slug).first();
  if (!t) return securityJson(404, { ok: false, message: "الصالون غير متاح" });
  if (t.status === "trial" && t.trial_ends_at && t.trial_ends_at < ksaToday()) {
    return securityJson(423, { ok: false, message: "انتهت فترة التجربة المجانية لهذا الصالون" });
  }

  /* التاريخ: من اليوم وحتى 60 يومًا */
  const today = ksaToday();
  if (date < today || date > new Date(Date.now() + 63 * 86400000).toISOString().slice(0, 10)) {
    return securityJson(400, { ok: false, message: "التاريخ غير متاح" });
  }
  /* الوقت داخل ساعات العمل وليس يوم مغلق */
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const h = await env.DB.prepare("SELECT open_time, close_time, closed FROM working_hours WHERE tenant_id = ? AND weekday = ?").bind(t.id, weekday).first();
  if (!h || h.closed || time < h.open_time || time >= h.close_time) {
    return securityJson(400, { ok: false, message: "الوقت المختار خارج ساعات العمل" });
  }
  if (date === today && time <= new Date(Date.now() + 3 * 3600000).toISOString().slice(11, 16)) {
    return securityJson(400, { ok: false, message: "لا يمكن الحجز في وقت مضى — اختاري وقتًا لاحقًا" });
  }

  /* الخدمات من قائمة الصالون الرسمية — المتصفح لا يُصدق في السعر */
  const ph = ids.map(() => "?").join(",");
  const services = (await env.DB.prepare(`SELECT id, name, price FROM services WHERE tenant_id = ? AND active = 1 AND id IN (${ph})`).bind(t.id, ...ids).all()).results || [];
  if (services.length !== ids.length) return securityJson(400, { ok: false, message: "خدمة من الاختيار غير متاحة" });
  const total = Math.round(services.reduce((a, s) => a + s.price, 0) * 100) / 100;

  /* العميل: إنشاء أو ربط بالجوال */
  await env.DB.prepare("INSERT INTO clients (tenant_id, name, phone) VALUES (?, ?, ?) ON CONFLICT (tenant_id, phone) DO NOTHING").bind(t.id, name, phone).run();
  const client = await env.DB.prepare("SELECT id FROM clients WHERE tenant_id = ? AND phone = ?").bind(t.id, phone).first();

  /* كود الحجز ESQ-XXXXXX */
  let code = null;
  for (let i = 0; i < 4 && !code; i++) {
    const candidate = "ESQ-" + String(Math.floor(100000 + Math.random() * 900000));
    const taken = await env.DB.prepare("SELECT 1 AS x FROM bookings WHERE code = ?").bind(candidate).first();
    if (!taken) code = candidate;
  }
  if (!code) return securityJson(500, { ok: false, message: "تعذر إنشاء الكود — حاول مرة أخرى" });

  const bRes = await env.DB.prepare(
    "INSERT INTO bookings (tenant_id, code, client_id, client_name, client_phone, date, time, status, total, payment_method, notes) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)"
  ).bind(t.id, code, client ? client.id : null, name, phone, date, time, total, paymentMethod || "", notes || "").run();

  await env.DB.batch(services.map((s) =>
    env.DB.prepare("INSERT INTO booking_items (booking_id, service_id, name, price) VALUES (?, ?, ?, ?)").bind(bRes.meta.last_row_id, s.id, s.name, s.price)
  ));

  /* تنبيه واتساب فوري للصالون عبر CallMeBot — مجانًا وبلا تعطيل الحجز لو فشلت الخدمة */
  if (t.whatsapp_provider === "callmebot" && t.whatsapp_apikey) {
    const digits = String(t.whatsapp_number || "").replace(/\D/g, "");
    const intl = digits.startsWith("0") ? "966" + digits.slice(1) : digits;
    if (intl.length >= 10) {
      const msg = encodeURIComponent(
        `🔔 حجز جديد في ${t.name}\nكود: ${code}\n${name} — ${phone}\n${date} الساعة ${time}\n${services.map((s) => s.name).join(" + ")} = ${total} ر.س\nبانتظار تأكيدكم من الداشبورد`
      );
      const alert = fetch(
        `https://api.callmebot.com/whatsapp.php?phone=${intl}&text=${msg}&apikey=${encodeURIComponent(t.whatsapp_apikey)}`,
        { signal: AbortSignal.timeout(12000) }
      ).then((r) => r.text()).catch(() => "");
      if (ctx && ctx.waitUntil) ctx.waitUntil(alert); else alert();
    }
  }

  return securityJson(200, { ok: true, code, total });
}
