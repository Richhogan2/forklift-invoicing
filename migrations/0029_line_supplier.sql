alter table parts_order_lines add column if not exists supplier text not null default '';
