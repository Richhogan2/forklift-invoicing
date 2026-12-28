alter table labor_lines add column if not exists added_at timestamptz;
alter table jobs add column if not exists linked_by text not null default '';
alter table parts_orders add column if not exists creator_initials text not null default '';
