alter table jobs add column if not exists city text not null default '';
alter table companies add column if not exists city text not null default '';
alter table parts_orders add column if not exists city text not null default '';
