alter table part_lines add column if not exists no_charge boolean not null default false;
alter table jobs add column if not exists pm_price double precision not null default 0;
update jobs set pm_price = case pm_plan
  when 'lpg' then 200
  when 'electric' then 125
  when 'pallet' then 75
  else 0
end
where work_order_type = 'pm' and pm_price = 0;
