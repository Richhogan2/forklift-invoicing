alter table shops alter column labor_rate set default 135;
update shops set labor_rate = 135 where labor_rate = 125;
update labor_lines set rate = 135 where rate = 125;
