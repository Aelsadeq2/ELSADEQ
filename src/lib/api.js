/* عميل API — كل الطلبات بنفس الأصل مع الكوكي HttpOnly */
export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let j = null;
  try { j = await res.json(); } catch { /* رد غير JSON */ }
  if (!res.ok || !j || j.ok === false) {
    throw new Error((j && j.message) || "حدث خطأ — حاول مرة أخرى");
  }
  return j;
}

export const SAR = (n) => `${Number(n || 0).toLocaleString("en-US")} ر.س`;
