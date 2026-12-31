alter table labor_lines add column if not exists warranty boolean not null default false;
alter table labor_lines add column if not exists after_hours boolean not null default false;
alter table shops add column if not exists after_hours_rate double precision not null default 200;
