/* صفحة الهبوط — هوية الصادق + قائمة انتظار */
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api.js";
import { Brand, Field } from "../ui.jsx";

const FEATURES = [
  ["🗓️", "حجز أونلاين 24/7", "رابط خاص بصالونك يحصل عليه العميل من إنستجرام أو واتساب ويحجز في دقيقة — بلا مكالمات ولا رسائل متأخرة."],
  ["📱", "واتساب تلقائي", "تأكيدات وتذكيرات تصل عميلاتك على واتساب تلقائيًا — ولصاحب الصالون تقرير يومي كامل."],
  ["💳", "مدفوعات وعربون", "نقدي، تحويل بنكي، محفظة إلكترونية، أو بوابة دفع — مع عربون ضد الغياب يحمي مواعيدك."],
  ["🧾", "فواتير ضريبية 15%", "فاتورة رسمية بضريبة القيمة المضافة مع QR متوافقة مع متطلبات هيئة الزكاة والضريبة."],
  ["👥", "عملاء وسجل كامل", "سجل كل عميلة: خدماتها، إنفاقها، ملاحظاتها — تعرفي VIPs بجد وردّي الجميل الجميل."],
  ["📊", "تقارير تكسب قرارات", "دخل الأسبوع، الخدمات الأعلى، نسب الإنجاز والغياب — كل شيء بالأرقام بضغطة زر."],
  ["🔐", "صلاحيات فريق", "مالك، استقبال، موظفة — كل واحدة ترى ما يخصها فقط، وبياناتك معزولة ومحمية."],
  ["✂️", "خدمات وموظفين", "بطاقة خدمات بأسعار ومدد، وموظفات بجداول — إدارة كاملة من لوحة واحدة."],
  ["🎁", "تجربة مجانية 14 يوم", "جرّبي المنصة كاملة بلا بطاقة ولا التزام — شوفي الفرق قبل ما تدفعي ريال واحد."],
];

const PLANS = [
  {
    id: "basic", name: "أساسي", price: 149, tag: "",
    items: ["حجز أونلاين برابط خاص", "تقويم ومواعيد كامل", "قاعدة عملاء", "تأكيد واتساب يدوي بضغطة", "تقارير أساسية", "مستخدمان"],
  },
  {
    id: "growth", name: "نمو", price: 249, tag: "الأكثر اختيارًا", featured: true,
    items: ["كل مزايا الأساسي", "فواتير ضريبية 15% بـ QR", "تذكيرات واتساب تلقائية", "عربون ضد الغياب", "تقييمات العملاء", "حتى 5 مستخدمات"],
  },
  {
    id: "pro", name: "احترافي", price: 449, tag: "الفروع الكبيرة",
    items: ["كل مزايا النمو", "نقاط بيع POS", "مخزون منتجات", "عمولات الموظفات", "حملات واتساب تسويقية", "مستخدمات بلا حدود"],
  },
];

export default function Landing() {
  const [form, setForm] = useState({ name: "", phone: "", city: "", businessType: "صالون نسائي" });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      const j = await api("/api/waitlist", { method: "POST", body: form });
      setMsg({ ok: true, text: j.message });
      setForm({ name: "", phone: "", city: "", businessType: "صالون نسائي" });
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <header className="hero">
        <div className="brandbar wrap">
          <Brand light />
          <nav style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <a href="#features" style={{ color: "rgba(255,255,255,.8)", fontWeight: 600 }}>المزايا</a>
            <a href="#pricing" style={{ color: "rgba(255,255,255,.8)", fontWeight: 600 }}>الأسعار</a>
            <Link to="/login" className="btn btn-gold btn-sm">دخول</Link>
          </nav>
        </div>
        <h1>
          نظام تشغيل صالونك المتكامل — <span className="gilt">من الحجز إلى الفاتورة</span>
        </h1>
        <p className="sub">
          الصادق: منصة عربية شاملة تدير مواعيد صالونك وعميلاتك ومدفوعاتك وواتسابك من مكان واحد.
          بلا عمولة على حجوزاتك — اشتراك ثابت وشفاف.
        </p>
        <div className="cta">
          <a href="#waitlist" className="btn btn-gold">ابدئي مجانًا — 14 يومًا</a>
          <a href="/b/demo" className="btn btn-ghost" style={{ borderColor: "rgba(255,255,255,.35)", color: "#fff" }}>
            جرّبي حجز تجريبي حي
          </a>
        </div>
        <div className="strip">
          <span>✓ بلا عمولة على الحجوزات</span>
          <span>✓ واتساب رسمي</span>
          <span>✓ فواتير ضريبية سعودية</span>
          <span>✓ دعم عربي كامل</span>
        </div>
      </header>

      <section className="section" id="features">
        <div className="wrap">
          <h2>كل ما يحتاجه صالونك — لوحة واحدة</h2>
          <p className="lead">بنينا الصادق مع أصحاب صالونات ليعمل بالطريقة التي تعملون بها فعلًا، لا العكس.</p>
          <div className="features">
            {FEATURES.map(([ico, t, d]) => (
              <div className="feature" key={t}>
                <div className="ico">{ico}</div>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="pricing" style={{ background: "rgba(14,94,78,.04)" }}>
        <div className="wrap">
          <h2>أسعار واضحة — بلا مفاجآت</h2>
          <p className="lead">اشتراك شهري ثابت. مفيش عمولة على حجوزاتك أبدًا، ومفيش رسوم مخفية.</p>
          <div className="pricing">
            {PLANS.map((p) => (
              <div className={`price-card${p.featured ? " featured" : ""}`} key={p.id}>
                {p.tag ? <span className="tag">{p.tag}</span> : null}
                <h3>{p.name}</h3>
                <div className="num">
                  {p.price} <small>ر.س / شهريًا</small>
                </div>
                <ul>
                  {p.items.map((it) => <li key={it}>{it}</li>)}
                </ul>
                <a href="#waitlist" className={`btn ${p.featured ? "btn-gold" : ""}`}>اطلبي انضمامك</a>
              </div>
            ))}
          </div>
          <p className="note" style={{ textAlign: "center", marginTop: 14 }}>
            جميع الباقات تشمل تجربة مجانية 14 يومًا بلا بطاقة — والإلغاء متى شئتِ.
          </p>
        </div>
      </section>

      <section className="section" id="waitlist">
        <div className="wrap">
          <div className="wl">
            <h2>انضمي لقائمة الانتظار</h2>
            <p className="lead">نسّوق أول دفعة من الصالونات الآن بأفضل شروط الإطلاق. سجّلي وستصل بجوالكِ دعوة التفعيل.</p>
            <form onSubmit={submit}>
              <Field label="الاسم">
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="اسمك"
                  required
                  maxLength={60}
                />
              </Field>
              <Field label="جوال التواصل">
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="05xxxxxxxx أو +966…"
                  required
                  dir="ltr"
                  style={{ textAlign: "right" }}
                  maxLength={16}
                />
              </Field>
              <Field label="المدينة">
                <input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="الرياض"
                  maxLength={40}
                />
              </Field>
              <Field label="نوع النشاط">
                <select value={form.businessType} onChange={(e) => setForm({ ...form, businessType: e.target.value })}>
                  <option>صالون نسائي</option>
                  <option>مركز تجميل وعناية</option>
                  <option>حمام مغربي / سبا</option>
                  <option>خدمات منزلية</option>
                  <option>أخرى</option>
                </select>
              </Field>
              {msg ? <p className={msg.ok ? "ok-msg" : "err"} style={{ marginBottom: 12 }}>{msg.text}</p> : null}
              <button className="btn btn-gold" style={{ width: "100%" }} disabled={busy}>
                {busy ? "…جارٍ التسجيل" : "سجّلني في القائمة"}
              </button>
            </form>
          </div>
        </div>
      </section>

      <footer className="site">
        <div>
          <span className="gilt">الصادق ELSADEQ</span> — منصة إدارة صالونات التجميل المتكاملة · صُنع بعناية لأصحاب الصالونات في السعودية
        </div>
        <div style={{ marginTop: 8, fontSize: "0.8rem", opacity: 0.7 }}>
          الأسعار بالريال السعودي ولا تشمل الضريبة حيثما وجبت · © {new Date().getFullYear()}
        </div>
      </footer>
    </div>
  );
}
