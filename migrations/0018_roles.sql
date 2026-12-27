alter table shop_members add column if not exists role text not null default 'tech';

update shop_members set role = 'owner'
where (shop_id, user_id) in (
  select shop_id, min(user_id) from shop_members group by shop_id having count(*) = 1
)
and shop_id not in (select shop_id from shop_members where role = 'owner');

create table if not exists invite_attempts (
  user_id text primary key,
  failures integer not null default 0,
  locked_until timestamptz
);
