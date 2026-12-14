/* =====================================================================
   Booking.jsx v2 — ويدجت الحجز العام /b/:slug
   خطوات مرئية: الخدمات ← اليوم ← الوقت ← البيانات ← تأكيد + تقويم
   ===================================================================== */
import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { api, SAR } from "../lib/api.js";
import { Brand, Field, WD_SHORT } from "../ui.jsx";

/** تاريخ اليوم بتوقيت السعودية (للعرض والفلاتر) */
function ksaNow() {
  const d = new Date(Date.now() + 3 * 3600000);
  return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) };
}

function icsHref(salonName, date, time, code) {
  const dt = date.replace(/-/g, "") + "T" + time.replace(":", "") + "00";
  const body = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ELSADEQ//AR", "BEGIN:VEVENT",
    `SUMMARY:موعد ${salonName}`,
    `DTSTART;TZID=Asia/Riyadh:${dt}`,
    `DESCRIPTION:رمز الحجز ${code} — من منصة الصادق`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  return "data:text/calendar;charset=utf-8," + encodeURIComponent(body);
}

export default function Booking() {
  const { slug } = useParams();
  const [salon, setSalon] = useState(null);
  const [loadErr, setLoadErr] = useState(null);

  const [picked, setPicked] = useState([]);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", payment_method: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [done, setDone] = useState(null);

  useEffect(() => {
    api(`/api/public?slug=${encodeURIComponent(slug)}`)
      .then((j) => setSalon(j))
      .catch((e) => setLoadErr(e.message));
  }, [slug]);

  const step = done ? 5 : form.name && /^05\d{8}$/.test(form.phone) && time && date && picked.length ? 4 : time ? 3 : date ? 2 : picked.length ? 1 : 0;

  const days = useMemo(() => {
    if (!salon) return [];
    const { date: today } = ksaNow();
    const out = [];
    for (let i = 0; i < 14; i++) {
      const d = new Date(new Date(`${today}T12:00:00Z`).getTime() + i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const h = salon.hours.find((x) => x.weekday === d.getUTCDay());
      out.push({
        iso,
        wd: d.getUTCDay(),
        dayNum: d.toISOString().slice(8, 10),
        closed: !h || h.closed,
        open: h && !h.closed ? h.open : "10:00",
        close: h && !h.closed ? h.close : "22:00",
      });
    }
    return out;
  }, [salon]);

  const slots = useMemo(() => {
    if (!date) return [];
    const d = days.find((x) => x.iso === date);
    if (!d || d.closed) return [];
    const { date: today, time: nowTime } = ksaNow();
    const out = [];
    const toM = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
    for (let m = toM(d.open); m + 30 <= toM(d.close); m += 30) {
      const t = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      if (date === today && t <= nowTime) continue;
      out.push(t);
    }
    return out;
  }, [date, days]);

  const total = salon ? salon.services.filter((s) => picked.includes(s.id)).reduce((a, s) => a + s.price, 0) : 0;
  const totalMin = salon ? salon.services.filter((s) => picked.includes(s.id)).reduce((a, s) => a + s.minutes, 0) : 0;

  const confirm = async () => {
    setErr(null);
    setBusy(true);
    try {
      const j = await api("/api/public", {
        method: "POST",
        body: { slug, name: form.name, phone: form.phone, service_ids: picked, date, time, notes: form.notes, payment_method: form.payment_method },
      });
      setDone(j);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  };

  if (loadErr) {
    return (
      <div className="bk-page">
        <div className="bk-card" style={{ textAlign: "center" }}>
          <div style={{ fontSize: "2.6rem" }}>{loadErr.includes("التجربة") ? "⏸️" : "🌸"}</div>
          <h1 style={{ color: "#0A3D33", fontSize: "1.2rem", margin: "10px 0" }}>{loadErr}</h1>
          <a href="/" className="btn btn-ghost" style={{ marginTop: 14 }}>منصة الصادق</a>
        </div>
      </div>
    );
  }
  if (!salon) {
    return (
      <div className="bk-page">
        <div className="bk-card" style={{ textAlign: "center" }}>
          <div className="skel" style={{ height: 300 }} />
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="bk-page">
        <div className="bk-card">
          <div className="success-box">
            <div className="big">🌸</div>
            <h1 style={{ color: "#0A3D33", fontSize: "1.4rem", margin: "10px 0 4px" }}>تم استلام طلب حجزك</h1>
            <p className="note">سيؤكد الصالون موعدك عبر واتساب قريبًا — احتفظي برمز الحجز:</p>
            <div className="code">{done.code}</div>
            <div className="total-bar" style={{ maxWidth: 360, margin: "16px auto" }}>
              <span>{date} · {time}</span>
              <span>{SAR(done.total)}</span>
            </div>
            <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 14 }}>
              <a className="btn btn-gold" href={icsHref(salon.salon.name, date, time, done.code)} download={`esq-${done.code}.ics`}>
                📅 أضيفي موعدك للتقويم
              </a>
            </div>
            <p className="note" style={{ maxWidth: 420, margin: "16px auto 0" }}>
              {salon.salon.name} · {salon.salon.city} — بياناتك محفوظة بسجل الصالون، وموعدك سيظهر للصالون فورًا.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bk-page">
      <div className="bk-card">
        <div className="bk-head">
          <Brand size={52} />
          <div>
            <h1>{salon.salon.name}</h1>
            <div className="c">{salon.salon.city} · احجزي موعدك في دقيقة</div>
          </div>
        </div>

        <div className="steps">
          {[1, 2, 3, 4].map((n) => <div key={n} className={`st${step >= n ? " on" : ""}`} />)}
        </div>

        {/* 1: الخدمات */}
        <section style={{ marginTop: 20 }}>
          <h2 style={{ fontSize: "1.02rem", color: "#0A3D33", marginBottom: 12 }}>1 · اختاري الخدمات</h2>
          <div className="svc-pick">
            {salon.services.length === 0 ? <p className="note">لا توجد خدمات متاحة حاليًا.</p> : null}
            {salon.services.map((s) => {
              const on = picked.includes(s.id);
              return (
                <label key={s.id} className={`svc${on ? " on" : ""}`}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => setPicked(on ? picked.filter((x) => x !== s.id) : [...picked, s.id])}
                    style={{ accentColor: "#0E5E4E", width: 18, height: 18 }}
                  />
                  <span style={{ flex: 1 }}>
                    <span className="n">{s.name}</span>
                    <span className="m"> · {s.minutes} دقيقة</span>
                  </span>
                  <span className="p">{SAR(s.price)}</span>
                </label>
              );
            })}
          </div>
        </section>

        {/* 2: اليوم */}
        <section style={{ marginTop: 22 }}>
          <h2 style={{ fontSize: "1.02rem", color: "#0A3D33", marginBottom: 12 }}>2 · اختاري اليوم</h2>
          <div className="dates">
            {days.map((d) => (
              <button
                key={d.iso}
                className={`d${date === d.iso ? " on" : ""}`}
                disabled={d.closed}
                onClick={() => { setDate(d.iso); setTime(""); }}
              >
                <span>{WD_SHORT[d.wd]}</span>
                <small>{d.dayNum}</small>
              </button>
            ))}
          </div>
        </section>

        {/* 3: الوقت */}
        {date ? (
          <section style={{ marginTop: 22 }}>
            <h2 style={{ fontSize: "1.02rem", color: "#0A3D33", marginBottom: 12 }}>3 · اختاري الوقت</h2>
            {slots.length === 0 ? <p className="note">لا توجد أوقات متاحة هذا اليوم — اختاري يومًا آخر.</p> : null}
            <div className="times">
              {slots.map((t) => (
                <button key={t} className={`t${time === t ? " on" : ""}`} onClick={() => setTime(t)}>
                  {t}
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {/* 4: البيانات */}
        {picked.length > 0 && date && time ? (
          <section style={{ marginTop: 22 }}>
            <h2 style={{ fontSize: "1.02rem", color: "#0A3D33", marginBottom: 12 }}>4 · بياناتك</h2>
            <Field label="الاسم">
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="الاسم" maxLength={60} />
            </Field>
            <Field label="الجوال (سعودي)" hint="سيصلك تأكيد الحجز على واتساب">
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="05xxxxxxxx" dir="ltr" style={{ textAlign: "right" }} maxLength={10} />
            </Field>
            {salon.paymentMethods.length ? (
              <Field label="وسيلة الدفع المفضلة">
                <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
                  <option value="">— اختاري —</option>
                  {salon.paymentMethods.map((m) => (
                    <option key={m.label} value={m.label}>{m.label}{m.account ? ` — ${m.account}` : ""}</option>
                  ))}
                </select>
              </Field>
            ) : null}
            <Field label="ملاحظات (اختياري)">
              <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={200} placeholder="أي تفاصيل تريدين إخبار الصالون بها" />
            </Field>
            {err ? <p className="err" style={{ marginBottom: 10 }}>{err}</p> : null}
          </section>
        ) : null}

        {picked.length > 0 ? (
          <div className="total-bar">
            <span>
              {picked.length} خدمة · {totalMin} دقيقة {date && time ? `· ${date} ${time}` : ""}
            </span>
            <span>{SAR(total)}</span>
          </div>
        ) : null}
        {picked.length > 0 && date && time ? (
          <button
            className="btn btn-gold"
            style={{ width: "100%", marginTop: 14 }}
            onClick={confirm}
            disabled={busy || !form.name || !/^05\d{8}$/.test(form.phone)}
          >
            {busy ? "…جارٍ الحجز" : "تأكيد الحجز"}
          </button>
        ) : null}

        <p className="note" style={{ marginTop: 18, textAlign: "center" }}>
          الحجز بطلب مبدئي يُؤكده الصالون · منصة <b>الصادق</b>
        </p>
      </div>
    </div>
  );
}
