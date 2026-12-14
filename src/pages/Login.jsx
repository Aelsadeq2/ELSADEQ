/* صفحة الدخول */
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api.js";
import { useSession } from "../lib/session.jsx";
import { Brand, Field } from "../ui.jsx";

export default function Login() {
  const nav = useNavigate();
  const { refresh } = useSession();
  const [form, setForm] = useState({ email: "", password: "" });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const j = await api("/api/auth?op=login", { method: "POST", body: form });
      await refresh();
      nav(j.role === "superadmin" ? "/admin" : "/dashboard");
    } catch (x) {
      setErr(x.message);
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div style={{ marginBottom: 18 }}><Brand /></div>
        <h1>أهلًا بعودتك</h1>
        <p className="sub">سجّلي الدخول للوصول إلى لوحة صالونك</p>
        <form onSubmit={submit}>
          <Field label="البريد الإلكتروني">
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              dir="ltr"
              required
            />
          </Field>
          <Field label="كلمة المرور">
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="••••••••"
              dir="ltr"
              required
            />
          </Field>
          {err ? <p className="err" style={{ marginBottom: 12 }}>{err}</p> : null}
          <button className="btn" style={{ width: "100%" }} disabled={busy}>
            {busy ? "…جارٍ الدخول" : "دخول"}
          </button>
        </form>
        <p className="alt">
          عندك صالون وتريد تنضم؟ <Link to="/register">سجّلي صالونك</Link> · أو <Link to="/">عودة للرئيسية</Link>
        </p>
      </div>
    </div>
  );
}
