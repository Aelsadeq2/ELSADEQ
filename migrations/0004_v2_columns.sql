-- الصادق v2.0 — القفزة الجزئية: فواتير ZATCA + واتساب تلقائي مجاني
ALTER TABLE tenants ADD COLUMN vat_number TEXT NOT NULL DEFAULT '';
ALTER TABLE tenants ADD COLUMN whatsapp_provider TEXT NOT NULL DEFAULT '';
ALTER TABLE tenants ADD COLUMN whatsapp_apikey TEXT NOT NULL DEFAULT '';
