alter table shop_members add column if not exists short_code text not null default '';

create table if not exists shop_decisions (
  id text primary key,
  shop_id text not null references shops (id) on delete cascade,
  user_id text not null,
  person text not null default '',
  doc_kind text not null,
  doc_id text not null,
  doc_label text not null default '',
  place text not null,
  summary text not null,
  phone_text text not null default '',
  shop_text text not null default '',
  op_id text not null default '',
  payload text not null default '',
  allow_phone boolean not null default false,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create index if not exists shop_decisions_shop_idx on shop_decisions (shop_id, status, created_at desc);
create unique index if not exists shop_decisions_op_idx on shop_decisions (shop_id, op_id) where op_id <> '';
