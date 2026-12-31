create table if not exists non_billable (
  id text primary key,
  shop_id text not null references shops (id) on delete cascade,
  user_id text not null,
  day text not null,
  hours double precision not null default 0,
  description text not null default '',
  created_at timestamptz not null default now(),
  unique (shop_id, user_id, day)
);

create index if not exists non_billable_shop_day_idx on non_billable (shop_id, day);
