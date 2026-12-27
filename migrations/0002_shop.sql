create table if not exists shops (
  id text primary key,
  name text not null default '',
  phone text not null default '',
  email text not null default '',
  labor_rate double precision not null default 135,
  tax_percent double precision not null default 0,
  next_number integer not null default 1001,
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists shop_members (
  shop_id text not null references shops (id) on delete cascade,
  user_id text not null,
  primary key (shop_id, user_id)
);

create index if not exists shop_members_user_idx on shop_members (user_id);

create table if not exists jobs (
  id text primary key,
  shop_id text not null references shops (id) on delete cascade,
  number integer not null,
  customer_name text not null,
  company text not null default '',
  phone text not null,
  email text not null,
  description text not null,
  work_notes text not null default '',
  status text not null,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  tax_percent double precision not null default 0,
  signature text,
  signed_at timestamptz,
  unique (shop_id, number)
);

create index if not exists jobs_shop_idx on jobs (shop_id, created_at desc);

create table if not exists labor_lines (
  id text primary key,
  job_id text not null references jobs (id) on delete cascade,
  position integer not null,
  description text not null default '',
  hours double precision not null default 0,
  rate double precision not null default 0
);

create index if not exists labor_lines_job_idx on labor_lines (job_id, position);

create table if not exists part_lines (
  id text primary key,
  job_id text not null references jobs (id) on delete cascade,
  position integer not null,
  part_number text not null default '',
  description text not null default '',
  qty double precision not null default 0,
  price double precision not null default 0
);

create index if not exists part_lines_job_idx on part_lines (job_id, position);
