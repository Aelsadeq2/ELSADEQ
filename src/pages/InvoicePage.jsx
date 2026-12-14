/* =====================================================================
   InvoicePage.jsx — فاتورة ضريبية مبسطة متوافقة مع ZATCA
   بنود + VAT 15% + QR (TLV Base64) + طباعة
   ===================================================================== */
import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, SAR } from "../lib/api.js";
import { Brand, STATUS_AR, PAY_AR } from "../ui.jsx";
import qrcode from "qrcode-generator";

/** ترميز TLV (Tag-Length-Value) ثم Base64 — مواصفات الفاتورة المبسطة */
function tlvBase64(seller, vatNumber, timestamp, total, vat) {
  const enc = new TextEncoder();
  const fields = [
    [1, seller || "صالون"],
    [2, vatNumber || ""],
    [3, timestamp],
    [4, Number(total).toFixed(2)],
    [5, Number(vat).toFixed(2)],
  ];
  const parts = fields.map(([t, v]) => {
    const b = enc.encode(String(v));
    return new Uint8Array([t, b.length, ...b]);
  });
  const all = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) { all.set(p, o); o += p.length; }
  let bin = "";
  for (const byte of all) bin += String.fromCharCode(byte);
  return btoa(bin);
}

function QrSvg(data) {
  try {
    const qr = qrcode(0, "M");
    qr.addData(data);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2 });
  } catch {
    return "";
  }
}

export default function InvoicePage() {
  const { id } = useParams();
  const [inv, setInv] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    api(`/api/salon?op=invoice&booking_id=${encodeURIComponent(id)}`)
      .then((j) => setInv(j.invoice))
      .catch((e) => setErr(e.message));
  }, [id]);

  if (err) {
    return (
      <div className="inv-page">
        <div className="inv-wrap">
          <div className="card" style={{ textAlign: "center" }}>
            <p className="err">{err}</p>
            <Link to="/dashboard" className="btn btn-ghost" style={{ marginTop: 12 }}>عودة للداشبورد</Link>
          </div>
        </div>
      </div>
    );
  }
  if (!inv) {
    return (
      <div className="inv-page">
        <div className="inv-wrap"><div className="skel" style={{ height: 420 }} /></div>
      </div>
    );
  }

  const { booking: b, items, tenant: t, number } = inv;
  const total = Number(b.total || 0);
  const net = Math.round((total / 1.15) * 100) / 100;
  const vat = Math.round((total - net) * 100) / 100;
  const b64 = tlvBase64(t.name, t.vat_number, `${b.date}T${b.time}:00Z`, total, vat);

  return (
    <div className="inv-page">
      <div className="inv-wrap">
        <div className="inv-sheet">
          <div className="inv-head">
            <div>
              <h1>فاتورة ضريبية مبسطة</h1>
              <div className="muted">Simplified Tax Invoice</div>
            </div>
            <div style={{ textAlign: "left" }}>
              <Brand size={44} />
            </div>
          </div>

          <div className="inv-meta">
            <div>
              <b>{t.name}</b>
              <div className="muted">{t.city} · <span dir="ltr">{t.phone}</span></div>
              <div className="muted">الرقم الضريبي: <span dir="ltr">{t.vat_number || "غير مسجل"}</span></div>
            </div>
            <div style={{ textAlign: "left" }}>
              <div><b>{number}</b></div>
              <div className="muted">{b.date} · {b.time}</div>
              <div className="muted">رمز الحجز: {b.code}</div>
            </div>
          </div>

          <div className="inv-meta" style={{ background: "rgba(14,94,78,.05)", borderRadius: 12, padding: "10px 14px" }}>
            <div><b>العميلة:</b> {b.client_name} — <span dir="ltr">{b.client_phone}</span></div>
            <div style={{ textAlign: "left" }}>
              <span className={`bdg ${b.status}`}>{STATUS_AR[b.status]}</span>{" "}
              <span className={`bdg ${b.payment_status}`}>{PAY_AR[b.payment_status]}</span>
            </div>
          </div>

          <div className="table-wrap" style={{ marginTop: 14 }}>
            <table style={{ minWidth: 0 }}>
              <thead><tr><th>الخدمة</th><th style={{ textAlign: "left" }}>السعر</th></tr></thead>
              <tbody>
                {items.map((it, i) => (
                  <tr key={i}>
                    <td style={{ whiteSpace: "normal" }}>{it.name}</td>
                    <td style={{ textAlign: "left" }}>{SAR(it.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="inv-totals">
            <div className="line"><span>الإجمالي قبل الضريبة</span><b>{SAR(net)}</b></div>
            <div className="line"><span>ضريبة القيمة المضافة (15%)</span><b>{SAR(vat)}</b></div>
            <div className="line grand"><span>الإجمالي شامل الضريبة</span><span>{SAR(total)}</span></div>
            {b.payment_method ? <div className="line note"><span>وسيلة الدفع</span><span>{b.payment_method}</span></div> : null}
          </div>

          <div className="inv-qr">
            <div className="q" dangerouslySetInnerHTML={{ __html: QrSvg(b64) }} />
            <div className="note">
              رمز الاستجابة السريعة وفق متطلبات هيئة الزكاة والضريبة والجمارك للفواتير المبسطة
              (اسم البائع، الرقم الضريبي، الطابع الزمني، الإجمالي، ضريبة القيمة المضافة).
            </div>
          </div>
          <p className="inv-note">هذه الفاتورة صادرة إلكترونيًا من منصة الصادق — تُحفظ تلقائيًا مع سجل الحجوزات.</p>
        </div>

        <div className="inv-actions">
          <button className="btn" onClick={() => window.print()}>🖨️ طباعة / حفظ PDF</button>
          <Link to="/dashboard" className="btn btn-ghost inv-back">عودة للداشبورد</Link>
        </div>
      </div>
    </div>
  );
}
