begin;
alter table public.products
 add column size_text text,
 add column description text,
 add column manufacturer_instructions text,
 add column materials text,
 add column ingredient_applicability text not null default 'applicable'
   check (ingredient_applicability in ('applicable','not_applicable')),
 add column verification_status text not null default 'unreviewed'
   check (verification_status in ('unreviewed','source_checked','manufacturer_verified')),
 add column seed_position smallint unique check (seed_position between 1 and 30);

-- Each manual entry belongs to one account. A linked product uses the existing
-- unique(user_id,product_id) constraint. Preserve zero-prefixed manual codes.
create unique index shelf_manual_barcode on public.user_products(user_id,custom_barcode)
 where product_id is null and custom_barcode is not null;
create unique index shelf_manual_name on public.user_products(user_id,public.care_key(custom_name))
 where product_id is null and custom_barcode is null;
commit;
