begin;
create schema if not exists private;
create table private.menu_admins(user_id uuid primary key references auth.users(id) on delete cascade);
revoke all on private.menu_admins from public,anon,authenticated;
alter table private.menu_admins enable row level security;
create function public.is_menu_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.menu_admins where user_id=(select auth.uid()))
$$;
revoke all on function public.is_menu_admin() from public;
grant execute on function public.is_menu_admin() to authenticated;
create table public.categories(
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 60),
 image_url text check(image_url like 'https://%'),
 display_order integer not null default 0 check(display_order>=0),
 is_active boolean not null default true,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create unique index category_names on public.categories(lower(trim(name)));
create index categories_order on public.categories(is_active,display_order);
create table public.food_items(
 id uuid primary key default gen_random_uuid(),
 category_id uuid not null references public.categories(id) on delete restrict,
 name text not null check(length(trim(name)) between 1 and 100),
 price numeric(10,2) not null check(price>0 and price<100000000),
 image_url text not null check(image_url like 'https://%'),
 model_glb_url text not null check(model_glb_url like 'https://%.glb'),
 model_usdz_url text check(model_usdz_url like 'https://%.usdz'),
 width_cm numeric(7,2) not null check(width_cm>0 and width_cm<100000),
 height_cm numeric(7,2) not null check(height_cm>0 and height_cm<100000),
 depth_cm numeric(7,2) not null check(depth_cm>0 and depth_cm<100000),
 is_available boolean not null default false,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index food_category on public.food_items(category_id,is_available);
create function private.touch_row() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); new.created_at=old.created_at; return new; end $$;
create trigger touch_category before update on public.categories for each row execute function private.touch_row();
create trigger touch_item before update on public.food_items for each row execute function private.touch_row();
alter table public.categories enable row level security;
alter table public.food_items enable row level security;
revoke all on public.categories,public.food_items from public,anon,authenticated;
grant select on public.categories,public.food_items to anon,authenticated;
grant insert,update,delete on public.categories,public.food_items to authenticated;
create policy visible_categories on public.categories for select to anon,authenticated using (is_active);
create policy visible_food on public.food_items for select to anon,authenticated using (is_available and exists(select 1 from public.categories c where c.id=category_id and c.is_active));
create policy manage_categories on public.categories for all to authenticated using ((select public.is_menu_admin())) with check ((select public.is_menu_admin()));
create policy manage_food on public.food_items for all to authenticated using ((select public.is_menu_admin())) with check ((select public.is_menu_admin()));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('menu-assets','menu-assets',true,52428800,array['image/jpeg','image/png','image/webp','model/gltf-binary','model/vnd.usdz+zip']);
create policy menu_asset_insert on storage.objects for insert to authenticated with check(
 bucket_id='menu-assets' and (select public.is_menu_admin()) and
 name ~ '^((categories|food-images)/[a-f0-9-]+[.](png|jpg|webp)|food-models/glb/[a-f0-9-]+[.]glb|food-models/usdz/[a-f0-9-]+[.]usdz)$');
create policy menu_asset_read on storage.objects for select to authenticated using(bucket_id='menu-assets' and (select public.is_menu_admin()));
create policy menu_asset_delete on storage.objects for delete to authenticated using(bucket_id='menu-assets' and (select public.is_menu_admin()));
commit;
