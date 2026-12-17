begin;
set local search_path = public;
create table categories (
 slug text primary key, name text not null unique,
 parent_slug text references categories(slug), check(parent_slug <> slug)
);
create index categories_parent on categories(parent_slug);
insert into categories(slug,name,parent_slug) values
('skincare','Skincare',null),
('cleanser','Cleanser','skincare'),
('moisturizer','Moisturizer','skincare'),
('sunscreen','Sunscreen','skincare'),
('serum','Serum','skincare'),
('exfoliant','Exfoliant','skincare'),
('haircare','Haircare',null),
('shampoo','Shampoo','haircare'),
('conditioner','Conditioner','haircare'),
('hair-oil','Hair oil','haircare'),
('hair-treatment','Hair treatment','haircare'),
('styling','Styling','haircare'),
('body-care','Body care',null),
('body-wash','Body wash','body-care'),
('body-lotion','Body lotion','body-care'),
('body-scrub','Body scrub','body-care'),
('hand-care','Hand care','body-care'),
('foot-care','Foot care','body-care'),
('oral-care','Oral care',null),
('toothpaste','Toothpaste','oral-care'),
('toothbrush','Toothbrush','oral-care'),
('mouthwash','Mouthwash','oral-care'),
('floss','Floss','oral-care'),
('personal-hygiene','Personal hygiene',null),
('deodorant','Deodorant','personal-hygiene'),
('hand-wash','Hand wash','personal-hygiene'),
('menstrual-care','Menstrual care','personal-hygiene'),
('shaving','Shaving','personal-hygiene'),
('wipes','Wipes','personal-hygiene');

create table data_sources (
 id uuid primary key default gen_random_uuid(), name text unique not null,
 url text not null, license_notes text
);
create table ingredients (
 id uuid primary key default gen_random_uuid(), inci_name text not null unique,
 cas_number text, ec_number text, pubchem_cid bigint check(pubchem_cid>0),
 cosmetic_functions text[] not null default '{}',
 source_id uuid not null references data_sources, source_url text not null, retrieved_at timestamptz not null
);
create index ingredients_source on ingredients(source_id);
create index ingredients_cid on ingredients(pubchem_cid);
create table ingredient_aliases (
 ingredient_id uuid references ingredients on delete cascade, alias text,
 source_id uuid references data_sources, source_url text, retrieved_at timestamptz,
 primary key(ingredient_id,alias)
);
create index aliases_name on ingredient_aliases(lower(alias));
create index aliases_source on ingredient_aliases(source_id);
create table products (
 id uuid primary key default gen_random_uuid(), name text not null, brand text,
 barcode text unique check(barcode ~ '^[0-9]+$'), category_slug text not null references categories,
 ingredient_text text
);
create index products_category on products(category_slug);
create index products_name on products(lower(name));
create table product_source_records (
 id uuid primary key default gen_random_uuid(), product_id uuid not null references products on delete cascade,
 source_id uuid not null references data_sources, external_id text, source_url text not null,
 retrieved_at timestamptz not null, unique(product_id,source_id,source_url,retrieved_at),
 unique(product_id,id)
);
create index records_source on product_source_records(source_id,external_id);
create table product_ingredients (
 product_id uuid references products on delete cascade, position int check(position>0),
 ingredient_id uuid references ingredients, label_text text not null, source_record_id uuid not null,
 foreign key(product_id,source_record_id) references product_source_records(product_id,id) on delete cascade,
 primary key(product_id,position)
);
create index ingredient_products on product_ingredients(ingredient_id);

create table user_profiles (
 user_id uuid primary key references auth.users on delete cascade,
 full_name text not null check(length(trim(full_name)) between 1 and 150),
 preferences jsonb not null default '{}' check(jsonb_typeof(preferences)='object')
);
create table user_exclusions (
 user_id uuid references user_profiles on delete cascade,
 kind text check(kind in ('allergies','avoid')), label text check(length(trim(label)) between 1 and 200),
 ingredient_id uuid references ingredients, primary key(user_id,kind,label)
);
create index exclusions_ingredient on user_exclusions(ingredient_id);
create table user_products (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
 product_id uuid references products, custom_name text, custom_barcode text check(custom_barcode ~ '^[0-9]+$'),
 custom_ingredients text, category_slug text references categories, notes text,
 check(product_id is not null or nullif(trim(custom_name),'') is not null),
 unique(user_id,id), unique(user_id,product_id)
);
create index shelf_product on user_products(product_id);
create index shelf_category on user_products(category_slug);
create table routines (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
 period text not null check(period in ('morning','evening','weekly')),
 unique(user_id,id), unique(user_id,period)
);
create table routine_steps (
 user_id uuid, routine_id uuid, position int check(position>0), user_product_id uuid not null,
 instructions text, primary key(user_id,routine_id,position),
 foreign key(user_id,routine_id) references routines(user_id,id) on delete cascade,
 foreign key(user_id,user_product_id) references user_products(user_id,id) on delete cascade
);
create index steps_shelf on routine_steps(user_id,user_product_id);

create function care_touch() returns trigger language plpgsql set search_path='' as $$
begin
 new.updated_at := now();
 new.created_at := old.created_at;
 return new;
end $$;

alter table categories add created_at timestamptz not null default now(), add updated_at timestamptz not null default now();
create trigger touch before update on categories for each row execute function care_touch();
alter table categories enable row level security;
revoke all on categories from public, anon, authenticated;
grant select on categories to authenticated;
create policy catalogue_read on categories for select to authenticated using(true);

alter table data_sources add created_at timestamptz not null default now(), add updated_at timestamptz not null default now();
create trigger touch before update on data_sources for each row execute function care_touch();
alter table data_sources enable row level security;
revoke all on data_sources from public, anon, authenticated;
grant select on data_sources to authenticated;
create policy catalogue_read on data_sources for select to authenticated using(true);

alter table ingredients add created_at timestamptz not null default now(), add updated_at timestamptz not null default now();
create trigger touch before update on ingredients for each row execute function care_touch();
alter table ingredients enable row level security;
revoke all on ingredients from public, anon, authenticated;
grant select on ingredients to authenticated;
create policy catalogue_read on ingredients for select to authenticated using(true);

alter table ingredient_aliases add created_at timestamptz not null default now(), add updated_at timestamptz not null default now();
create trigger touch before update on ingredient_aliases for each row execute function care_touch();
alter table ingredient_aliases enable row level security;
revoke all on ingredient_aliases from public, anon, authenticated;
grant select on ingredient_aliases to authenticated;
create policy catalogue_read on ingredient_aliases for select to authenticated using(true);

alter table products add created_at timestamptz not null default now(), add updated_at timestamptz not null default now();
create trigger touch before update on products for each row execute function care_touch();
alter table products enable row level security;
revoke all on products from public, anon, authenticated;
grant select on products to authenticated;
create policy catalogue_read on products for select to authenticated using(true);

alter table product_source_records add created_at timestamptz not null default now(), add updated_at timestamptz not null default now();
create trigger touch before update on product_source_records for each row execute function care_touch();
alter table product_source_records enable row level security;
revoke all on product_source_records from public, anon, authenticated;
grant select on product_source_records to authenticated;
create policy catalogue_read on product_source_records for select to authenticated using(true);

alter table product_ingredients add created_at timestamptz not null default now(), add updated_at timestamptz not null default now();
create trigger touch before update on product_ingredients for each row execute function care_touch();
alter table product_ingredients enable row level security;
revoke all on product_ingredients from public, anon, authenticated;
grant select on product_ingredients to authenticated;
create policy catalogue_read on product_ingredients for select to authenticated using(true);

alter table user_profiles add created_at timestamptz not null default now(), add updated_at timestamptz not null default now();
create trigger touch before update on user_profiles for each row execute function care_touch();
alter table user_profiles enable row level security;
revoke all on user_profiles from public, anon, authenticated;
grant select,insert,update,delete on user_profiles to authenticated;
create policy owner_only on user_profiles to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

alter table user_exclusions add created_at timestamptz not null default now(), add updated_at timestamptz not null default now();
create trigger touch before update on user_exclusions for each row execute function care_touch();
alter table user_exclusions enable row level security;
revoke all on user_exclusions from public, anon, authenticated;
grant select,insert,update,delete on user_exclusions to authenticated;
create policy owner_only on user_exclusions to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

alter table user_products add created_at timestamptz not null default now(), add updated_at timestamptz not null default now();
create trigger touch before update on user_products for each row execute function care_touch();
alter table user_products enable row level security;
revoke all on user_products from public, anon, authenticated;
grant select,insert,update,delete on user_products to authenticated;
create policy owner_only on user_products to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

alter table routines add created_at timestamptz not null default now(), add updated_at timestamptz not null default now();
create trigger touch before update on routines for each row execute function care_touch();
alter table routines enable row level security;
revoke all on routines from public, anon, authenticated;
grant select,insert,update,delete on routines to authenticated;
create policy owner_only on routines to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

alter table routine_steps add created_at timestamptz not null default now(), add updated_at timestamptz not null default now();
create trigger touch before update on routine_steps for each row execute function care_touch();
alter table routine_steps enable row level security;
revoke all on routine_steps from public, anon, authenticated;
grant select,insert,update,delete on routine_steps to authenticated;
create policy owner_only on routine_steps to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
commit;
