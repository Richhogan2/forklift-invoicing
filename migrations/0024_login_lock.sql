create table if not exists login_attempts (
  ip text primary key,
  failures integer not null default 0,
  locked_until timestamptz
);
