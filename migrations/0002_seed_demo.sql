-- الصادق — بيانات صالون تجريبي للعرض الحي (بلا compound SELECT — توافق D1)
INSERT INTO tenants (slug, name, city, phone, plan, status, trial_ends_at, payment_config)
VALUES (
  'demo', 'صالون الأناقة (تجريبي)', 'الرياض', '0550000001', 'growth', 'active', '',
  '{"methods":[{"id":"cash","label":"نقدي في المركز","enabled":true,"account":""},{"id":"bank","label":"تحويل بنكي","enabled":true,"account":"الراجحي — SA0380000000608010167519"},{"id":"wallet","label":"محفظة إلكترونية","enabled":false,"account":""},{"id":"link","label":"رابط بوابة دفع","enabled":false,"account":""}]}'
);

INSERT INTO services (tenant_id, name, price, minutes) VALUES ((SELECT id FROM tenants WHERE slug = 'demo'), 'قص وتصفيف شعر', 120, 45);
INSERT INTO services (tenant_id, name, price, minutes) VALUES ((SELECT id FROM tenants WHERE slug = 'demo'), 'حمام مغربي ملكي', 250, 90);
INSERT INTO services (tenant_id, name, price, minutes) VALUES ((SELECT id FROM tenants WHERE slug = 'demo'), 'مكياج مناسبات', 300, 60);
INSERT INTO services (tenant_id, name, price, minutes) VALUES ((SELECT id FROM tenants WHERE slug = 'demo'), 'بديكير ومنيكير', 150, 60);
INSERT INTO services (tenant_id, name, price, minutes) VALUES ((SELECT id FROM tenants WHERE slug = 'demo'), 'بوتوكس ومعالجات الشعر', 500, 120);
INSERT INTO services (tenant_id, name, price, minutes) VALUES ((SELECT id FROM tenants WHERE slug = 'demo'), 'جلسة ليزر صغيرة', 200, 30);

INSERT INTO working_hours (tenant_id, weekday, open_time, close_time, closed) VALUES ((SELECT id FROM tenants WHERE slug = 'demo'), 0, '10:00', '22:00', 0);
INSERT INTO working_hours (tenant_id, weekday, open_time, close_time, closed) VALUES ((SELECT id FROM tenants WHERE slug = 'demo'), 1, '10:00', '22:00', 0);
INSERT INTO working_hours (tenant_id, weekday, open_time, close_time, closed) VALUES ((SELECT id FROM tenants WHERE slug = 'demo'), 2, '10:00', '22:00', 0);
INSERT INTO working_hours (tenant_id, weekday, open_time, close_time, closed) VALUES ((SELECT id FROM tenants WHERE slug = 'demo'), 3, '10:00', '22:00', 0);
INSERT INTO working_hours (tenant_id, weekday, open_time, close_time, closed) VALUES ((SELECT id FROM tenants WHERE slug = 'demo'), 4, '10:00', '22:00', 0);
INSERT INTO working_hours (tenant_id, weekday, open_time, close_time, closed) VALUES ((SELECT id FROM tenants WHERE slug = 'demo'), 5, '10:00', '22:00', 1);
INSERT INTO working_hours (tenant_id, weekday, open_time, close_time, closed) VALUES ((SELECT id FROM tenants WHERE slug = 'demo'), 6, '10:00', '22:00', 0);
