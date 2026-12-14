/* مكونات مشتركة صغيرة */
import React from "react";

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
