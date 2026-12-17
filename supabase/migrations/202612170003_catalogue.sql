begin;
set local search_path = public;
alter table products alter column category_slug drop not null,
 add image_url text, add markets text[] not null default '{}',
 add source_categories text[] not null default '{}';
alter table ingredients add common_name text, add regulatory_references text[] not null default '{}';
create function care_key(v text) returns text language sql immutable strict
set search_path='' as $$select lower(trim(regexp_replace(v,'[[:space:]]+',' ','g')))$$;
create unique index care_inci on ingredients(care_key(inci_name));
create unique index care_alias on ingredient_aliases(care_key(alias),ingredient_id);
create index care_labels on product_ingredients(care_key(label_text));
create table ingredient_source_records (
 id uuid primary key default gen_random_uuid(),
 ingredient_id uuid not null references ingredients on delete cascade,
 source_id uuid not null references data_sources,
 source_url text not null, retrieved_at timestamptz not null,
 details jsonb not null, unique(ingredient_id,source_id,source_url,retrieved_at)
);
create index ingredient_sources on ingredient_source_records(source_id);
alter table ingredient_source_records enable row level security;
revoke all on ingredient_source_records from public,anon,authenticated;
grant select on ingredient_source_records to authenticated;
create policy reference_read on ingredient_source_records for select to authenticated using(true);
grant select,insert,update,delete on ingredients,ingredient_aliases,ingredient_source_records,
 products,product_ingredients,product_source_records,data_sources to service_role;

-- An ambiguous alias, including a collision with a canonical name, stays unresolved.
create function care_match(label text) returns uuid language sql stable security invoker set search_path=public as $$
 select case when count(*)=1 then min(id::text)::uuid end from (
 select id from ingredients where care_key(inci_name)=care_key(label)
 union select ingredient_id from ingredient_aliases where care_key(alias)=care_key(label)
 ) matches
$$;
create function care_ingest(kind text, records jsonb) returns setof uuid
language plpgsql security invoker set search_path=public as $$
declare r jsonb; sid uuid; item uuid; rec uuid; stamp timestamptz; labels text[]; old_cid bigint;
begin
 if kind not in ('product','reference','compound') or jsonb_array_length(records)>500 then
   raise exception 'invalid batch'; end if;
 for r in select value from jsonb_array_elements(records) loop
   stamp := (r->>'retrieved_at')::timestamptz;
   select id into sid from data_sources where name=r->>'source';
   if sid is null then
     insert into data_sources(name,url,license_notes) values(r->>'source',r->>'origin',r->>'license')
     on conflict(name) do update set name=excluded.name returning id into sid;
   end if;
   if kind='product' then
     insert into products(name,brand,barcode,category_slug,ingredient_text,image_url,markets,source_categories)
     values(r->>'name',r->>'brand',r->>'barcode',r->>'category_slug',r->>'ingredient_text',r->>'image_url',
       array(select jsonb_array_elements_text(r->'markets')),array(select jsonb_array_elements_text(r->'source_categories')))
     on conflict(barcode) do nothing returning id into item;
     if item is null then
       select id into item from products where barcode=r->>'barcode';
     else
       insert into product_source_records(product_id,source_id,external_id,source_url,retrieved_at)
       values(item,sid,r->>'barcode',r->>'source_url',stamp) returning id into rec;
       insert into product_ingredients(product_id,position,ingredient_id,label_text,source_record_id)
       select item,n,care_match(label),label,rec from jsonb_array_elements_text(r->'labels') with ordinality a(label,n);
     end if;
   else
     if kind='reference' then
       insert into ingredients(inci_name,common_name,cas_number,ec_number,cosmetic_functions,regulatory_references,source_id,source_url,retrieved_at)
       values(r->>'inci_name',r->>'common_name',r->>'cas_number',r->>'ec_number',
         array(select jsonb_array_elements_text(r->'functions')),array(select jsonb_array_elements_text(r->'regulatory_references')),
         sid,r->>'source_url',stamp)
       on conflict(care_key(inci_name)) do update set
         common_name=coalesce(excluded.common_name,ingredients.common_name),
         cas_number=coalesce(ingredients.cas_number,excluded.cas_number),
         ec_number=coalesce(ingredients.ec_number,excluded.ec_number),
         cosmetic_functions=case when cardinality(excluded.cosmetic_functions)>0 then excluded.cosmetic_functions else ingredients.cosmetic_functions end,
         regulatory_references=case when cardinality(excluded.regulatory_references)>0 then excluded.regulatory_references else ingredients.regulatory_references end
       returning id into item;
       labels := array(select distinct care_key(x) from jsonb_array_elements_text(r->'aliases') x);
       insert into ingredient_aliases(ingredient_id,alias,source_id,source_url,retrieved_at)
       select item,x,sid,r->>'source_url',stamp from jsonb_array_elements_text(r->'aliases') x on conflict do nothing;
       update product_ingredients set ingredient_id=care_match(label_text)
         where care_key(label_text)=any(array_append(labels,care_key(r->>'inci_name')));
     else
       item := (r->>'ingredient_id')::uuid;
       select pubchem_cid into strict old_cid from ingredients where id=item for update;
       if old_cid is not null and old_cid<>(r->>'cid')::bigint then raise exception 'conflicting CID'; end if;
       update ingredients set pubchem_cid=(r->>'cid')::bigint where id=item;
     end if;
     insert into ingredient_source_records(ingredient_id,source_id,source_url,retrieved_at,details)
     values(item,sid,r->>'source_url',stamp,r) on conflict do nothing;
   end if;
   return next item;
 end loop;
end $$;
revoke all on function care_ingest(text,jsonb) from public,anon,authenticated;
grant execute on function care_ingest(text,jsonb) to service_role;
revoke all on function care_match(text) from public,anon;
grant execute on function care_match(text) to authenticated,service_role;
commit;
