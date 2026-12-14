/* =====================================================================
   مكونات مشتركة v2 — Toasts, Modal, رسوم SVG (Spark/Bars/Donut), هوية
   ===================================================================== */
import React, { createContext, useContext, useState, useCallback, useEffect } from "react";

/* ---------- نظام التنبيهات المنبثقة ---------- */
const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((text, kind = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            <span>{t.kind === "ok" ? "✓" : t.kind === "warn" ? "⚠️" : "✕"}</span> {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/* ---------- نافذة منبثقة ---------- */
export function Modal({ open, onClose, title, children, width = 500 }) {
  useEffect(() => {
    const esc = (e) => { if (e.key === "Escape") onClose(); };
    if (open) document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" style={{ maxWidth: width }}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="x" onClick={onClose} aria-label="إغلاق">✕</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

/* ---------- خط بياني مصغّر ---------- */
export function Spark({ points, height = 36, width = 130, color = "#0E5E4E" }) {
  if (!points || points.length < 2) return <div className="spark-empty" style={{ width, height }} />;
  const max = Math.max(...points, 1);
  const pts = points.map((p, i) => [
    (i / (points.length - 1)) * (width - 6) + 3,
    height - 4 - (p / max) * (height - 10),
  ]);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="spark" aria-hidden="true">
      <polygon points={`3,${height - 2} ${line} ${width - 3},${height - 2}`} fill={color} opacity="0.10" />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r="3" fill={color} />
    </svg>
  );
}

/* ---------- مخطط أعمدة ---------- */
export function Bars({ data, height = 200, fmt = (v) => v }) {
  if (!data || !data.length) return null;
  const max = Math.max(...data.map((d) => d.v), 1);
  return (
    <div className="bars" style={{ height: height + 34 }}>
      {data.map((d, i) => (
        <div className="bar-col" key={i} title={`${d.label}: ${fmt(d.v)}`}>
          <div className="bar-val">{d.v > 0 ? fmt(d.v) : ""}</div>
          <div className="bar" style={{ height: `${Math.max((d.v / max) * 100, d.v > 0 ? 4 : 1.5)}%` }} />
          <div className="bar-lbl">{d.label}</div>
        </div>
      ))}
    </div>
  );
}

/* ---------- حلقة توزيع ---------- */
const DONUT_COLORS = { pending: "#B7791F", confirmed: "#1B7F4D", done: "#0E5E4E", cancelled: "#B3372F", no_show: "#8B5E3C" };
const DONUT_AR = { pending: "بانتظار التأكيد", confirmed: "مؤكد", done: "منجز", cancelled: "ملغي", no_show: "لم تحضر" };
export function Donut({ segments, size = 150 }) {
  const list = segments.filter((s) => s.v > 0);
  const total = list.reduce((a, s) => a + s.v, 0);
  if (!total) return <p className="note">لا توجد حجوزات خلال 30 يومًا.</p>;
  const r = 54, c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="donut-wrap">
      <svg width={size} height={size} viewBox="0 0 140 140" aria-hidden="true">
        <circle cx="70" cy="70" r={r} fill="none" stroke="rgba(18,33,28,.07)" strokeWidth="16" />
        {list.map((s, i) => {
          const frac = s.v / total;
          const el = (
            <circle
              key={i} cx="70" cy="70" r={r} fill="none"
              stroke={DONUT_COLORS[s.k] || "#5D6B64"} strokeWidth="16"
              strokeDasharray={`${(frac * c).toFixed(1)} ${c.toFixed(1)}`}
              strokeDashoffset={(-acc * c).toFixed(1)}
              transform="rotate(-90 70 70)"
            />
          );
          acc += frac;
          return el;
        })}
        <text x="70" y="66" textAnchor="middle" className="donut-num">{total}</text>
        <text x="70" y="82" textAnchor="middle" className="donut-lbl">حجز · 30 يوم</text>
      </svg>
      <div className="legend">
        {list.map((s, i) => (
          <span key={i}><i style={{ background: DONUT_COLORS[s.k] || "#5D6B64" }} /> {DONUT_AR[s.k] || s.k} — {s.v}</span>
        ))}
      </div>
    </div>
  );
}

/* ---------- حقول وهوية ---------- */
export function Field({ label, children, hint }) {
  return (
    <div className="field">
      {label ? <label>{label}</label> : null}
      {children}
      {hint ? <span className="note">{hint}</span> : null}
    </div>
  );
}

export function Logo({ size = 40 }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="esq-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0E5E4E" />
          <stop offset="1" stopColor="#062620" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#esq-g)" />
      <path d="M32 12 L48 32 L32 52 L16 32 Z" fill="none" stroke="#C9A227" strokeWidth="3" />
      <circle cx="32" cy="32" r="7" fill="#C9A227" />
    </svg>
  );
}

export function Brand({ size = 40, light = false }) {
  return (
    <span className="brand" style={light ? { color: "#fff" } : undefined}>
      <Logo size={size} />
      <span>الصادق <small style={{ opacity: 0.7, fontWeight: 600 }}>ELSADEQ</small></span>
    </span>
  );
}

export const WD = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
export const WD_SHORT = ["أحد", "إثن", "ثلا", "أرب", "خمي", "جمع", "سبت"];

export const STATUS_AR = { pending: "بانتظار التأكيد", confirmed: "مؤكد", done: "منجز", cancelled: "ملغي", no_show: "لم تحضر" };
export const PAY_AR = { unpaid: "غير مدفوع", deposit_paid: "عربون مدفوع", paid: "مدفوع" };
