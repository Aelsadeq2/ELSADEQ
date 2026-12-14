-- تنظيف بيانات QA من الإنتاج — يُحتفظ بـ: صالون الأناقة التجريبي + حساب المشرف علي
DELETE FROM booking_items WHERE booking_id IN (SELECT id FROM bookings WHERE client_phone = '0542050944');
DELETE FROM bookings WHERE client_phone = '0542050944';
DELETE FROM clients WHERE phone = '0542050944';
DELETE FROM services WHERE tenant_id IN (SELECT id FROM tenants WHERE name LIKE '%QA%' OR name LIKE 'صالون فحص%');
DELETE FROM working_hours WHERE tenant_id IN (SELECT id FROM tenants WHERE name LIKE '%QA%' OR name LIKE 'صالون فحص%');
DELETE FROM booking_items WHERE booking_id IN (SELECT id FROM bookings WHERE tenant_id IN (SELECT id FROM tenants WHERE name LIKE '%QA%' OR name LIKE 'صالون فحص%'));
DELETE FROM bookings WHERE tenant_id IN (SELECT id FROM tenants WHERE name LIKE '%QA%' OR name LIKE 'صالون فحص%');
DELETE FROM clients WHERE tenant_id IN (SELECT id FROM tenants WHERE name LIKE '%QA%' OR name LIKE 'صالون فحص%');
DELETE FROM users WHERE email LIKE 'qa-%';
DELETE FROM tenants WHERE name LIKE '%QA%' OR name LIKE 'صالون فحص%';
DELETE FROM waitlist WHERE phone = '0542050944';
