/* =====================================================================
   Dashboard.jsx v2 — لوحة الصالون الاحترافية
   غلاف (Toast + Topbar + Trial) + ملخص برسوم + تقويم مرئي + تقارير
   الصلاحيات معروضة حسب الدور، والأمن الحقيقي مفروض من السيرفر
   ===================================================================== */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api, SAR } from "../../lib/api.js";
import { useSession } from "../../lib/session.jsx";
import { Brand, Field, STATUS_AR, PAY_AR, WD, Spark, Bars, Donut, Modal, ToastProvider, useToast } from "../../ui.jsx";
import { ServicesTab, StaffTab, HoursTab, ClientsTab, SettingsTab } from "./MoreTabs.jsx";

const ksaToday = () => new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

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
  if (!rows.length) {
    return (
      <div className="empty">
        <div className="big">🗓️</div>
        لا توجد حجوزات في هذا النطاق بعد — شاركي رابط حجزك وستظهر هنا مباشرة.
      </div>
    );
  }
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
                <div className="note">{b.code}</div>
              </td>
              <td>
                {b.client_name}
                <div className="note" dir="ltr" style={{ textAlign: "right" }}>{b.client_phone}</div>
              </td>
              <td style={{ whiteSpace: "normal", minWidth: 150 }}>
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
                    {b.status !== "cancelled" ? <Link className="btn btn-ghost btn-sm" to={`/dashboard/invoice/${b.id}`}>فاتورة</Link> : null}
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

/* ---------- ملخص اليوم برسوم حية ---------- */
export function OverviewTab({ canOperate }) {
  const [d, setD] = useState(null);
  const [s, setS] = useState(null);
  const load = useCallback(() => {
    api("/api/salon?op=overview").then(setD).catch(() => setD({ today: [], stats: {} }));
    api("/api/salon?op=stats").then(setS).catch(() => setS(null));
  }, []);
  useEffect(() => { load(); }, [load]);
  if (!d) return <div className="skel" style={{ height: 180 }} />;
  const st = d.stats || {};
  const weeks = s && s.weeks ? s.weeks.map((w) => w.sum) : null;
  const pendingRows = (d.today || []).filter((b) => b.status === "pending");
  return (
    <div>
      <div className="kpis">
        <div className="kpi"><div className="v">{st.todayCount ?? 0}</div><div className="l">حجوزات اليوم</div></div>
        <div className="kpi"><div className="v">{st.pendingCount ?? 0}</div><div className="l">بانتظار التأكيد</div></div>
        <div className="kpi">
          <div className="v">{SAR(st.weekRevenue ?? 0)}</div><div className="l">دخل الأسبوع (منجز)</div>
          {weeks ? <Spark points={weeks} /> : null}
        </div>
        <div className="kpi"><div className="v">{st.clientsCount ?? 0}</div><div className="l">العميلات</div></div>
        <div className="kpi"><div className="v">{st.servicesCount ?? 0}</div><div className="l">خدمات نشطة</div></div>
        <div className="kpi"><div className="v">{st.staffCount ?? 0}</div><div className="l">موظفات</div></div>
      </div>
      {canOperate && pendingRows.length ? (
        <div className="card" style={{ marginBottom: 18, borderRight: "3px solid var(--gold)" }}>
          <b style={{ color: "#0A3D33" }}>طلبات حجز جديدة بانتظار قرارك</b>
          <div className="row-actions" style={{ marginTop: 10 }}>
            {pendingRows.map((b) => (
              <span key={b.id} style={{ display: "inline-flex", gap: 8, alignItems: "center", fontSize: "0.85rem" }}>
                <b>{b.client_name}</b> · {b.date} {b.time}
                <button
                  className="btn btn-sm"
                  onClick={async () => {
                    try { await api("/api/salon?op=bookings", { method: "PUT", body: { id: b.id, status: "confirmed" } }); load(); } catch (e) { alert(e.message); }
                  }}
                >تأكيد ✓</button>
              </span>
            ))}
          </div>
        </div>
      ) : null}
      <h2 style={{ fontSize: "1.05rem", color: "#0A3D33", margin: "8px 0 12px" }}>القادم اليوم والغد</h2>
      <BookingTable rows={d.today || []} onChanged={load} canOperate={canOperate} />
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
      {rows === null ? <div className="skel" style={{ height: 140 }} /> : <BookingTable rows={rows} onChanged={load} canOperate={canOperate} />}
    </div>
  );
}

/* ---------- التقويم المرئي — قلب التشغيل ---------- */
export function CalendarTab({ canOperate }) {
  const toast = useToast();
  const [date, setDate] = useState(ksaToday());
  const [hours, setHours] = useState(null);
  const [rows, setRows] = useState(null);
  const [staffList, setStaffList] = useState([]);
  const [staffFilter, setStaffFilter] = useState("all");
  const [open, setOpen] = useState(null); // حجز مفتح في Modal
  const wd = new Date(`${date}T12:00:00Z`).getUTCDay();

  useEffect(() => {
    api("/api/salon?op=hours").then((j) => setHours(j.hours)).catch(() => setHours([]));
    api("/api/salon?op=staff").then((j) => setStaffList(j.staff)).catch(() => setStaffList([]));
  }, []);
  const load = useCallback(() => {
    api(`/api/salon?op=bookings&date=${date}`).then((j) => setRows(j.bookings)).catch(() => setRows([]));
  }, [date]);
  useEffect(() => { load(); }, [load]);

  const dayHours = hours ? hours.find((h) => h.weekday === wd) : null;
  const openMin = dayHours && !dayHours.closed ? toMin(dayHours.open) : 600;
  const closeMin = dayHours && !dayHours.closed ? toMin(dayHours.close) : 1320;
  const totalMin = closeMin - openMin;
  const hourLabels = [];
  for (let m = openMin; m < closeMin; m += 60) hourLabels.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:00`);

  const filtered = (rows || []).filter((b) => staffFilter === "all" || (staffFilter === "none" && !b.staff_id) || b.staff_id === Number(staffFilter));
  const nowMin = date === ksaToday() ? toMin(new Date(Date.now() + 3 * 3600000).toISOString().slice(11, 16)) : null;

  const act = async (fn, msg) => {
    try { await fn(); setOpen(null); toast(msg); load(); } catch (e) { toast(e.message, "err"); }
  };
  const shiftDay = (n) => {
    const d = new Date(new Date(`${date}T12:00:00Z`).getTime() + n * 86400000);
    setDate(d.toISOString().slice(0, 10));
  };
  const staffName = (id) => (staffList.find((x) => x.id === id) || {}).name || "";

  if (dayHours && dayHours.closed) {
    return (
      <div>
        <CalNav date={date} setDate={setDate} shiftDay={shiftDay} staffFilter={staffFilter} setStaffFilter={setStaffFilter} staffList={staffList} />
        <div className="empty"><div className="big">🌙</div>مغلق في هذا اليوم حسب ساعات العمل — غيّري اليوم أو عدّلي الساعات من تبويبها.</div>
      </div>
    );
  }
  return (
    <div>
      <CalNav date={date} setDate={setDate} shiftDay={shiftDay} staffFilter={staffFilter} setStaffFilter={setStaffFilter} staffList={staffList} />
      {rows === null || hours === null ? (
        <div className="skel" style={{ height: 320 }} />
      ) : (
        <div className="cal-shell">
          <div className="cal-hours">
            {hourLabels.map((h) => <span key={h}>{h}</span>)}
          </div>
          <div className="cal-col" style={{ minHeight: totalMin ? (hourLabels.length * 64) : 320 }}>
            {hourLabels.map((h, i) => <div className="slot" key={i} />)}
            {hourLabels.map((h, i) => <div className="half" key={`h${i}`} style={{ top: i * 64 + 32 }} />)}
            <div className="cal-events">
              {nowMin && nowMin > openMin && nowMin < closeMin ? (
                <div className="cal-now" style={{ top: ((nowMin - openMin) / totalMin) * 100 + "%" }} title="الآن" />
              ) : null}
              {filtered.map((b) => {
                const dur = Math.max((b.items || []).length ? 0 : 0, 30);
                const top = ((toMin(b.time) - openMin) / totalMin) * 100;
                if (top < 0 || top > 100) return null;
                return (
                  <div
                    key={b.id}
                    className={`cal-bk ${b.status}`}
                    style={{ top: `calc(${top.toFixed(2)}% )`, minHeight: 44 }}
                    onClick={() => setOpen(b)}
                    role="button"
                  >
                    <span className="t">{b.time} · {b.code}</span>
                    <div>{b.client_name} — <b>{SAR(b.total)}</b></div>
                    <div style={{ fontSize: "0.72rem", opacity: 0.85 }}>
                      {(b.items || []).map((it) => it.name).join(" + ") || "—"}
                      {b.staff_id ? ` · ${staffName(b.staff_id)}` : ""}
                    </div>
                  </div>
                );
              })}
              {filtered.length === 0 ? (
                <div className="note" style={{ position: "absolute", top: 14, right: 14 }}>
                  لا حجوزات هذا اليوم — رابط الحجز يجلب الطلبات هنا مباشرة.
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      <Modal open={!!open} onClose={() => setOpen(null)} title={`حجز ${open ? open.code : ""}`}>
        {open ? (
          <div>
            <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
              <span className={`bdg ${open.status}`}>{STATUS_AR[open.status]}</span>
              <span className={`bdg ${open.payment_status}`}>{PAY_AR[open.payment_status]}</span>
            </div>
            <p><b>{open.client_name}</b> — <span dir="ltr">{open.client_phone}</span></p>
            <p className="note">{open.date} · الساعة {open.time} · {SAR(open.total)}</p>
            <p className="note">{(open.items || []).map((it) => it.name).join(" + ")}</p>
            {open.notes ? <p className="note">ملاحظة: {open.notes}</p> : null}
            <div className="row-actions" style={{ marginTop: 16 }}>
              {canOperate && open.status === "pending" ? (
                <button className="btn btn-sm" onClick={() => act(() => api("/api/salon?op=bookings", { method: "PUT", body: { id: open.id, status: "confirmed" } }), "تم تأكيد الحجز")}>تأكيد</button>
              ) : null}
              {canOperate && open.status === "confirmed" ? (
                <button className="btn btn-sm" onClick={() => act(() => api("/api/salon?op=bookings", { method: "PUT", body: { id: open.id, status: "done" } }), "تم إنجاز الحجز")}>إنجاز</button>
              ) : null}
              {canOperate && ["pending", "confirmed"].includes(open.status) ? (
                <button className="btn btn-ghost btn-sm" onClick={() => act(() => api("/api/salon?op=bookings", { method: "PUT", body: { id: open.id, status: "cancelled" } }), "تم إلغاء الحجز")}>إلغاء</button>
              ) : null}
              {canOperate && open.payment_status !== "paid" ? (
                <button className="btn btn-sm btn-gold" onClick={() => act(() => api("/api/salon?op=bookings", { method: "PUT", body: { id: open.id, payment_status: "paid" } }), "تم تحصيل المبلغ")}>تحصيل</button>
              ) : null}
              {open.status !== "cancelled" ? (
                <Link className="btn btn-ghost btn-sm" to={`/dashboard/invoice/${open.id}`}>فاتورة ضريبية</Link>
              ) : null}
              <a
                className="btn btn-ghost btn-sm" target="_blank" rel="noreferrer"
                href={`https://wa.me/966${open.client_phone.replace(/^0/, "")}?text=${encodeURIComponent(`مرحبًا ${open.client_name} 🌸\nحجزك ${open.date} الساعة ${open.time} — الرمز ${open.code}`)}`}
              >واتساب العميلة</a>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function CalNav({ date, setDate, shiftDay, staffFilter, setStaffFilter, staffList }) {
  const d = new Date(`${date}T12:00:00Z`);
  return (
    <div className="cal-nav">
      <button className="nav" onClick={() => shiftDay(-1)} title="اليوم السابق">‹</button>
      <button className="nav" onClick={() => shiftDay(1)} title="اليوم التالي">›</button>
      <span className="cal-day-label">{WD[d.getUTCDay()]} <small>{date}</small></span>
      <input
        type="date" value={date}
        onChange={(e) => { if (e.target.value) setDate(e.target.value); }}
        style={{ padding: "8px 12px", border: "1.5px solid var(--line)", borderRadius: 12 }}
      />
      <select
        value={staffFilter}
        onChange={(e) => setStaffFilter(e.target.value)}
        style={{ padding: "8px 12px", border: "1.5px solid var(--line)", borderRadius: 12, background: "#fff" }}
      >
        <option value="all">كل الموظفات</option>
        <option value="none">بدون تخصيص</option>
        {staffList.map((s) => <option key={s.id} value={String(s.id)}>{s.name}</option>)}
      </select>
    </div>
  );
}

/* ---------- التقارير برسوم حية ---------- */
export function ReportsTab() {
  const [s, setS] = useState(null);
  useEffect(() => {
    api("/api/salon?op=stats").then(setS).catch(() => setS({ stats: { weeks: [], top: [], dist: [], monthRevenue: 0, newClients: 0, totalDone: 0 } }));
  }, []);
  if (!s) return <div className="skel" style={{ height: 260 }} />;
  const st = s.stats || {};
  return (
    <div>
      <div className="kpis">
        <div className="kpi"><div className="v">{SAR(st.monthRevenue ?? 0)}</div><div className="l">دخل الشهر (منجز)</div></div>
        <div className="kpi"><div className="v">{st.newClients ?? 0}</div><div className="l">عميلات جدد هذا الشهر</div></div>
        <div className="kpi"><div className="v">{st.totalDone ?? 0}</div><div className="l">حجوزات منجزة · 56 يوم</div></div>
      </div>
      <div className="grid2">
        <div className="card">
          <h2 style={{ fontSize: "1rem", color: "#0A3D33", marginBottom: 6 }}>الدخل الأسبوعي — آخر 8 أسابيع</h2>
          <Bars data={(st.weeks || []).map((w) => ({ label: w.label, v: w.sum }))} fmt={(v) => Math.round(v)} />
        </div>
        <div className="card">
          <h2 style={{ fontSize: "1rem", color: "#0A3D33", marginBottom: 6 }}>حالة الحجوزات · 30 يومًا</h2>
          <Donut segments={(st.dist || []).map((d) => ({ k: d.status, v: d.n }))} />
        </div>
      </div>
      <div className="card" style={{ marginTop: 18 }}>
        <h2 style={{ fontSize: "1rem", color: "#0A3D33", marginBottom: 12 }}>الخدمات الأعلى طلبًا</h2>
        <div className="top-svc">
          {(st.top || []).map((t, i) => {
            const maxC = (st.top[0] || {}).count || 1;
            return (
              <div className="row" key={i}>
                <span className="n">{t.name} <span className="c">· {t.count} حجز</span></span>
                <span className="s">{SAR(t.sum)}</span>
                <div className="track"><div className="fill" style={{ width: `${(t.count / maxC) * 100}%` }} /></div>
              </div>
            );
          })}
          {!(st.top || []).length ? <p className="note">لا توجد بيانات كافية بعد — أول حجوزاتك سترسم هذا التقرير.</p> : null}
        </div>
      </div>
    </div>
  );
}

/* ---------- غلاف الداشبورد ---------- */
const TABS = [
  { id: "overview", label: "الملخص", icon: "🏠", roles: ["salon_owner", "reception", "staff"] },
  { id: "calendar", label: "التقويم", icon: "📅", roles: ["salon_owner", "reception", "staff"] },
  { id: "bookings", label: "الحجوزات", icon: "🗂️", roles: ["salon_owner", "reception", "staff"] },
  { id: "clients", label: "العميلات", icon: "👥", roles: ["salon_owner", "reception"] },
  { id: "services", label: "الخدمات", icon: "✂️", roles: ["salon_owner", "reception", "staff"] },
  { id: "staff", label: "الموظفات", icon: "🙋‍♀️", roles: ["salon_owner", "reception", "staff"] },
  { id: "hours", label: "ساعات العمل", icon: "⏰", roles: ["salon_owner", "reception", "staff"] },
  { id: "reports", label: "التقارير", icon: "📊", roles: ["salon_owner", "reception"] },
  { id: "settings", label: "الإعدادات", icon: "⚙️", roles: ["salon_owner"] },
];

export default function Dashboard() {
  const { user, logout } = useSession();
  const nav = useNavigate();
  const [tab, setTab] = useState("overview");
  const [meta, setMeta] = useState(null);
  const role = user?.role || "staff";
  const canOperate = role === "salon_owner" || role === "reception";
  const visible = TABS.filter((t) => t.roles.includes(role));

  useEffect(() => {
    api("/api/salon?op=settings").then((j) => setMeta(j.settings)).catch(() => setMeta(null));
  }, []);

  const titles = { overview: "ملخص اليوم", calendar: "تقويم المواعيد", bookings: "سجل الحجوزات", clients: "قاعدة العميلات", services: "الخدمات", staff: "الموظفات", hours: "ساعات العمل", reports: "التقارير", settings: "الإعدادات" };

  return (
    <ToastProvider>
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
            {meta && meta.slug ? (
              <a className="btn btn-ghost btn-sm" style={{ marginTop: 10, color: "#fff", borderColor: "rgba(255,255,255,.3)" }} href={`/b/${meta.slug}`} target="_blank" rel="noreferrer">
                صفحة الحجز ↗
              </a>
            ) : null}
            <button
              className="btn btn-ghost btn-sm"
              style={{ marginTop: 8, color: "#fff", borderColor: "rgba(255,255,255,.3)", display: "inline-flex" }}
              onClick={async () => { await logout(); nav("/"); }}
            >
              خروج
            </button>
          </div>
        </aside>
        <main className="dash-main">
          <div className="topbar">
            <h1>{titles[tab]}</h1>
            <div className="acts">
              {meta ? (
                meta.trialExpired ? (
                  <span className="chip bad">⚠️ انتهت التجربة — فعّلي الاشتراك من الإعدادات</span>
                ) : meta.status === "trial" ? (
                  <span className="chip">تجربة مجانية — {meta.trialDaysLeft} يوم متبقٍ</span>
                ) : meta.status === "active" ? (
                  <span className="chip ok">اشتراك مفعّل · {meta.plan === "pro" ? "احترافي" : meta.plan === "growth" ? "نمو" : "أساسي"}</span>
                ) : null
              ) : null}
            </div>
          </div>
          {tab === "overview" ? <OverviewTab canOperate={canOperate} /> : null}
          {tab === "calendar" ? <CalendarTab canOperate={canOperate} /> : null}
          {tab === "bookings" ? <BookingsTab canOperate={canOperate} /> : null}
          {tab === "clients" ? <ClientsTab canOperate={canOperate} /> : null}
          {tab === "services" ? <ServicesTab canEdit={role === "salon_owner"} /> : null}
          {tab === "staff" ? <StaffTab canEdit={role === "salon_owner"} /> : null}
          {tab === "hours" ? <HoursTab canEdit={role === "salon_owner"} /> : null}
          {tab === "reports" ? <ReportsTab /> : null}
          {tab === "settings" ? <SettingsTab /> : null}
        </main>
      </div>
    </ToastProvider>
  );
}
