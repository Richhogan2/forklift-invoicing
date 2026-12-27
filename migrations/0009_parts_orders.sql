create table if not exists parts_orders (
  id text primary key,
  shop_id text not null references shops (id) on delete cascade,
  number integer not null,
  company_name text not null,
  phone text not null default '',
  email text not null default '',
  street text not null default '',
  state text not null default '',
  zip text not null default '',
  contact_name text not null default '',
  contact_phone text not null default '',
  part_description text not null,
  part_number text not null default '',
  part_price double precision not null,
  payment_type text not null,
  payment_detail text not null,
  created_at timestamptz not null default now(),
  unique (shop_id, number)
);

create index if not exists parts_orders_shop_idx on parts_orders (shop_id, created_at desc);

create table if not exists parts_order_lines (
  id text primary key,
  parts_order_id text not null references parts_orders (id) on delete cascade,
  position integer not null,
  part_number text not null default '',
  description text not null default '',
  qty double precision not null default 1,
  price double precision not null default 0
);

