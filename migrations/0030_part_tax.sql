alter table part_lines add column if not exists taxable boolean not null default true;
