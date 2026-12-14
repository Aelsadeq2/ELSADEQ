/* =====================================================================
   _lib.js — الصادق: مكتبة الأمن والجلسات المشتركة
   العقد: أصل السيرفر فقط + حد معدل + تحقق صارم من كل حقل + جلسات JWT
   ===================================================================== */
const enc = new TextEncoder();

export function securityJson(status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function strictParse(request, maxBytes = 4096) {
  const ct = (request.headers.get("Content-Type") || "").toLowerCase();
  if (!ct.startsWith("application/json")) throw new Error("BAD_BODY");
  const raw = await request.text();
  if (!raw.length || raw.length > maxBytes) throw new Error("BAD_BODY");
  const body = JSON.parse(raw);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("BAD_BODY");
  return body;
}

export function originOk(request, env) {
  const origin = request.headers.get("Origin") || "";
  const site = env.SITE_ORIGIN || "";
  return site.length > 0 && origin === site;
}

/** حد معدل على KV — max طلبات لكل IP خلال windowSec */
export async function rateOk(kv, ip, key, max, windowSec = 600) {
  if (!kv) return true;
  const k = `rt:${key}:${ip}`;
  const cur = parseInt((await kv.get(k)) || "0", 10);
  if (cur >= max) return false;
  await kv.put(k, String(cur + 1), { expirationTtl: windowSec });
  return true;
}

/* ---------- تحقق المدخلات ---------- */
const CTRL = /[\u0000-\u001f\u007f]/g;
const BIDI = /[\u202a-\u202e\u2066-\u2069]/g;

export function vInfo(s, max = 120) {
  if (s === undefined || s === null || s === "") return "";
  const out = String(s).replace(CTRL, " ").replace(BIDI, "").replace(/\s+/g, " ").trim();
  return out.length > 0 && out.length <= max ? out : null;
}
export function vEmail(s) {
  const out = String(s || "").trim().toLowerCase();
  return /^[a-z0-9._%+-]{1,64}@[a-z0-9.-]{2,63}\.[a-z]{2,12}$/.test(out) ? out : null;
}
export function vPassword(s) {
  const out = String(s || "");
  return out.length >= 8 && out.length <= 72 ? out : null;
}
export function vName(s, max = 60) {
  if (typeof s !== "string") return null;
  const out = s.replace(CTRL, " ").replace(BIDI, "").replace(/\s+/g, " ").trim();
  return /^[\u0621-\u065Fa-zA-Z '’\.-]{2,60}$/.test(out) ? out : null;
}
/** جوال سعودي 05XXXXXXXX */
export function vPhone(p) {
  let s = String(p || "").replace(/[^\d]/g, "");
  s = s.replace(/^966/, "0").replace(/^5(?=\d{8}$)/, "05");
  return /^05\d{8}$/.test(s) ? s : null;
}
/** جوال دولي حر (تسجيل الصالون / قائمة الانتظار) */
export function vPhoneAny(p) {
  const s = String(p || "").replace(/[^\d+]/g, "");
  return /^\+?\d{9,15}$/.test(s) ? s : null;
}
export function vDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) ? String(s) : null; }
export function vTime(s) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || "")) ? String(s) : null; }
export function vSlug(s) { return /^[a-z0-9][a-z0-9-]{2,20}$/.test(String(s || "")) ? String(s) : null; }
export function vMoney(n, min = 0, max = 50000) {
  const x = Number(n);
  return Number.isFinite(x) && x >= min && x <= max ? Math.round(x * 100) / 100 : null;
}
export function vMinutes(n) {
  const x = Number(n);
  return Number.isInteger(x) && x >= 5 && x <= 600 ? x : null;
}

/* ---------- كلمات المرور: PBKDF2-SHA256 × 100000 ---------- */
function buf2hex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function hashPassword(pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 }, key, 256);
  return { salt: buf2hex(salt), hash: buf2hex(bits) };
}
export async function verifyPassword(pw, saltHex, hashHex) {
  const salt = new Uint8Array((saltHex.match(/.{2}/g) || []).map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 }, key, 256);
  return buf2hex(bits) === hashHex;
}

/* ---------- جلسات JWT HS256 بكوكي HttpOnly ---------- */
function b64url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlJson(obj) { return b64url(enc.encode(JSON.stringify(obj))); }
function b64urlToBytes(s) {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
async function hmacKey(secret) {
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signSession(payload, secret, ttlSec = 604800) {
  const body = { ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec };
  const data = `${b64urlJson({ alg: "HS256", typ: "JWT" })}.${b64urlJson(body)}`;
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(data));
  return `${data}.${b64url(sig)}`;
}

export async function verifySession(token, secret) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) return null;
  const data = `${parts[0]}.${parts[1]}`;
  const ok = await crypto.subtle.verify("HMAC", await hmacKey(secret), b64urlToBytes(parts[2]), enc.encode(data));
  if (!ok) return null;
  let payload;
  try { payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1]))); } catch { return null; }
  if (!payload || typeof payload.exp !== "number" || payload.exp < Math.floor(Date.now() / 1000)) return null;
  return payload;
}

export function sessionCookie(token) {
  return `esq_session=${token}; HttpOnly; Secure; Path=/; Max-Age=604800; SameSite=Lax`;
}
export function clearCookie() {
  return "esq_session=; HttpOnly; Secure; Path=/; Max-Age=0; SameSite=Lax";
}

/** المستخدم الحالي من الكوكي + قراءة صفّه من D1 (الدور الحقيقي لحظة الطلب) */
export async function getAuth(request, env) {
  const cookie = request.headers.get("Cookie") || "";
  const m = cookie.match(/(?:^|;\s*)esq_session=([^;]+)/);
  if (!m) return null;
  const payload = await verifySession(m[1], env.SESSION_SECRET);
  if (!payload || !payload.uid) return null;
  const row = await env.DB.prepare(
    `SELECT u.id, u.tenant_id, u.email, u.role, u.name,
            t.slug AS tenant_slug, t.name AS tenant_name, t.status AS tenant_status, t.plan AS tenant_plan
     FROM users u LEFT JOIN tenants t ON t.id = u.tenant_id
     WHERE u.id = ?`
  ).bind(payload.uid).first();
  return row || null;
}

/** حراسة الصالون: أي نقطة تحتاج tenant_id (المشرف العام ليس له) */
export function requireTenant(me) {
  return me && me.tenant_id ? me : null;
}
