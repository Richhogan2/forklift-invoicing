alter table jobs add column if not exists creator_initials text not null default '';
alter table purchase_orders add column if not exists creator_initials text not null default '';
alter table jobs drop constraint if exists jobs_shop_id_number_key;
alter table purchase_orders drop constraint if exists purchase_orders_shop_id_number_key;
create unique index if not exists jobs_shop_initials_number_idx on jobs (shop_id, creator_initials, number);
create unique index if not exists purchase_orders_shop_initials_number_idx on purchase_orders (shop_id, creator_initials, number);
