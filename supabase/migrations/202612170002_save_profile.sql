begin;
-- A single transaction saves both the profile and the free-text exclusions.
create function public.save_profile(p_name text,p_preferences jsonb,p_allergies text[],p_avoid text[])
returns void language plpgsql security invoker set search_path='' as $$
declare owner_id uuid := auth.uid();
begin
 if owner_id is null then raise insufficient_privilege; end if;
 insert into public.user_profiles(user_id,full_name,preferences)
 values(owner_id,p_name,p_preferences)
 on conflict(user_id) do update set full_name=excluded.full_name, preferences=excluded.preferences;
 delete from public.user_exclusions where user_id=owner_id and
 ((kind='allergies' and not(label=any(coalesce(p_allergies,'{}')))) or
 (kind='avoid' and not(label=any(coalesce(p_avoid,'{}')))));
 insert into public.user_exclusions(user_id,kind,label)
 select owner_id,'allergies',unnest(p_allergies)
 union all select owner_id,'avoid',unnest(p_avoid)
 on conflict do nothing;
end $$;
revoke all on function public.save_profile(text,jsonb,text[],text[]) from public,anon;
grant execute on function public.save_profile(text,jsonb,text[],text[]) to authenticated;
commit;
