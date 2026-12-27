alter table purchase_orders add column if not exists cost numeric not null default 0;
alter table purchase_orders add column if not exists markup numeric not null default 0;
alter table parts_order_lines add column if not exists cost numeric not null default 0;
alter table parts_order_lines add column if not exists markup numeric not null default 0;
