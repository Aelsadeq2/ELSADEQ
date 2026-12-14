/* =====================================================================
   Admin.jsx — لوحة مالك المنصة: الصالونات + الاشتراكات + قائمة الانتظار
   ===================================================================== */
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, SAR } from "../lib/api.js";
import { useSession } from "../lib/session.jsx";
import { Brand, Field } from "../ui.jsx";

const STATUS_AR = { trial: "تجربة", active: "مفعّل", suspended: "موقوف", cancelled: "ملغي" };

export default function Admin() {
  const { user, logout } = useSession();
  const nav = useNavigate();
  const [tab, setTab] = useState("tenants");
  const [tenants, setTenants] = useState(null);
  const [waitlist, setWaitlist] = useState([]);
  const [settings, setSettings] = useState({ vodafone: "", instructions: "" });
  const [msg, setMsg] = useState(null);
  const [subForm, setSubForm] = useState(null); // {tenant_id, plan, months}

  const load = useCallback(() => {
    if (tab === "tenants") api("/api/admin?op=tenants").then((j) => setTenants(j.tenants)).catch(() => setTenants([]));
    if (tab === "waitlist") api("/api/admin?op=waitlist").then((j) => setWaitlist(j.waitlist)).catch(() => setWaitlist([]));
    if (tab === "settings") api("/api/admin?op=settings").then((j) => setSettings(j.settings)).catch(() => {});
  }, [tab]);
  useEffect(() => { load(); }, [load]);

  const saveSub = async () => {
    setMsg(null);
    try {
      const j = await api("/api/admin?op=subscription", { method: "POST", body: subForm });
      setMsg({ ok: true, text: `تم التفعيل حتى ${j.expires}` });
      setSubForm(null);
      load();
    } catch (e) { setMsg({ ok: false, text: e.message }); }
  };
  const setStatus = async (tid, status) => {
    try {
      await api("/api/admin?op=tenant-status", { method: "POST", body: { tenant_id: tid, status } });
      load();
    } catch (e) { alert(e.message); }
  };
  const saveSettings = async () => {
    setMsg(null);
    try {
      await api("/api/admin?op=settings", { method: "POST", body: settings });
      setMsg({ ok: true, text: "تم حفظ إعدادات المنصة" });
    } catch (e) { setMsg({ ok: false, text: e.message }); }
  };

  return (
    <div className="dash">
      <aside className="dash-side">
        <Brand light size={38} />
        {[
          ["tenants", "الصالونات", "🏪"],
          ["waitlist", "قائمة الانتظار", "📋"],
          ["settings", "إعدادات المنصة", "⚙️"],
        ].map(([id, label, icon]) => (
          <button key={id} className={`tab${tab === id ? " on" : ""}`} onClick={() => setTab(id)}>
            <span>{icon}</span> {label}
          </button>
        ))}
        <div className="who">
          <div><b>لوحة المنصة</b></div>
          <div>{user?.name}</div>
          <button
            className="btn btn-ghost btn-sm"
            style={{ marginTop: 10, color: "#fff", borderColor: "rgba(255,255,255,.3)" }}
            onClick={async () => { await logout(); nav("/"); }}
          >
            خروج
          </button>
        </div>
      </aside>
      <main className="dash-main">
        <h1>{tab === "tenants" ? "الصالونات المشتركة" : tab === "waitlist" ? "قائمة الانتظار" : "إعدادات المنصة"}</h1>
        {msg ? <p className={msg.ok ? "ok-msg" : "err"} style={{ marginBottom: 12 }}>{msg.text}</p> : null}

        {tab === "tenants" ? (
          tenants === null ? <p className="note">…جارٍ التحميل</p> : (
            <>
              <div className="kpis">
                <div className="kpi"><div className="v">{tenants.length}</div><div className="l">إجمالي الصالونات</div></div>
                <div className="kpi"><div className="v">{tenants.filter((t) => t.status === "active").length}</div><div className="l">مفعّلة</div></div>
                <div className="kpi"><div className="v">{tenants.filter((t) => t.status === "trial").length}</div><div className="l">في التجربة</div></div>
                <div className="kpi"><div className="v">{tenants.reduce((a, t) => a + (t.bookings_count || 0), 0)}</div><div className="l">إجمالي الحجوزات</div></div>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>الصالون</th><th>المدينة</th><th>الرابط</th><th>الباقة</th><th>الحالة</th><th>مفعّل حتى</th><th>حجوزات</th><th>إجراءات</th></tr>
                  </thead>
                  <tbody>
                    {tenants.map((t) => (
                      <tr key={t.id}>
                        <td><b>{t.name}</b><div className="note">{t.owner_email || "—"}</div></td>
                        <td>{t.city}</td>
                        <td dir="ltr" style={{ textAlign: "right" }}>
                          <a href={`/b/${t.slug}`} target="_blank" rel="noreferrer" style={{ color: "var(--emerald)", fontWeight: 700 }}>/b/{t.slug}</a>
                        </td>
                        <td>{t.plan}</td>
                        <td><span className={`bdg ${t.status === "active" ? "confirmed" : t.status === "trial" ? "pending" : "cancelled"}`}>{STATUS_AR[t.status]}</span></td>
                        <td>{t.active_until || (t.status === "trial" ? t.trial_ends_at : "—")}</td>
                        <td>{t.bookings_count}</td>
                        <td>
                          <div className="row-actions">
                            <button className="btn btn-sm btn-gold" onClick={() => setSubForm({ tenant_id: t.id, plan: "growth", months: 1 })}>تفعيل/تجديد</button>
                            {t.status === "active" ? (
                              <button className="btn btn-ghost btn-sm" onClick={() => setStatus(t.id, "suspended")}>إيقاف</button>
                            ) : (
                              <button className="btn btn-sm" onClick={() => setStatus(t.id, "active")}>تشغيل</button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {tenants.length === 0 ? <tr><td colSpan={8}>لا توجد صالونات مسجلة بعد.</td></tr> : null}
                  </tbody>
                </table>
              </div>
              {subForm ? (
                <div className="card" style={{ marginTop: 16, maxWidth: 480 }}>
                  <h2 style={{ fontSize: "1rem", color: "#0A3D33", marginBottom: 12 }}>تفعيل اشتراك — {tenants.find((t) => t.id === subForm.tenant_id)?.name}</h2>
                  <Field label="الباقة">
                    <select value={subForm.plan} onChange={(e) => setSubForm({ ...subForm, plan: e.target.value })}>
                      <option value="basic">أساسي — 149 ر.س/شهر</option>
                      <option value="growth">نمو — 249 ر.س/شهر</option>
                      <option value="pro">احترافي — 449 ر.س/شهر</option>
                    </select>
                  </Field>
                  <Field label="عدد الأشهر">
                    <input
                      type="number" min="1" max="24" value={subForm.months}
                      onChange={(e) => setSubForm({ ...subForm, months: Number(e.target.value) })}
                    />
                  </Field>
                  <p className="note">
                    المبلغ المتوقع: {SAR(subForm.months * { basic: 149, growth: 249, pro: 449 }[subForm.plan])} — سجّله بعد استلام فودافون كاش.
                  </p>
                  <div className="row-actions">
                    <button className="btn" onClick={saveSub}>تأكيد التفعيل</button>
                    <button className="btn btn-ghost" onClick={() => setSubForm(null)}>إلغاء</button>
                  </div>
                </div>
              ) : null}
            </>
          )
        ) : null}

        {tab === "waitlist" ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>الاسم</th><th>الجوال</th><th>المدينة</th><th>النشاط</th><th>التاريخ</th></tr></thead>
              <tbody>
                {waitlist.map((w) => (
                  <tr key={w.id}>
                    <td><b>{w.name}</b></td>
                    <td dir="ltr" style={{ textAlign: "right" }}>{w.phone}</td>
                    <td>{w.city || "—"}</td>
                    <td>{w.business_type || "—"}</td>
                    <td>{w.created_at?.slice(0, 10)}</td>
                  </tr>
                ))}
                {waitlist.length === 0 ? <tr><td colSpan={5}>لا يوجد تسجيلات بعد.</td></tr> : null}
              </tbody>
            </table>
          </div>
        ) : null}

        {tab === "settings" ? (
          <div className="card" style={{ maxWidth: 520 }}>
            <h2 style={{ fontSize: "1rem", color: "#0A3D33", marginBottom: 12 }}>تحصيل الاشتراكات — فودافون كاش</h2>
            <Field label="رقم فودافون كاش (يظهر لأصحاب الصالونات للتحويل)">
              <input
                value={settings.vodafone}
                onChange={(e) => setSettings({ ...settings, vodafone: e.target.value })}
                placeholder="01xxxxxxxxx"
                dir="ltr"
                style={{ textAlign: "right" }}
                maxLength={16}
              />
            </Field>
            <Field label="تعليمات الدفع للصالونات">
              <textarea
                rows={3}
                value={settings.instructions}
                onChange={(e) => setSettings({ ...settings, instructions: e.target.value })}
                placeholder="حوّل قيمة الاشتراك على هذا الرقم ثم أرسل صورة التحويل…"
                maxLength={300}
              />
            </Field>
            <button className="btn" onClick={saveSettings}>حفظ</button>
          </div>
        ) : null}
      </main>
    </div>
  );
}
