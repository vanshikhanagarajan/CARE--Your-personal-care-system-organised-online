begin;
-- Reuse the existing owner policies, per-period uniqueness, and compound
-- foreign keys that cascade shelf removal to routine steps.
alter table public.products add column if not exists evidence jsonb not null default '{}';
alter table public.routines add column if not exists name text,
 add column if not exists generation_method text check(generation_method in ('rules','assisted','edited'));
alter table public.routine_steps add column if not exists category text,
 add column if not exists frequency text,
 add column if not exists days text[],
 add column if not exists reason text,
 add column if not exists warnings text[],
 add column if not exists reminder text;
alter table public.routines enable row level security;
alter table public.routine_steps enable row level security;

create or replace function public.care_save_plan(steps jsonb, method text)
returns void language plpgsql security invoker set search_path='' as $$
declare
 owner_id uuid := auth.uid();
 slot text;
 rid uuid;
begin
 if owner_id is null then raise insufficient_privilege; end if;
 if steps is null or jsonb_typeof(steps)<>'array' or jsonb_array_length(steps)>150
   or method is null or method not in ('rules','assisted','edited') then raise exception 'Invalid plan'; end if;
 if exists(select 1 from jsonb_array_elements(steps) s
    where coalesce(s->>'period','') not in ('morning','evening','weekly')
      or coalesce(s->>'category','') not in ('skincare','haircare','body-care','oral-care','personal-hygiene')
      or coalesce(jsonb_array_length(s->'days'),0) not between 1 and 7
      or not (s->'days' <@ '["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]'::jsonb)
      or coalesce(length(s->>'instructions'),0) not between 1 and 1000)
   then raise exception 'Invalid step'; end if;
 perform pg_advisory_xact_lock(hashtextextended(owner_id::text,0));
 foreach slot in array array['morning','evening','weekly'] loop
   insert into public.routines(user_id,period,name,generation_method)
   values(owner_id,slot,initcap(slot)||' routine',method)
   on conflict(user_id,period) do update set name=excluded.name,generation_method=excluded.generation_method
   returning id into rid;
   delete from public.routine_steps where user_id=owner_id and routine_id=rid;
   insert into public.routine_steps(user_id,routine_id,position,user_product_id,instructions,
     category,frequency,days,reason,warnings,reminder)
   select owner_id,rid,row_number() over(order by n),(s->>'id')::uuid,s->>'instructions',
     s->>'category',s->>'frequency',array(select jsonb_array_elements_text(s->'days')),
     s->>'reason',array(select jsonb_array_elements_text(s->'warnings')),s->>'reminder'
   from jsonb_array_elements(steps) with ordinality input(s,n) where s->>'period'=slot;
 end loop;
end $$;
revoke all on function public.care_save_plan(jsonb,text) from public,anon;
grant execute on function public.care_save_plan(jsonb,text) to authenticated;
commit;
