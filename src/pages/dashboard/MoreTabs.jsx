/* =====================================================================
   MoreTabs.jsx v2 — الخدمات، الموظفات، الساعات، العميلات، الإعدادات+
   الإعدادات: بيانات + رقم ضريبي ZATCA + وسائل دفع مجانية + معالج واتساب + فوترة
   ===================================================================== */
import React, { useCallback, useEffect, useState } from "react";
import { api, SAR } from "../../lib/api.js";
import { Field, WD, useToast } from "../../ui.jsx";

/* ---------- الخدمات ---------- */
export function ServicesTab({ canEdit }) {
  const [rows, setRows] = useState(null);
  const [form, setForm] = useState({ name: "", price: "", minutes: 60 });
  const [err, setErr] = useState(null);
  const toast = useToast();
  const load = useCallback(() => {
    api("/api/salon?op=services").then((j) => setRows(j.services)).catch(() => setRows([]));
  }, []);
  useEffect(() => { load(); }, [load]);

  const add = async (e) => {
    e.preventDefault();
    setErr(null);
    try {
      await api("/api/salon?op=services", { method: "POST", body: { name: form.name, price: Number(form.price), minutes: Number(form.minutes) } });
      setForm({ name: "", price: "", minutes: 60 });
      toast("تمت إضافة الخدمة");
      load();
    } catch (x) { setErr(x.message); }
  };
  const toggle = async (s) => {
    try {
      await api("/api/salon?op=services", { method: "PUT", body: { id: s.id, name: s.name, price: s.price, minutes: s.minutes, active: !s.active } });
      load();
    } catch (x) { toast(x.message, "err"); }
  };
  const del = async (s) => {
    if (!confirm(`حذف «${s.name}» نهائيًا؟`)) return;
    try { await api("/api/salon?op=services", { method: "DELETE", body: { id: s.id } }); toast("تم الحذف"); load(); } catch (x) { toast(x.message, "err"); }
  };

  return (
    <div className="grid2">
      <div>
        <h2 style={{ fontSize: "1rem", color: "#0A3D33", marginBottom: 12 }}>قائمة الخدمات</h2>
        {rows === null ? <div className="skel" style={{ height: 120 }} /> : null}
        {rows ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>الخدمة</th><th>السعر</th><th>المدة</th><th>الحالة</th>{canEdit ? <th></th> : null}</tr></thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id} style={{ opacity: s.active ? 1 : 0.5 }}>
                    <td><b>{s.name}</b></td>
                    <td>{SAR(s.price)}</td>
                    <td>{s.minutes} د</td>
                    <td>{s.active ? <span className="bdg confirmed">نشطة</span> : <span className="bdg unpaid">موقوفة</span>}</td>
                    {canEdit ? (
                      <td>
                        <div className="row-actions">
                          <button className="btn btn-ghost btn-sm" onClick={() => toggle(s)}>{s.active ? "إيقاف" : "تشغيل"}</button>
                          <button className="btn btn-danger btn-sm" onClick={() => del(s)}>حذف</button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
                {rows.length === 0 ? <tr><td colSpan={5}>لا توجد خدمات — أضيفي أول خدمة.</td></tr> : null}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
      {canEdit ? (
        <div className="card" style={{ height: "fit-content" }}>
          <h2 style={{ fontSize: "1rem", color: "#0A3D33", marginBottom: 12 }}>إضافة خدمة</h2>
          <form onSubmit={add}>
            <Field label="اسم الخدمة">
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="مثال: قص وتصفيف" required maxLength={60} />
            </Field>
            <Field label="السعر (ر.س)">
              <input type="number" min="1" step="0.5" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
            </Field>
            <Field label="المدة (دقيقة)">
              <input type="number" min="5" step="5" value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })} required />
            </Field>
            {err ? <p className="err">{err}</p> : null}
            <button className="btn" style={{ width: "100%" }}>إضافة</button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

/* ---------- الموظفات ---------- */
export function StaffTab({ canEdit }) {
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [form, setForm] = useState({ name: "", role_title: "" });
  const load = useCallback(() => {
    api("/api/salon?op=staff").then((j) => setRows(j.staff)).catch(() => setRows([]));
  }, []);
  useEffect(() => { load(); }, [load]);

  if (!canEdit) {
    return (
      <div className="table-wrap">
        <table>
          <thead><tr><th>الاسم</th><th>المسمى</th><th>الحالة</th></tr></thead>
          <tbody>
            {(rows || []).map((s) => (
              <tr key={s.id}><td><b>{s.name}</b></td><td>{s.role_title || "—"}</td><td>{s.active ? "نشطة" : "موقوفة"}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  const add = async (e) => {
    e.preventDefault();
    try {
      await api("/api/salon?op=staff", { method: "POST", body: form });
      setForm({ name: "", role_title: "" });
      toast("تمت إضافة الموظفة");
      load();
    } catch (x) { toast(x.message, "err"); }
  };
  const del = async (s) => {
    if (!confirm(`حذف «${s.name}»؟`)) return;
    try { await api("/api/salon?op=staff", { method: "DELETE", body: { id: s.id } }); load(); } catch (x) { toast(x.message, "err"); }
  };
  return (
    <div className="grid2">
      <div className="table-wrap">
        <table>
          <thead><tr><th>الاسم</th><th>المسمى</th><th>الحالة</th><th></th></tr></thead>
          <tbody>
            {(rows || []).map((s) => (
              <tr key={s.id}>
                <td><b>{s.name}</b></td>
                <td>{s.role_title || "—"}</td>
                <td>{s.active ? "نشطة" : "موقوفة"}</td>
                <td><button className="btn btn-danger btn-sm" onClick={() => del(s)}>حذف</button></td>
              </tr>
            ))}
            {rows && rows.length === 0 ? <tr><td colSpan={4}>أضيفي موظفات الصالون.</td></tr> : null}
          </tbody>
        </table>
      </div>
      <div className="card" style={{ height: "fit-content" }}>
        <h2 style={{ fontSize: "1rem", color: "#0A3D33", marginBottom: 12 }}>إضافة موظفة</h2>
        <form onSubmit={add}>
          <Field label="الاسم">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={60} />
          </Field>
          <Field label="المسمى (اختياري)">
            <input value={form.role_title} onChange={(e) => setForm({ ...form, role_title: e.target.value })} placeholder="خبيرة مكياج" maxLength={40} />
          </Field>
          <button className="btn" style={{ width: "100%" }}>إضافة</button>
        </form>
      </div>
    </div>
  );
}

/* ---------- ساعات العمل ---------- */
export function HoursTab({ canEdit }) {
  const toast = useToast();
  const [hours, setHours] = useState(null);
  const load = useCallback(() => {
    api("/api/salon?op=hours").then((j) => setHours(j.hours)).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);
  if (!hours) return <div className="skel" style={{ height: 220 }} />;
  const set = (i, k, v) => setHours(hours.map((h, x) => (x === i ? { ...h, [k]: v } : h)));
  const save = async () => {
    try {
      await api("/api/salon?op=hours", { method: "PUT", body: { hours } });
      toast("تم حفظ ساعات العمل");
      load();
    } catch (e) { toast(e.message, "err"); }
  };
  return (
    <div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>اليوم</th><th>الافتتاح</th><th>الإغلاق</th><th>مغلق؟</th></tr></thead>
          <tbody>
            {hours.map((h, i) => (
              <tr key={h.weekday}>
                <td><b>{WD[h.weekday]}</b></td>
                <td><input type="time" value={h.open} disabled={!canEdit || h.closed} onChange={(e) => set(i, "open", e.target.value)} /></td>
                <td><input type="time" value={h.close} disabled={!canEdit || h.closed} onChange={(e) => set(i, "close", e.target.value)} /></td>
                <td>
                  <input type="checkbox" checked={h.closed} disabled={!canEdit} onChange={(e) => set(i, "closed", e.target.checked)} style={{ width: 18, height: 18, accentColor: "#0E5E4E" }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {canEdit ? (
        <div className="toolbar" style={{ marginTop: 14 }}>
          <button className="btn" onClick={save}>حفظ الساعات</button>
        </div>
      ) : null}
    </div>
  );
}

/* ---------- العميلات ---------- */
export function ClientsTab({ canOperate }) {
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", notes: "" });
  const [err, setErr] = useState(null);
  const load = useCallback(() => {
    api(`/api/salon?op=clients&q=${encodeURIComponent(q)}`).then((j) => setRows(j.clients)).catch(() => setRows([]));
  }, [q]);
  useEffect(() => { load(); }, [load]);
  if (!canOperate) return <p className="note">عرض للمالكة والاستقبال فقط.</p>;

  const add = async (e) => {
    e.preventDefault();
    setErr(null);
    try {
      await api("/api/salon?op=clients", { method: "POST", body: form });
      setForm({ name: "", phone: "", notes: "" });
      toast("تمت إضافة العميلة");
      load();
    } catch (x) { setErr(x.message); }
  };
  const del = async (c) => {
    if (!confirm(`حذف عميلة «${c.name}»؟`)) return;
    try { await api("/api/salon?op=clients", { method: "DELETE", body: { id: c.id } }); load(); } catch (x) { toast(x.message, "err"); }
  };
  const wa = (c) => {
    const num = "966" + c.phone.replace(/^0/, "");
    return `https://wa.me/${num}?text=${encodeURIComponent(`مرحبًا ${c.name} 🌸 من ${"صالونك"} — بخصوص موعدك`)}`;
  };
  return (
    <div className="grid2">
      <div>
        <div className="toolbar">
          <input placeholder="بحث بالاسم أو الجوال…" value={q} onChange={(e) => setQ(e.target.value)} style={{ padding: "10px 14px", border: "1.5px solid var(--line)", borderRadius: 12 }} />
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>الاسم</th><th>الجوال</th><th>ملاحظات</th><th></th></tr></thead>
            <tbody>
              {(rows || []).map((c) => (
                <tr key={c.id}>
                  <td><b>{c.name}</b></td>
                  <td dir="ltr" style={{ textAlign: "right" }}>{c.phone}</td>
                  <td style={{ whiteSpace: "normal" }}>{c.notes || "—"}</td>
                  <td>
                    <div className="row-actions">
                      <a className="btn btn-ghost btn-sm" href={wa(c)} target="_blank" rel="noreferrer">واتساب</a>
                      <button className="btn btn-danger btn-sm" onClick={() => del(c)}>حذف</button>
                    </div>
                  </td>
                </tr>
              ))}
              {rows && rows.length === 0 ? <tr><td colSpan={4}>لا توجد عميلات بعد.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card" style={{ height: "fit-content" }}>
        <h2 style={{ fontSize: "1rem", color: "#0A3D33", marginBottom: 12 }}>إضافة عميلة</h2>
        <form onSubmit={add}>
          <Field label="الاسم">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={60} />
          </Field>
          <Field label="الجوال (سعودي)">
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="05xxxxxxxx" dir="ltr" style={{ textAlign: "right" }} required maxLength={10} />
          </Field>
          <Field label="ملاحظات">
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={200} />
          </Field>
          {err ? <p className="err">{err}</p> : null}
          <button className="btn" style={{ width: "100%" }}>إضافة</button>
        </form>
      </div>
    </div>
  );
}

/* ---------- الإعدادات v2 ---------- */
const METHODS = [
  { id: "cash", label: "نقدي في المركز", hint: "الأبسط — الدفع عند الحضور" },
  { id: "bank", label: "تحويل بنكي", hint: "اكتبي رقم الحساب/الآيبان ليظهر للعميلات" },
  { id: "wallet", label: "محفظة إلكترونية", hint: "STC Pay أو غيرها — اكتبي الرقم" },
  { id: "link", label: "رابط بوابة دفع", hint: "Paylink / Tap — رابط ثابت تستقبلي عليه المدفوعات" },
];
const CB_NUMBER = "+34 644 51 95 23";

export function SettingsTab() {
  const toast = useToast();
  const [s, setS] = useState(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [waBusy, setWaBusy] = useState(false);
  const load = useCallback(() => {
    api("/api/salon?op=settings").then((j) => setS(j.settings)).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);
  if (!s) return <div className="skel" style={{ height: 300 }} />;

  const pc = s.paymentConfig && Array.isArray(s.paymentConfig.methods) ? s.paymentConfig : { methods: METHODS.map((m) => ({ ...m, enabled: m.id === "cash", account: "" })) };
  const bookingLink = `${window.location.origin}/b/${s.slug}`;

  const save = async () => {
    setSaving(true);
    try {
      await api("/api/salon?op=settings", {
        method: "PUT",
        body: { name: s.name, city: s.city, phone: s.phone, whatsapp: s.whatsapp, slug: s.slug, vatNumber: s.vatNumber, paymentConfig: pc },
      });
      toast("تم حفظ الإعدادات بنجاح");
      load();
    } catch (e) { toast(e.message, "err"); } finally { setSaving(false); }
  };
  const saveWa = async (on) => {
    setWaBusy(true);
    try {
      await api("/api/salon?op=settings", { method: "PUT", body: { whatsappApikey: s.whatsappApikey || "", whatsappProvider: on ? "callmebot" : "" } });
      toast(on ? "تم تفعيل التنبيهات" : "تم إيقاف التنبيهات");
      load();
    } catch (e) { toast(e.message, "err"); } finally { setWaBusy(false); }
  };
  const testWa = async () => {
    setWaBusy(true);
    try {
      const j = await api("/api/salon?op=whatsapp-test", { method: "POST", body: {} });
      toast(j.message);
    } catch (e) { toast(e.message, "err"); } finally { setWaBusy(false); }
  };
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(bookingLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* المتصفح رفض */ }
  };
  const setMethod = (id, k, v) => {
    const methods = pc.methods.map((m) => (m.id === id ? { ...m, [k]: v } : m));
    setS({ ...s, paymentConfig: { ...pc, methods } });
  };

  return (
    <div className="grid2">
      <div>
        <div className="card" style={{ marginBottom: 18 }}>
          <h2 style={{ fontSize: "1rem", color: "#0A3D33", marginBottom: 12 }}>بيانات الصالون والفواتير</h2>
          <Field label="اسم الصالون">
            <input value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} maxLength={60} />
          </Field>
          <Field label="المدينة">
            <input value={s.city} onChange={(e) => setS({ ...s, city: e.target.value })} maxLength={40} />
          </Field>
          <Field label="جوال التواصل">
            <input value={s.phone} onChange={(e) => setS({ ...s, phone: e.target.value })} dir="ltr" style={{ textAlign: "right" }} maxLength={16} />
          </Field>
          <Field label="رقم واتساب الصالون" hint="يُستخدم للتنبيهات التلقائية ومراسلة العميلات (بدون 00 أو +)">
            <input value={s.whatsapp} onChange={(e) => setS({ ...s, whatsapp: e.target.value })} placeholder="05xxxxxxxx" dir="ltr" style={{ textAlign: "right" }} maxLength={16} />
          </Field>
          <Field label="الرقم الضريبي (للفواتير)" hint="15 رقمًا — اختياري، يظهر في فاتورة ZATCA مع QR">
            <input value={s.vatNumber || ""} onChange={(e) => setS({ ...s, vatNumber: e.target.value })} placeholder="3xxxxxxxxxxxxx3" dir="ltr" style={{ textAlign: "right" }} maxLength={15} />
          </Field>
          <Field label="رابط الحجز الخاص" hint="حطيه في بيو إنستجرام — العميلة تحجز مباشرة">
            <div className="link-box" dir="ltr">
              {bookingLink}
              <button className="btn btn-sm btn-gold" style={{ marginInlineStart: 10 }} onClick={copyLink}>
                {copied ? "✓ نُسخ" : "نسخ"}
              </button>
            </div>
            <input value={s.slug} onChange={(e) => setS({ ...s, slug: e.target.value })} dir="ltr" style={{ textAlign: "right" }} maxLength={20} />
          </Field>
        </div>
        <div className="card">
          <h2 style={{ fontSize: "1rem", color: "#0A3D33", marginBottom: 12 }}>وسائل الدفع التي تقبلينها</h2>
          <p className="note" style={{ marginBottom: 12 }}>فعّلي ما يناسبك — كلها مجانية وبدون رسوم من المنصة.</p>
          {pc.methods.map((m) => {
            const meta = METHODS.find((x) => x.id === m.id);
            return (
              <div key={m.id} style={{ border: "1.5px solid var(--line)", borderRadius: 14, padding: "12px 16px", marginBottom: 10 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 700 }}>
                  <input type="checkbox" checked={!!m.enabled} onChange={(e) => setMethod(m.id, "enabled", e.target.checked)} style={{ width: 18, height: 18, accentColor: "#0E5E4E" }} />
                  {m.label}
                </label>
                <div className="note" style={{ margin: "4px 0 8px" }}>{meta ? meta.hint : ""}</div>
                {m.enabled && m.id !== "cash" ? (
                  <input
                    value={m.account || ""}
                    onChange={(e) => setMethod(m.id, "account", e.target.value)}
                    placeholder={m.id === "bank" ? "اسم البنك + رقم الحساب/الآيبان" : m.id === "wallet" ? "رقم المحفظة" : "رابط بوابة الدفع"}
                    style={{ width: "100%", padding: "10px 12px", border: "1.5px solid var(--line)", borderRadius: 10 }}
                    maxLength={120}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
        <div className="toolbar" style={{ marginTop: 16 }}>
          <button className="btn" onClick={save} disabled={saving}>{saving ? "…جارٍ الحفظ" : "حفظ الإعدادات"}</button>
        </div>
      </div>

      <div>
        {/* الفوترة والاشتراك */}
        <div className="card" style={{ marginBottom: 18 }}>
          <h2 style={{ fontSize: "1rem", color: "#0A3D33", marginBottom: 12 }}>اشتراكك</h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
            <span className={`chip ${s.status === "active" ? "ok" : s.trialExpired ? "bad" : ""}`}>
              {s.status === "trial" ? (s.trialExpired ? "انتهت التجربة" : `تجربة مجانية — ${s.trialDaysLeft} يوم`) : s.status === "active" ? "اشتراك مفعّل" : s.status === "suspended" ? "موقوف" : "ملغي"}
            </span>
            <span className="chip">{s.plan === "pro" ? "باقة احترافي" : s.plan === "growth" ? "باقة نمو" : "باقة أساسي"}</span>
          </div>
          {s.status === "trial" && !s.trialExpired ? (
            <p className="note">تجربتك حتى <b>{s.trialEnds}</b>. للاستمرار بعد انتهائها حوّلي قيمة الاشتراك ثم أخبري فريق الصادق ليُفعّل حسابك فورًا.</p>
          ) : s.trialExpired ? (
            <p className="note" style={{ color: "var(--bad)" }}>انتهت التجربة — صفحة الحجز متوقفة مؤقتًا عن استقبال طلبات جديدة حتى التفعيل. بياناتك كلها محفوظة وآمنة.</p>
          ) : null}
          {s.billing && s.billing.vodafone ? (
            <div style={{ marginTop: 12 }}>
              <b style={{ color: "#0A3D33" }}>تحصيل الاشتراك — فودافون كاش</b>
              <div className="link-box" dir="ltr" style={{ marginTop: 8 }}>{s.billing.vodafone}</div>
              {s.billing.instructions ? <p className="note" style={{ marginTop: 8 }}>{s.billing.instructions}</p> : null}
            </div>
          ) : null}
        </div>

        {/* معالج واتساب التلقائي */}
        <div className="card">
          <h2 style={{ fontSize: "1rem", color: "#0A3D33", marginBottom: 6 }}>🔔 واتساب تلقائي — مجانًا للأبد</h2>
          <p className="note" style={{ marginBottom: 12 }}>
            كل حجز جديد يصلك بتنبيه فوري على واتساب الصالون (الرقم أعلاه) — تفعيل مجاني عبر CallMeBot في 3 خطوات:
          </p>
          <ol style={{ paddingRight: 20, fontSize: "0.88rem", color: "var(--taupe)", lineHeight: 1.9, marginBottom: 12 }}>
            <li>من واتساب جوال الصالون أرسلي: <b>Allow callmebot to send me messages</b> إلى الرقم <b dir="ltr">{CB_NUMBER}</b></li>
            <li>ستصلك رسالة فيها مفتاح API — انسخيه هنا</li>
            <li>احفظي وفعّلي، واختبري برسالة تجريبية — ومنها كل حجز جديد يصلك فورًا 🎉</li>
          </ol>
          <Field label="مفتاح CallMeBot API">
            <input
              value={s.whatsappApikey || ""}
              onChange={(e) => setS({ ...s, whatsappApikey: e.target.value })}
              placeholder="API Key من رسالة CallMeBot"
              dir="ltr"
              style={{ textAlign: "right" }}
              maxLength={60}
            />
          </Field>
          <div className="row-actions" style={{ marginTop: 4 }}>
            <button className="btn" onClick={() => saveWa(true)} disabled={waBusy || !s.whatsappApikey}>تفعيل التنبيهات</button>
            {s.whatsappProvider === "callmebot" ? (
              <>
                <span className="chip ok">مفعّل ✓</span>
                <button className="btn btn-gold btn-sm" onClick={testWa} disabled={waBusy}>إرسال رسالة اختبار</button>
                <button className="btn btn-ghost btn-sm" onClick={() => saveWa(false)} disabled={waBusy}>إيقاف</button>
              </>
            ) : null}
          </div>
          <p className="note" style={{ marginTop: 10 }}>
            التكامل الرسمي مع WhatsApp Business Cloud API (رسائل للعميلات مباشرة) في الطريق — معالج الربط سيظهر هنا تلقائيًا.
          </p>
        </div>
      </div>
    </div>
  );
}
