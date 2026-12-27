alter table jobs add column if not exists qb_sent_hash text;
alter table parts_orders add column if not exists qb_sent_hash text;
