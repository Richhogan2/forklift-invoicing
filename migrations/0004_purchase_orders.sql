alter table shops add column if not exists next_po integer not null default 1050;

create table if not exists purchase_orders (
  id text primary key,
  shop_id text not null references shops (id) on delete cascade,
  number integer not null,
  description text not null,
  price double precision not null,
  status text not null default 'open',
  job_id text references jobs (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (shop_id, number)
);

create index if not exists purchase_orders_shop_idx on purchase_orders (shop_id, created_at desc);
