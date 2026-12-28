alter table jobs add column if not exists assigned_user_id text not null default '';
alter table jobs add column if not exists assigned_name text not null default '';
