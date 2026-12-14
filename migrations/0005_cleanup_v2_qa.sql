-- تنظيف بيانات QA v2 — يُحتفظ بـ: صالون الأناقة التجريبي + حساب المشرف علي فقط
DELETE FROM booking_items WHERE booking_id IN (SELECT id FROM bookings WHERE client_phone = '0542050944');
DELETE FROM bookings WHERE client_phone = '0542050944';
DELETE FROM clients WHERE phone = '0542050944';
DELETE FROM booking_items WHERE booking_id IN (SELECT id FROM bookings WHERE tenant_id IN (SELECT id FROM tenants WHERE name NOT LIKE '%الأناقة%'));
DELETE FROM bookings WHERE tenant_id IN (SELECT id FROM tenants WHERE name NOT LIKE '%الأناقة%');
DELETE FROM clients WHERE tenant_id IN (SELECT id FROM tenants WHERE name NOT LIKE '%الأناقة%');
DELETE FROM services WHERE tenant_id IN (SELECT id FROM tenants WHERE name NOT LIKE '%الأناقة%');
DELETE FROM staff WHERE tenant_id IN (SELECT id FROM tenants WHERE name NOT LIKE '%الأناقة%');
DELETE FROM working_hours WHERE tenant_id IN (SELECT id FROM tenants WHERE name NOT LIKE '%الأناقة%');
DELETE FROM users WHERE email LIKE 'qa-%';
DELETE FROM tenants WHERE name NOT LIKE '%الأناقة%';
DELETE FROM waitlist WHERE phone = '0542050944';
