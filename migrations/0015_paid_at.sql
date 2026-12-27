alter table jobs add column if not exists paid_at timestamptz;
alter table parts_orders add column if not exists paid_at timestamptz;
