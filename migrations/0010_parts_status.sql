alter table parts_orders add column if not exists order_status text not null default 'not_ordered';
