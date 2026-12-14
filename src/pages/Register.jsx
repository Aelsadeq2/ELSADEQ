/* تسجيل صالون جديد — تجربة 14 يوم فورية */
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api.js";
import { useSession } from "../lib/session.jsx";
import { Brand, Field } from "../ui.jsx";

export default function Register() {
  const nav = useNavigate();
  const { refresh } = useSession();
  const [form, setForm] = useState({ salonName: "", name: "", email: "", password: "", phone: "", city: "" });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setErr(null);
    if (form.password.length < 8) {
      setErr("كلمة المرور 8 أحرف على الأقل");
      return;
    }
    setBusy(true);
    try {
      await api("/api/auth?op=register", { method: "POST", body: form });
      await refresh();
      nav("/dashboard");
    } catch (x) {
      setErr(x.message);
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div style={{ marginBottom: 18 }}><Brand /></div>
        <h1>سجّلي صالونك</h1>
        <p className="sub">تجربة مجانية 14 يومًا — بلا بطاقة، وتفعيل فوري</p>
        <form onSubmit={submit}>
          <Field label="اسم الصالون">
            <input value={form.salonName} onChange={set("salonName")} placeholder="صالون …" required maxLength={60} />
          </Field>
          <Field label="اسمك (مالكة الصالون)">
            <input value={form.name} onChange={set("name")} placeholder="الاسم" required maxLength={60} />
          </Field>
          <Field label="البريد الإلكتروني — سيكون حساب دخولك">
            <input type="email" value={form.email} onChange={set("email")} placeholder="you@example.com" dir="ltr" required />
          </Field>
          <Field label="كلمة المرور" hint="8 أحرف على الأقل">
            <input type="password" value={form.password} onChange={set("password")} placeholder="••••••••" dir="ltr" required />
          </Field>
          <Field label="جوال التواصل">
            <input value={form.phone} onChange={set("phone")} placeholder="05xxxxxxxx أو +966…" dir="ltr" required maxLength={16} />
          </Field>
          <Field label="المدينة">
            <input value={form.city} onChange={set("city")} placeholder="الرياض" required maxLength={40} />
          </Field>
          {err ? <p className="err" style={{ marginBottom: 12 }}>{err}</p> : null}
          <button className="btn btn-gold" style={{ width: "100%" }} disabled={busy}>
            {busy ? "…جارٍ إنشاء حسابك" : "ابدئي التجربة المجانية"}
          </button>
        </form>
        <p className="alt">
          عندك حساب بالفعل؟ <Link to="/login">دخول</Link>
        </p>
      </div>
    </div>
  );
}
