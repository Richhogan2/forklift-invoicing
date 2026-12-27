alter table labor_lines add column if not exists added_by text not null default '';
alter table part_lines add column if not exists added_by text not null default '';
