/* =====================================================================
   Dashboard.jsx — غلاف لوحة الصالون + تبويبا اليوم والحجوزات
   الصلاحيات معروضة حسب الدور، والأمن الحقيقي مفروض من السيرفر
   ===================================================================== */
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, SAR } from "../../lib/api.js";
import { useSession } from "../../lib/session.jsx";
import { Brand, Field, STATUS_AR, PAY_AR } from "../../ui.jsx";
import { ServicesTab, StaffTab, HoursTab, ClientsTab, SettingsTab } from "./MoreTabs.jsx";

const ksaToday = () => new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);

/* ---------- ملخص اليوم ---------- */
export function OverviewTab() {
  const [d, setD] = useState(null);
  useEffect(() => {
    api("/api/salon?op=overview").then(setD).catch(() => setD({ today: [], stats: {} }));
  }, []);
  if (!d) return <p className="note">…جارٍ التحميل</p>;
  const s = d.stats || {};
  return (
    <div>
      <div className="kpis">
        <div className="kpi"><div className="v">{s.todayCount ?? 0}</div><div className="l">حجوزات اليوم</div></div>
        <div className="kpi"><div className="v">{s.pendingCount ?? 0}</div><div className="l">بانتظار التأكيد</div></div>
        <div className="kpi"><div className="v">{SAR(s.weekRevenue ?? 0)}</div><div className="l">دخل الأسبوع (منجز)</div></div>
        <div className="kpi"><div className="v">{s.clientsCount ?? 0}</div><div className="l">العميلات</div></div>
        <div className="kpi"><div className="v">{s.servicesCount ?? 0}</div><div className="l">خدمات نشطة</div></div>
        <div className="kpi"><div className="v">{s.staffCount ?? 0}</div><div className="l">موظفات</div></div>
      </div>
      <h2 style={{ fontSize: "1.05rem", color: "#0A3D33", margin: "8px 0 12px" }}>قادم اليوم والغد</h2>
      <BookingTable rows={d.today || []} onChanged={() => api("/api/salon?op=overview").then(setD).catch(() => {})} />
    </div>
  );
}

/* ---------- جدول حجوزات مشترك ---------- */
export function BookingTable({ rows, onChanged, canOperate }) {
  const waLink = (b) => {
    const num = "966" + b.client_phone.replace(/^0/, "");
    const text = encodeURIComponent(`مرحبًا ${b.client_name} 🌸\nحجزك في ${b.date} الساعة ${b.time} — الرمز ${b.code}\nفي انتظار تأكيدك.`);
    return `https://wa.me/${num}?text=${text}`;
  };
  const setStatus = async (id, status) => {
    try {
      await api("/api/salon?op=bookings", { method: "PUT", body: { id, status } });
      onChanged && onChanged();
    } catch (e) { alert(e.message); }
  };
  const setPay = async (id, payment_status) => {
    try {
      await api("/api/salon?op=bookings", { method: "PUT", body: { id, payment_status } });
      onChanged && onChanged();
    } catch (e) { alert(e.message); }
  };
  if (!rows.length) return <p className="note">لا توجد حجوزات في هذا النطاق بعد.</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>الوقت</th><th>العميلة</th><th>الخدمات</th><th>الإجمالي</th><th>الحالة</th><th>الدفع</th><th>إجراءات</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <tr key={b.id}>
              <td>
                <b>{b.time}</b>
                <div className="note">{b.date !== ksaToday() ? b.date : "اليوم"}</div>
              </td>
              <td>
                {b.client_name}
                <div className="note" dir="ltr" style={{ textAlign: "right" }}>{b.client_phone}</div>
                <div className="note">{b.code}</div>
              </td>
              <td style={{ whiteSpace: "normal", minWidth: 160 }}>
                {(b.items || []).map((it, i) => <div key={i}>{it.name}</div>)}
              </td>
              <td><b>{SAR(b.total)}</b></td>
              <td><span className={`bdg ${b.status}`}>{STATUS_AR[b.status]}</span></td>
              <td><span className={`bdg ${b.payment_status}`}>{PAY_AR[b.payment_status]}</span></td>
              <td>
                {canOperate ? (
                  <div className="row-actions">
                    {b.status === "pending" ? <button className="btn btn-sm" onClick={() => setStatus(b.id, "confirmed")}>تأكيد</button> : null}
                    {b.status === "confirmed" ? <button className="btn btn-sm" onClick={() => setStatus(b.id, "done")}>إنجاز</button> : null}
                    {b.status !== "cancelled" && b.status !== "done" ? <button className="btn btn-ghost btn-sm" onClick={() => setStatus(b.id, "cancelled")}>إلغاء</button> : null}
                    {b.payment_status !== "paid" ? <button className="btn btn-sm btn-gold" onClick={() => setPay(b.id, "paid")}>تحصيل</button> : null}
                    <a className="btn btn-ghost btn-sm" href={waLink(b)} target="_blank" rel="noreferrer">واتساب</a>
                  </div>
                ) : (
                  <span className="note">عرض فقط</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- تبويب الحجوزات (بحسب تاريخ) ---------- */
export function BookingsTab({ canOperate }) {
  const [date, setDate] = useState(ksaToday());
  const [rows, setRows] = useState(null);
  const load = useCallback(() => {
    api(`/api/salon?op=bookings&date=${date}`).then((j) => setRows(j.bookings)).catch(() => setRows([]));
  }, [date]);
  useEffect(() => { load(); }, [load]);
  return (
    <div>
      <div className="toolbar">
        <Field label="اليوم">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>
      {rows === null ? <p className="note">…جارٍ التحميل</p> : <BookingTable rows={rows} onChanged={load} canOperate={canOperate} />}
    </div>
  );
}

/* ---------- غلاف الداشبورد ---------- */
const TABS = [
  { id: "overview", label: "الملخص", icon: "🏠", roles: ["salon_owner", "reception", "staff"] },
  { id: "bookings", label: "الحجوزات", icon: "🗓️", roles: ["salon_owner", "reception", "staff"] },
  { id: "clients", label: "العميلات", icon: "👥", roles: ["salon_owner", "reception"] },
  { id: "services", label: "الخدمات", icon: "✂️", roles: ["salon_owner", "reception", "staff"] },
  { id: "staff", label: "الموظفات", icon: "🙋‍♀️", roles: ["salon_owner", "reception", "staff"] },
  { id: "hours", label: "ساعات العمل", icon: "⏰", roles: ["salon_owner", "reception", "staff"] },
  { id: "settings", label: "الإعدادات", icon: "⚙️", roles: ["salon_owner"] },
];

export default function Dashboard() {
  const { user, logout } = useSession();
  const nav = useNavigate();
  const [tab, setTab] = useState("overview");
  const role = user?.role || "staff";
  const canOperate = role === "salon_owner" || role === "reception";
  const visible = TABS.filter((t) => t.roles.includes(role));

  return (
    <div className="dash">
      <aside className="dash-side">
        <Brand light size={38} />
        {visible.map((t) => (
          <button key={t.id} className={`tab${tab === t.id ? " on" : ""}`} onClick={() => setTab(t.id)}>
            <span>{t.icon}</span> {t.label}
          </button>
        ))}
        <div className="who">
          <div><b>{user?.tenantName}</b></div>
          <div>{user?.name} · {role === "salon_owner" ? "مالكة" : role === "reception" ? "استقبال" : "موظفة"}</div>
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
        <h1>{visible.find((t) => t.id === tab)?.label}</h1>
        {tab === "overview" ? <OverviewTab /> : null}
        {tab === "bookings" ? <BookingsTab canOperate={canOperate} /> : null}
        {tab === "clients" ? <ClientsTab canOperate={canOperate} /> : null}
        {tab === "services" ? <ServicesTab canEdit={role === "salon_owner"} /> : null}
        {tab === "staff" ? <StaffTab canEdit={role === "salon_owner"} /> : null}
        {tab === "hours" ? <HoursTab canEdit={role === "salon_owner"} /> : null}
        {tab === "settings" ? <SettingsTab /> : null}
      </main>
    </div>
  );
}
