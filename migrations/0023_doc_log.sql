create table if not exists doc_log (
  id text primary key,
  shop_id text not null references shops (id) on delete cascade,
  doc_kind text not null,
  doc_id text not null,
  user_id text not null default '',
  person text not null default '',
  initials text not null default '',
  action text not null default 'Updated',
  created_at timestamptz not null default now()
);

create index if not exists doc_log_doc_idx on doc_log (shop_id, doc_kind, doc_id, created_at desc);
