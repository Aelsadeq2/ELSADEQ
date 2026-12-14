/* =====================================================================
   salon.js — الصادق: نقاط نهاية داشبورد الصالون (توجيه داخلي)
   /overview  /services  /staff  /hours  /bookings  /clients  /settings
   الصلاحيات: owner كل شيء | reception التشغيل | staff قراءة فقط
   العزل: كل استعلام مربوط بـ tenant_id من الجلسة — لا استثناء
   ===================================================================== */
import {
  securityJson, strictParse, originOk, getAuth, requireTenant,
  vInfo, vName, vPhone, vMoney, vMinutes, vDate, vTime, vSlug, vPhoneAny,
} from "./_lib.js";

const deny = (msg = "غير مصرح") => securityJson(403, { ok: false, message: msg });
const ksaToday = () => new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
const STATUSES = ["pending", "confirmed", "done", "cancelled", "no_show"];
const PAY_STATUSES = ["unpaid", "deposit_paid", "paid"];

function canOperate(role) { return role === "salon_owner" || role === "reception"; }
function canEditCatalog(role) { return role === "salon_owner"; }

async function attachItems(env, rows) {
  if (!rows.length) return rows;
  const ids = rows.map((r) => r.id);
  const ph = ids.map(() => "?").join(",");
  const items = (await env.DB.prepare(`SELECT booking_id, name, price FROM booking_items WHERE booking_id IN (${ph})`).bind(...ids).all()).results || [];
  const map = new Map();
  for (const it of items) {
    if (!map.has(it.booking_id)) map.set(it.booking_id, []);
    map.get(it.booking_id).push({ name: it.name, price: it.price });
  }
  return rows.map((r) => ({ ...r, items: map.get(r.id) || [] }));
}

export async function onRequestGet({ request, env }) { return route(request, env, "GET"); }
export async function onRequestPost({ request, env }) { return route(request, env, "POST"); }
export async function onRequestPut({ request, env }) { return route(request, env, "PUT"); }
export async function onRequestDelete({ request, env }) { return route(request, env, "DELETE"); }

async function route(request, env, method) {
  /* GET قراءة فقط — الكتابة تتطلب أصل الموقع (حماية CSRF) */
  if (request.method !== "GET" && !originOk(request, env)) return securityJson(403, { ok: false, message: "طلب غير مسموح" });
  const me = await getAuth(request, env);
  const t = requireTenant(me);
  if (!t) return securityJson(401, { ok: false, message: "سجّل الدخول بحساب صالون" });
  const role = me.role;
  const tid = me.tenant_id;
  const url = new URL(request.url);
  /* العملية عبر ?op= — التوجيه على المسار المضبوط /api/salon فقط */
  const action = url.searchParams.get("op") || url.pathname.split("/").pop();

  try {
    /* ===== ملخص اليوم ===== */
    if (method === "GET" && action === "overview") {
      const today = ksaToday();
      const weekAgo = new Date(Date.now() + 3 * 3600000 - 7 * 86400000).toISOString().slice(0, 10);
      const bookings = await env.DB.prepare(
        "SELECT id, code, client_name, client_phone, date, time, status, total, payment_method, payment_status FROM bookings WHERE tenant_id = ? AND date >= ? ORDER BY date, time LIMIT 100"
      ).bind(tid, today).all();
      const todayRows = await env.DB.prepare("SELECT COUNT(*) AS n FROM bookings WHERE tenant_id = ? AND date = ?").bind(tid, today).first();
      const pending = (await env.DB.prepare("SELECT COUNT(*) AS n FROM bookings WHERE tenant_id = ? AND status = 'pending'").bind(tid).first());
      const revenue = (await env.DB.prepare("SELECT COALESCE(SUM(total), 0) AS s FROM bookings WHERE tenant_id = ? AND status = 'done' AND date >= ?").bind(tid, weekAgo).first());
      const clients = (await env.DB.prepare("SELECT COUNT(*) AS n FROM clients WHERE tenant_id = ?").bind(tid).first());
      const services = (await env.DB.prepare("SELECT COUNT(*) AS n FROM services WHERE tenant_id = ? AND active = 1").bind(tid).first());
      const staffN = (await env.DB.prepare("SELECT COUNT(*) AS n FROM staff WHERE tenant_id = ? AND active = 1").bind(tid).first());
      const list = await attachItems(env, (bookings.results || []).map((r) => ({ ...r })));
      return securityJson(200, {
        ok: true,
        today: list,
        stats: {
          todayCount: todayRows.n, pendingCount: pending.n, weekRevenue: revenue.s,
          clientsCount: clients.n, servicesCount: services.n, staffCount: staffN.n,
        },
      });
    }

    /* ===== تقارير مجمّعة — رسوم الداشبورد ===== */
    if (method === "GET" && action === "stats") {
      const today = ksaToday();
      const monthStart = today.slice(0, 8) + "01";
      const since56 = new Date(Date.now() + 3 * 3600000 - 56 * 86400000).toISOString().slice(0, 10);
      const since30 = new Date(Date.now() + 3 * 3600000 - 30 * 86400000).toISOString().slice(0, 10);
      const doneRows = (await env.DB.prepare(
        "SELECT date, total FROM bookings WHERE tenant_id = ? AND status = 'done' AND date >= ? LIMIT 2000"
      ).bind(tid, since56).all()).results || [];
      /* سلسلة 8 أسابيع — نلزّم التواريخ يدويًا حتى مع أيام فارغة */
      const weeks = [];
      const base = new Date(Date.now() + 3 * 3600000);
      for (let w = 7; w >= 0; w--) {
        const end = new Date(base.getTime() - w * 7 * 86400000).toISOString().slice(0, 10);
        const start = new Date(base.getTime() - (w * 7 + 7) * 86400000).toISOString().slice(0, 10);
        const sum = doneRows.filter((r) => r.date > start && r.date <= end).reduce((a, r) => a + r.total, 0);
        weeks.push({ label: start.slice(5), sum: Math.round(sum * 100) / 100 });
      }
      const top = (await env.DB.prepare(
        `SELECT bi.name, COUNT(*) AS c, ROUND(SUM(bi.price), 2) AS s
         FROM booking_items bi JOIN bookings b ON b.id = bi.booking_id
         WHERE b.tenant_id = ? AND b.status IN ('done','confirmed','pending')
         GROUP BY bi.name ORDER BY c DESC LIMIT 5`
      ).bind(tid).all()).results || [];
      const dist = (await env.DB.prepare(
        "SELECT status, COUNT(*) AS n FROM bookings WHERE tenant_id = ? AND date >= ? GROUP BY status"
      ).bind(tid, since30).all()).results || [];
      const monthRev = (await env.DB.prepare(
        "SELECT COALESCE(SUM(total), 0) AS s FROM bookings WHERE tenant_id = ? AND status = 'done' AND date >= ?"
      ).bind(tid, monthStart).first());
      const newClients = (await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM clients WHERE tenant_id = ? AND created_at >= ?"
      ).bind(tid, monthStart).first());
      return securityJson(200, {
        ok: true,
        stats: {
          weeks, top: top.map((r) => ({ name: r.name, count: r.c, sum: r.s })),
          dist: dist.map((r) => ({ status: r.status, n: r.n })),
          monthRevenue: monthRev.s, newClients: newClients.n, totalDone: doneRows.length,
        },
      });
    }

    /* ===== بيانات فاتورة ضريبية لحجز ===== */
    if (method === "GET" && action === "invoice") {
      if (!canOperate(role)) return deny();
      const bid = Number(url.searchParams.get("booking_id"));
      if (!Number.isInteger(bid)) return securityJson(400, { ok: false, message: "معرف غير صالح" });
      const b = await env.DB.prepare(
        "SELECT id, code, client_name, client_phone, date, time, total, status, payment_status, payment_method FROM bookings WHERE id = ? AND tenant_id = ?"
      ).bind(bid, tid).first();
      if (!b) return securityJson(404, { ok: false, message: "الحجز غير موجود" });
      const items = (await env.DB.prepare("SELECT name, price FROM booking_items WHERE booking_id = ?").bind(bid).all()).results || [];
      const t = await env.DB.prepare("SELECT name, vat_number, city, phone, slug FROM tenants WHERE id = ?").bind(tid).first();
      return securityJson(200, { ok: true, invoice: { booking: b, items, tenant: t, number: `INV-${b.date.replace(/-/g, "").slice(2)}-${String(bid).padStart(5, "0")}` } });
    }

    /* ===== الخدمات ===== */
    if (action === "services") {
      if (method === "GET") {
        const rows = (await env.DB.prepare("SELECT id, name, price, minutes, active FROM services WHERE tenant_id = ? ORDER BY active DESC, price DESC").bind(tid).all()).results || [];
        return securityJson(200, { ok: true, services: rows });
      }
      if (!canEditCatalog(role)) return deny();
      const b = await strictParse(request, 2048);
      if (method === "POST") {
        const name = vInfo(b.name, 60), price = vMoney(b.price, 1), minutes = vMinutes(b.minutes ?? 60);
        if (!name || !price || !minutes) return securityJson(400, { ok: false, message: "اسم وسعر ومدة صحيحة مطلوبة" });
        const r = await env.DB.prepare("INSERT INTO services (tenant_id, name, price, minutes) VALUES (?, ?, ?, ?)").bind(tid, name, price, minutes).run();
        return securityJson(200, { ok: true, id: r.meta.last_row_id });
      }
      if (method === "PUT") {
        const id = Number(b.id);
        if (!Number.isInteger(id)) return securityJson(400, { ok: false, message: "معرف غير صالح" });
        const name = vInfo(b.name, 60), price = vMoney(b.price, 1), minutes = vMinutes(b.minutes ?? 60);
        const active = b.active === false || b.active === 0 ? 0 : 1;
        if (!name || !price || !minutes) return securityJson(400, { ok: false, message: "بيانات غير صالحة" });
        await env.DB.prepare("UPDATE services SET name = ?, price = ?, minutes = ?, active = ? WHERE id = ? AND tenant_id = ?").bind(name, price, minutes, active, id, tid).run();
        return securityJson(200, { ok: true });
      }
      if (method === "DELETE") {
        const id = Number(b.id);
        if (!Number.isInteger(id)) return securityJson(400, { ok: false, message: "معرف غير صالح" });
        await env.DB.prepare("DELETE FROM services WHERE id = ? AND tenant_id = ?").bind(id, tid).run();
        return securityJson(200, { ok: true });
      }
    }

    /* ===== الموظفون ===== */
    if (action === "staff") {
      if (method === "GET") {
        const rows = (await env.DB.prepare("SELECT id, name, role_title, active FROM staff WHERE tenant_id = ? ORDER BY active DESC, id DESC").bind(tid).all()).results || [];
        return securityJson(200, { ok: true, staff: rows });
      }
      if (!canEditCatalog(role)) return deny();
      const b = await strictParse(request, 2048);
      if (method === "POST") {
        const name = vName(b.name), title = vInfo(b.role_title, 40);
        if (!name) return securityJson(400, { ok: false, message: "اسم الموظف مطلوب" });
        const r = await env.DB.prepare("INSERT INTO staff (tenant_id, name, role_title) VALUES (?, ?, ?)").bind(tid, name, title || "").run();
        return securityJson(200, { ok: true, id: r.meta.last_row_id });
      }
      if (method === "PUT") {
        const id = Number(b.id), name = vName(b.name), title = vInfo(b.role_title, 40);
        const active = b.active === false || b.active === 0 ? 0 : 1;
        if (!Number.isInteger(id) || !name) return securityJson(400, { ok: false, message: "بيانات غير صالحة" });
        await env.DB.prepare("UPDATE staff SET name = ?, role_title = ?, active = ? WHERE id = ? AND tenant_id = ?").bind(name, title || "", active, id, tid).run();
        return securityJson(200, { ok: true });
      }
      if (method === "DELETE") {
        const id = Number(b.id);
        if (!Number.isInteger(id)) return securityJson(400, { ok: false, message: "معرف غير صالح" });
        await env.DB.prepare("DELETE FROM staff WHERE id = ? AND tenant_id = ?").bind(id, tid).run();
        return securityJson(200, { ok: true });
      }
    }

    /* ===== ساعات العمل ===== */
    if (action === "hours") {
      if (method === "GET") {
        const rows = (await env.DB.prepare("SELECT weekday, open_time, close_time, closed FROM working_hours WHERE tenant_id = ? ORDER BY weekday").bind(tid).all()).results || [];
        const hours = [];
        for (let d = 0; d <= 6; d++) {
          const r = rows.find((x) => x.weekday === d);
          hours.push({ weekday: d, open: r ? r.open_time : "10:00", close: r ? r.close_time : "22:00", closed: r ? !!r.closed : d === 5 });
        }
        return securityJson(200, { ok: true, hours });
      }
      if (!canEditCatalog(role)) return deny();
      const b = await strictParse(request, 4096);
      if (method === "PUT") {
        const list = Array.isArray(b.hours) ? b.hours : [];
        const stmts = [];
        for (const h of list) {
          const wd = Number(h.weekday), open = vTime(h.open), close = vTime(h.close), closed = h.closed ? 1 : 0;
          if (!Number.isInteger(wd) || wd < 0 || wd > 6 || !open || !close || close <= open) {
            return securityJson(400, { ok: false, message: "ساعات غير صالحة — تأكدي أن وقت الإغلاق بعد الافتتاح" });
          }
          stmts.push(env.DB.prepare(
            "INSERT INTO working_hours (tenant_id, weekday, open_time, close_time, closed) VALUES (?, ?, ?, ?, ?) ON CONFLICT (tenant_id, weekday) DO UPDATE SET open_time = excluded.open_time, close_time = excluded.close_time, closed = excluded.closed"
          ).bind(tid, wd, open, close, closed));
        }
        if (stmts.length) await env.DB.batch(stmts);
        return securityJson(200, { ok: true });
      }
    }

    /* ===== الحجوزات ===== */
    if (action === "bookings") {
      if (method === "GET") {
        if (!canOperate(role)) return deny();
        const date = vDate(url.searchParams.get("date")) || ksaToday();
        const rows = (await env.DB.prepare(
          "SELECT id, code, client_name, client_phone, date, time, status, total, payment_method, payment_status, notes FROM bookings WHERE tenant_id = ? AND date = ? ORDER BY time LIMIT 200"
        ).bind(tid, date).all()).results || [];
        return securityJson(200, { ok: true, bookings: await attachItems(env, rows) });
      }
      if (method === "PUT") {
        if (!canOperate(role)) return deny();
        const b = await strictParse(request, 2048);
        const id = Number(b.id);
        if (!Number.isInteger(id)) return securityJson(400, { ok: false, message: "معرف غير صالح" });
        const sets = [], vals = [];
        if (b.status !== undefined) {
          if (!STATUSES.includes(b.status)) return securityJson(400, { ok: false, message: "حالة غير صالحة" });
          sets.push("status = ?"); vals.push(b.status);
        }
        if (b.payment_status !== undefined) {
          if (!PAY_STATUSES.includes(b.payment_status)) return securityJson(400, { ok: false, message: "حالة دفع غير صالحة" });
          sets.push("payment_status = ?"); vals.push(b.payment_status);
        }
        if (b.notes !== undefined) {
          const notes = vInfo(b.notes, 200);
          if (notes === null) return securityJson(400, { ok: false, message: "ملاحظة طويلة جدًا" });
          sets.push("notes = ?"); vals.push(notes || "");
        }
        if (b.staff_id !== undefined) {
          const sid = b.staff_id === null ? null : Number(b.staff_id);
          if (sid !== null && !Number.isInteger(sid)) return securityJson(400, { ok: false, message: "موظف غير صالح" });
          if (sid !== null) {
            const s = await env.DB.prepare("SELECT 1 AS x FROM staff WHERE id = ? AND tenant_id = ?").bind(sid, tid).first();
            if (!s) return securityJson(400, { ok: false, message: "موظف غير موجود" });
          }
          sets.push("staff_id = ?"); vals.push(sid);
        }
        if (!sets.length) return securityJson(400, { ok: false, message: "لا يوجد تغيير" });
        vals.push(id, tid);
        await env.DB.prepare(`UPDATE bookings SET ${sets.join(", ")} WHERE id = ? AND tenant_id = ?`).bind(...vals).run();
        return securityJson(200, { ok: true });
      }
    }

    /* ===== العملاء ===== */
    if (action === "clients") {
      if (method === "GET") {
        if (!canOperate(role)) return deny();
        const q = String(url.searchParams.get("q") || "").trim().slice(0, 40);
        let rows;
        if (q) {
          rows = (await env.DB.prepare("SELECT id, name, phone, notes, created_at FROM clients WHERE tenant_id = ? AND (name LIKE ? OR phone LIKE ?) ORDER BY id DESC LIMIT 100").bind(tid, `%${q}%`, `%${q}%`).all()).results || [];
        } else {
          rows = (await env.DB.prepare("SELECT id, name, phone, notes, created_at FROM clients WHERE tenant_id = ? ORDER BY id DESC LIMIT 100").bind(tid).all()).results || [];
        }
        return securityJson(200, { ok: true, clients: rows });
      }
      if (!canOperate(role)) return deny();
      const b = await strictParse(request, 2048);
      if (method === "POST") {
        const name = vName(b.name), phone = vPhone(b.phone), notes = vInfo(b.notes, 200);
        if (!name || !phone) return securityJson(400, { ok: false, message: "اسم وجوال سعودي (05…) مطلوبان" });
        const exists = await env.DB.prepare("SELECT 1 AS x FROM clients WHERE tenant_id = ? AND phone = ?").bind(tid, phone).first();
        if (exists) return securityJson(409, { ok: false, message: "الجوال مسجل مسبقًا لهذا الصالون" });
        const r = await env.DB.prepare("INSERT INTO clients (tenant_id, name, phone, notes) VALUES (?, ?, ?, ?)").bind(tid, name, phone, notes || "").run();
        return securityJson(200, { ok: true, id: r.meta.last_row_id });
      }
      if (method === "PUT") {
        const id = Number(b.id), name = vName(b.name), notes = vInfo(b.notes, 200);
        if (!Number.isInteger(id) || !name) return securityJson(400, { ok: false, message: "بيانات غير صالحة" });
        await env.DB.prepare("UPDATE clients SET name = ?, notes = ? WHERE id = ? AND tenant_id = ?").bind(name, notes || "", id, tid).run();
        return securityJson(200, { ok: true });
      }
      if (method === "DELETE") {
        const id = Number(b.id);
        if (!Number.isInteger(id)) return securityJson(400, { ok: false, message: "معرف غير صالح" });
        await env.DB.prepare("DELETE FROM clients WHERE id = ? AND tenant_id = ?").bind(id, tid).run();
        return securityJson(200, { ok: true });
      }
    }

    /* ===== إعدادات الصالون ===== */
    if (action === "settings") {
      if (method === "GET") {
        const row = await env.DB.prepare(
          "SELECT slug, name, city, phone, whatsapp_number, whatsapp_apikey, whatsapp_provider, vat_number, plan, status, trial_ends_at, payment_config FROM tenants WHERE id = ?"
        ).bind(tid).first();
        if (!row) return securityJson(404, { ok: false, message: "الصالون غير موجود" });
        let pc = {};
        try { pc = JSON.parse(row.payment_config || "{}"); } catch {}
        const billing = await env.DB.prepare("SELECT key, value FROM platform_settings WHERE key IN ('vodafone_cash','payment_instructions')").all();
        const bmap = Object.fromEntries((billing.results || []).map((r) => [r.key, r.value]));
        const daysLeft = row.trial_ends_at ? Math.max(0, Math.ceil((new Date(`${row.trial_ends_at}T23:59:59Z`) - Date.now()) / 86400000)) : 0;
        return securityJson(200, {
          ok: true,
          settings: {
            slug: row.slug, name: row.name, city: row.city, phone: row.phone,
            whatsapp: row.whatsapp_number || "", plan: row.plan, status: row.status,
            trialEnds: row.trial_ends_at || "", trialDaysLeft: daysLeft,
            trialExpired: row.status === "trial" && !!row.trial_ends_at && row.trial_ends_at < ksaToday(),
            vatNumber: row.vat_number || "",
            whatsappApikey: row.whatsapp_apikey || "", whatsappProvider: row.whatsapp_provider || "",
            paymentConfig: pc,
            billing: { vodafone: bmap.vodafone_cash || "", instructions: bmap.payment_instructions || "" },
          },
        });
      }
      if (method === "PUT") {
        if (!canEditCatalog(role)) return deny();
        const b = await strictParse(request, 4096);
        const cur = await env.DB.prepare("SELECT slug FROM tenants WHERE id = ?").bind(tid).first();
        if (!cur) return securityJson(404, { ok: false, message: "الصالون غير موجود" });

        const sets = [], vals = [];
        if (b.name !== undefined) {
          const name = vInfo(b.name, 60);
          if (!name) return securityJson(400, { ok: false, message: "اسم الصالون غير صالح" });
          sets.push("name = ?"); vals.push(name);
        }
        if (b.city !== undefined) {
          const city = vInfo(b.city, 40);
          if (city === null) return securityJson(400, { ok: false, message: "المدينة غير صالحة" });
          sets.push("city = ?"); vals.push(city);
        }
        if (b.phone !== undefined) {
          const phone = vPhoneAny(b.phone);
          if (!phone) return securityJson(400, { ok: false, message: "جوال غير صالح" });
          sets.push("phone = ?"); vals.push(phone);
        }
        if (b.whatsapp !== undefined) {
          const wa = vPhoneAny(b.whatsapp) || "";
          if (b.whatsapp && !wa) return securityJson(400, { ok: false, message: "رقم واتساب غير صالح" });
          sets.push("whatsapp_number = ?"); vals.push(wa);
        }
        if (b.slug !== undefined && b.slug !== cur.slug) {
          const slug = vSlug(b.slug);
          if (!slug) return securityJson(400, { ok: false, message: "الرابط: حروف إنجليزية صغيرة وأرقام وشرطات (3-20)" });
          if (await env.DB.prepare("SELECT 1 AS x FROM tenants WHERE slug = ? AND id != ?").bind(slug, tid).first()) {
            return securityJson(409, { ok: false, message: "هذا الرابط مستخدم — اختاري غيره" });
          }
          sets.push("slug = ?"); vals.push(slug);
        }
        if (b.paymentConfig !== undefined) {
          const pc = b.paymentConfig || {};
          const methods = Array.isArray(pc.methods) ? pc.methods.slice(0, 8) : [];
          const clean = [];
          for (const m of methods) {
            const id = typeof m.id === "string" && /^[a-z0-9]{2,10}$/.test(m.id) ? m.id : null;
            const label = vInfo(m.label, 40), account = vInfo(m.account, 120);
            if (!id || !label) return securityJson(400, { ok: false, message: "وسيلة دفع غير صالحة" });
            clean.push({ id, label, enabled: !!m.enabled, account: account || "" });
          }
          sets.push("payment_config = ?"); vals.push(JSON.stringify({ methods: clean }));
        }
        if (b.vatNumber !== undefined) {
          const vat = String(b.vatNumber || "").trim();
          if (vat && !/^\d{15}$/.test(vat)) return securityJson(400, { ok: false, message: "الرقم الضريبي سعودي من 15 رقمًا" });
          sets.push("vat_number = ?"); vals.push(vat);
        }
        if (b.whatsappApikey !== undefined) {
          const key = String(b.whatsappApikey || "").trim();
          if (key && !/^[A-Za-z0-9_-]{20,60}$/.test(key)) return securityJson(400, { ok: false, message: "مفتاح CallMeBot غير صالح" });
          sets.push("whatsapp_apikey = ?"); vals.push(key);
        }
        if (b.whatsappProvider !== undefined) {
          const p = b.whatsappProvider === "callmebot" ? "callmebot" : "";
          sets.push("whatsapp_provider = ?"); vals.push(p);
        }
        if (!sets.length) return securityJson(400, { ok: false, message: "لا يوجد تغيير" });
        vals.push(tid);
        await env.DB.prepare(`UPDATE tenants SET ${sets.join(", ")} WHERE id = ?`).bind(...vals).run();
        return securityJson(200, { ok: true });
      }
    }

    /* ===== اختبار واتساب — إرسال رسالة تجريبية للصالون عبر CallMeBot ===== */
    if (method === "POST" && action === "whatsapp-test") {
      if (!canEditCatalog(role)) return deny();
      const t = await env.DB.prepare("SELECT name, whatsapp_number, whatsapp_apikey, whatsapp_provider FROM tenants WHERE id = ?").bind(tid).first();
      if (!t || t.whatsapp_provider !== "callmebot" || !t.whatsapp_apikey) {
        return securityJson(400, { ok: false, message: "فعّلي الربط أولًا: احفظي المفتاح واختاري CallMeBot" });
      }
      const digits = String(t.whatsapp_number || "").replace(/\D/g, "");
      const intl = digits.startsWith("0") ? "966" + digits.slice(1) : digits;
      if (intl.length < 10) return securityJson(400, { ok: false, message: "رقم واتساب الصالون غير مضبوط في الإعدادات" });
      const text = encodeURIComponent(`✅ الصادق: الربط تم بنجاح!\nسوصلك هنا تنبيه كل حجز جديد في ${t.name}.`);
      let resp;
      try {
        resp = await fetch(`https://api.callmebot.com/whatsapp.php?phone=${intl}&text=${text}&apikey=${encodeURIComponent(t.whatsapp_apikey)}`, { signal: AbortSignal.timeout(15000) });
      } catch {
        return securityJson(502, { ok: false, message: "تعذر الوصول لخدمة CallMeBot — تأكدي من المفتاح لاحقًا" });
      }
      if (!resp.ok) return securityJson(502, { ok: false, message: `CallMeBot رفض الطلب (${resp.status}) — راجعي المفتاح` });
      return securityJson(200, { ok: true, message: "أُرسلت رسالة تجريبية — افحصي واتساب الصالون" });
    }

    return securityJson(404, { ok: false, message: "غير موجود" });
  } catch (e) {
    if (String(e).includes("BAD_BODY")) return securityJson(400, { ok: false, message: "بيانات غير صالحة" });
    if (String(e).includes("UNIQUE constraint")) return securityJson(409, { ok: false, message: "قيمة مكررة" });
    return securityJson(500, { ok: false, message: "خطأ غير متوقع" });
  }
}
