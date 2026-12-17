-- Review before running in the Supabase SQL editor. Requires migrations 001–004.
-- Product names supplied by the owner. No package or formulation is verified.
-- Only demo membership changes on old products. Never reassign a shelf or routine.
begin;
set local search_path = pg_catalog, public;
set local lock_timeout = '5s';
lock table public.products, public.categories in share row exclusive mode;

create temporary table previous_demo (
  pos smallint primary key, id uuid unique, barcode text unique
) on commit drop;
-- Exact previous selection from products_seed_30.json.
insert into previous_demo values
  (1, '55e724c3-5114-4d6c-85b3-461c5ec620e7', '42164104'),
  (2, 'b586f8fc-d58d-49c6-a768-71f0a373d803', '8908028623022'),
  (3, 'acb038f9-2892-492d-9b1a-5e60e8816a6b', '0726684500062'),
  (4, '6a462c8b-f238-41ed-94e1-f1b09844bd79', '0769915195842'),
  (5, 'd56b9a9a-1a44-45ae-bb4f-488b83e50edd', '8809800940644'),
  (6, 'ae1f9d23-b8d4-4a11-b578-5e2d8971487b', '8904417315332'),
  (7, '8f965956-88a5-44df-a8fe-01f4d2cfdfce', '8909106035706'),
  (8, '089db4aa-3302-4caa-82e6-d12d0c3b5685', '8909106069442'),
  (9, '26d9b4ca-c12c-4b67-8aca-fec5633debc7', '6281006618466'),
  (10, '97db0d0d-dc89-4007-816d-9b1bc11d1db4', '8901247577039'),
  (11, '0a8eab71-8b7a-4e49-8eca-26adb4e522f4', '8901088705622'),
  (12, '6b38c688-0cd6-4469-ab42-3856b7d095ea', '8904482501357'),
  (13, 'b73291d4-1755-4687-8ac9-fc1a91bf8021', '8909106056299'),
  (14, '149c2977-bb8d-4da3-a6db-90f461cf333f', '8901030682261'),
  (15, 'b8500caf-d99b-427a-ac75-d9ab3892cd9a', '8904430205092'),
  (16, '145cef04-41da-4e44-8a8e-afcb736b797b', '6291109356400'),
  (17, 'ed8a031a-2805-497d-a145-086c124a9d4b', '8901765090911'),
  (18, 'b66efc28-74c4-4428-a031-5bc0ea1df5ee', '8720182263131'),
  (19, '6d182a1d-a96c-474f-884e-e0e15c685499', '8901314765314'),
  (20, '061439c4-fd33-41b8-9793-69218218b92a', '8906204450387'),
  (21, '308c51ce-4b16-49ee-b032-5da2ef5bb558', '8901571013272'),
  (22, '29f2c01b-285d-405d-bcb0-be31f096969f', '8906007750349'),
  (23, '41ec9d2e-921b-4432-ac58-e161e2c89517', '8901138847920'),
  (24, '691adb1a-3607-45d9-868e-27aa0b01ffc6', '8901207033209'),
  (25, '82a695d4-a9ac-4247-9d6e-808e04396a12', '8901396388760'),
  (26, '87c541eb-df0e-4341-aa20-ec572e8dd045', '8904362534338'),
  (27, '17aea138-e90b-4f5b-924e-0c7c599d89c0', '6291108451243'),
  (28, '77c85fc5-c67e-4b9d-a081-95305639532e', '59092308'),
  (29, '9effb0a1-4922-4a99-adcb-b88c18062f6f', '8901399028540'),
  (30, 'fefc77f4-8689-47d0-b602-ea8038e3ff53', '6281031270141');

create temporary table requested_demo (
  pos smallint primary key, id uuid unique, brand text, name text, slug text, applicability text
) on commit drop;
-- Stable new UUIDs make repeat runs independent of mutable display names.
insert into requested_demo values
  (1, '7eb2e99b-3fc8-4637-9841-bb8f7b98204a', 'Pond''s', 'Super Light Gel with Cera-Hyamino', 'moisturizer', 'applicable'),
  (2, 'f42330a1-c389-4eb6-b3fd-050c933282f5', 'Neutrogena', 'Deep Clean Facial Cleanser', 'cleanser', 'applicable'),
  (3, '31bcd01e-7681-4bb3-9916-ce6d20508e53', 'Bajaj', 'Nomarks Cream for Dry Skin', 'moisturizer', 'applicable'),
  (4, '9f1f9b07-bd5b-4246-a391-9dbc8e55ea4f', 'Plum', '15% Vitamin C Face Serum', 'serum', 'applicable'),
  (5, '593693b3-6612-4bcf-9e20-98ccfab92c69', 'Plum', '10% Niacinamide Face Serum', 'serum', 'applicable'),
  (6, 'e4f4d28f-4291-4eb7-a47e-6f44e1dc771c', 'Plum', 'SPF 50 Niacinamide Sunscreen', 'sunscreen', 'applicable'),
  (7, '758f09e6-b29c-4bef-a2b6-2aaa07484cb1', 'L''Oréal Professionnel', 'Absolut Repair 10-in-1 Oil', 'hair-oil', 'applicable'),
  (8, '20dfed8f-7ffe-4e2b-8560-11de0fb582c4', 'Kérastase', 'Blond Absolu Bain Ultra-Violet Shampoo', 'shampoo', 'applicable'),
  (9, 'e5085dd2-07cf-453e-b659-878ab5d4f90e', 'L''Oréal Paris', 'Hyaluron Moisture Conditioner', 'conditioner', 'applicable'),
  (10, 'f9f30e19-91ff-4e79-8a12-bd91f207b595', 'L''Oréal Professionnel', 'Absolut Repair Hair Mask', 'hair-treatment', 'applicable'),
  (11, '74054461-6058-4e8d-9e92-9a530c566cd1', 'L''Oréal Paris', 'Hyaluron Moisture Shampoo', 'shampoo', 'applicable'),
  (12, '7e9c65b8-5766-4754-a6eb-d237ec8a5e86', 'Be Bodywise', 'Hair Growth Serum Roll On', 'hair-treatment', 'applicable'),
  (13, 'd8bd42a4-1601-49c1-a7ae-9c4752b3b255', 'Plum', 'BodyLovin'' Petals On The Rocks Body Lotion', 'body-lotion', 'applicable'),
  (14, '2282d412-07af-4d31-9973-b28c7881cef9', 'Be Bodywise', '6% AHA BHA Underarm Roll On – Aqua', 'underarm-care', 'applicable'),
  (15, '8fa9f573-b39e-449d-9209-7552363a6485', 'Be Bodywise', 'Hyaluronic & Ceramide Body Wash', 'body-wash', 'applicable'),
  (16, '3fd6370d-9501-481f-9235-6ac414950fb0', 'Be Bodywise', '1% Salicylic Acid Body Wash', 'body-wash', 'applicable'),
  (17, 'ec87df19-df50-4d0b-8e8b-ddb24400fdc3', 'Be Bodywise', '10% Urea Body Lotion', 'body-lotion', 'applicable'),
  (18, '30ce2ade-dca8-4c53-a0b3-86c71959b9ec', 'Vaseline', 'Original Petroleum Jelly', 'body-care', 'applicable'),
  (19, 'c90667a8-8690-4d89-9c11-9165fbef8be1', 'Carriesan', 'Cavity Prevention Toothpaste', 'toothpaste', 'applicable'),
  (20, 'e58bc156-6fdf-455a-9b3d-eb3fdf785cf0', 'Sensodyne', 'Repair & Protect Toothpaste', 'toothpaste', 'applicable'),
  (21, '8a7fc0cd-2f0f-461f-8a0b-f8e30917dcfc', 'Colgate', 'Total Toothpaste', 'toothpaste', 'applicable'),
  (22, '4e882ced-7591-41ac-83ba-3f1a88388391', 'Listerine', 'Cool Mint Mouthwash', 'mouthwash', 'applicable'),
  (23, '2837e3b0-aa76-4511-bc14-fa326d6b7d50', 'Colgate', 'Slim Soft Toothbrush', 'toothbrush', 'not_applicable'),
  (24, '734dd564-7039-4fcd-9228-fb8dc27268b3', 'Oral-B', 'Essential Dental Floss', 'floss', 'not_applicable'),
  (25, '401150fb-c134-41b3-ad6d-c35fffe00571', 'Plush', 'Sanitary Pads', 'menstrual-care', 'not_applicable'),
  (26, '086a1a07-3b3c-4ffc-ad86-34180a23248f', 'Plush', 'Menstrual Cup', 'menstrual-care', 'not_applicable'),
  (27, '4ad862b8-cf15-42f0-a9e2-788e2ac6920e', 'Pee Safe', 'Natural Intimate Wash', 'intimate-wash', 'applicable'),
  (28, '62631e8f-6936-4cae-b76f-bbe96cf768a1', 'Pee Safe', 'Panty Liners', 'menstrual-care', 'not_applicable'),
  (29, 'b542ea2d-08fb-40ab-9525-163dc8c1273e', 'Plush', 'Tampons', 'menstrual-care', 'not_applicable'),
  (30, '64150d55-4ac3-4aa6-aa19-b7676a5b1fd6', 'Pee Safe', 'Feminine Intimate Wipes', 'wipes', 'applicable');

-- Keep existing slugs, parent relationships, access policies and constraints.
update public.categories set name='Personal Hygiene'
 where slug='personal-hygiene' and name in ('Personal hygiene','Intimate hygiene','Intimate Hygiene');
insert into public.categories(slug,name,parent_slug) values
 ('perfume','Perfume','body-care'),
 ('underarm-care','Underarm care','body-care'),
 ('intimate-wash','Intimate wash','personal-hygiene')
on conflict (slug) do nothing;

do $guard$
begin
  if exists (
    select 1 from public.products p where p.seed_position is not null
    and not exists (select 1 from previous_demo d where d.pos=p.seed_position and d.id=p.id and d.barcode=p.barcode)
    and not exists (select 1 from requested_demo d where d.pos=p.seed_position and d.id=p.id)
  ) then raise exception 'Unknown demo membership. Review the live selection before replacing it.'; end if;
  if exists (
    select 1 from public.products p join requested_demo d on p.id=d.id
    where p.seed_position is distinct from d.pos or p.brand is distinct from d.brand or p.name<>d.name or p.category_slug is distinct from d.slug
  ) then raise exception 'A proposed ID already exists with different data. Review manually.'; end if;
  if exists (
    select 1 from public.products p join requested_demo d on public.care_key(p.brand)=public.care_key(d.brand)
      and public.care_key(p.name)=public.care_key(d.name) and p.id<>d.id
  ) then raise exception 'An existing product has the same name and brand. Review the variant first.'; end if;
  if not exists (select 1 from public.categories where slug='perfume' and parent_slug='body-care')
    or not exists (select 1 from public.categories where slug='personal-hygiene' and name='Personal Hygiene' and parent_slug is null)
    then raise exception 'Unexpected category hierarchy'; end if;
end $guard$;

update public.products p set seed_position=null
from previous_demo d where p.id=d.id and p.barcode=d.barcode and p.seed_position=d.pos;

insert into public.products(id,brand,name,category_slug,seed_position,verification_status,ingredient_applicability)
select id,brand,name,slug,pos,'unreviewed',applicability from requested_demo
on conflict (id) do nothing;

do $check$
begin
  if (select count(*) from public.products where seed_position is not null)<>30
    or exists (
      select 1 from (values ('skincare'),('haircare'),('body-care'),('oral-care'),('personal-hygiene')) k(slug)
      where (select count(*) from public.products p join public.categories c on p.category_slug=c.slug
        where p.seed_position is not null and coalesce(c.parent_slug,c.slug)=k.slug)<>6
    ) then raise exception 'Expected six demo products in each of five categories'; end if;
end $check$;

select p.seed_position,coalesce(c.parent_slug,c.slug) as category,p.brand,p.name,p.verification_status
from public.products p join public.categories c on c.slug=p.category_slug
where p.seed_position is not null order by p.seed_position;
commit;
