create table if not exists companies (
  id text primary key,
  shop_id text not null references shops (id) on delete cascade,
  name text not null,
  phone text not null default '',
  email text not null default '',
  street text not null default '',
  state text not null default '',
  zip text not null default '',
  contact_name text not null default '',
  contact_phone text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists companies_shop_idx on companies (shop_id, name);
