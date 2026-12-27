alter table parts_orders add column if not exists truck_make text not null default '';
alter table parts_orders add column if not exists truck_model text not null default '';
alter table parts_orders add column if not exists truck_serial text not null default '';
alter table parts_orders add column if not exists truck_sub_id text not null default '';
alter table parts_orders add column if not exists truck_mast text not null default '';
alter table parts_orders add column if not exists truck_engine_make text not null default '';
alter table parts_orders add column if not exists truck_engine_size text not null default '';
