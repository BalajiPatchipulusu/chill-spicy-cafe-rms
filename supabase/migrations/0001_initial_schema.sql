-- Chill And Spicy Cafe RMS
-- Initial schema: multi-tenant-ready foundation, authentication, menu, orders and inventory.
-- Apply to a NEW Supabase project. Review before applying to an existing database.

create extension if not exists pgcrypto;

create type public.membership_status as enum ('pending', 'approved', 'rejected', 'suspended');
create type public.order_type as enum ('dine_in', 'takeaway', 'delivery');
create type public.order_status as enum ('open', 'confirmed', 'completed', 'cancelled');
create type public.payment_method as enum ('cash', 'upi', 'card', 'other');
create type public.payment_status as enum ('pending', 'paid', 'partially_paid', 'refunded');
create type public.stock_movement_type as enum ('purchase', 'sale_consumption', 'wastage', 'adjustment', 'return');

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  phone text,
  email text,
  address text,
  gstin text,
  gst_registration_status text not null default 'unknown'
    check (gst_registration_status in ('unknown','registered','not_registered','composition')),
  currency_code char(3) not null default 'INR',
  timezone text not null default 'Asia/Kolkata',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  role_key text not null unique,
  role_name text not null,
  is_system_role boolean not null default true
);

create table public.permissions (
  id uuid primary key default gen_random_uuid(),
  permission_key text not null unique,
  description text not null
);

create table public.role_permissions (
  role_id uuid not null references public.roles(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  primary key (role_id, permission_id)
);

create table public.restaurant_memberships (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_id uuid not null references public.roles(id),
  status public.membership_status not null default 'pending',
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (restaurant_id, user_id)
);

create table public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, name),
  unique (id, restaurant_id)
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category_id uuid not null,
  name text not null,
  description text,
  base_price numeric(12,2) not null default 0 check (base_price >= 0),
  image_path text,
  is_available boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (category_id, restaurant_id) references public.menu_categories(id, restaurant_id),
  unique (id, restaurant_id)
);

create table public.item_variants (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  variant_name text not null,
  price numeric(12,2) not null check (price >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.addon_groups (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  min_selections integer not null default 0 check (min_selections >= 0),
  max_selections integer check (max_selections is null or max_selections >= min_selections),
  is_active boolean not null default true
);

create table public.addons (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  addon_group_id uuid not null references public.addon_groups(id) on delete cascade,
  name text not null,
  price numeric(12,2) not null default 0 check (price >= 0),
  is_active boolean not null default true
);

create table public.item_addon_groups (
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  addon_group_id uuid not null references public.addon_groups(id) on delete cascade,
  primary key (menu_item_id, addon_group_id)
);

create table public.dining_tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_number text not null,
  capacity smallint check (capacity is null or capacity > 0),
  section_name text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (restaurant_id, table_number),
  unique (id, restaurant_id)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  order_number bigint generated always as identity,
  order_type public.order_type not null,
  status public.order_status not null default 'open',
  dining_table_id uuid,
  customer_name text,
  customer_phone text,
  notes text,
  created_by uuid references public.profiles(id),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (dining_table_id, restaurant_id) references public.dining_tables(id, restaurant_id),
  check ((order_type = 'dine_in' and dining_table_id is not null) or (order_type <> 'dine_in' and dining_table_id is null)),
  unique (id, restaurant_id)
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  order_id uuid not null,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  item_name_snapshot text not null,
  variant_name_snapshot text,
  quantity numeric(12,3) not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  discount_amount numeric(12,2) not null default 0 check (discount_amount >= 0),
  tax_rate numeric(7,4) not null default 0 check (tax_rate >= 0),
  tax_amount numeric(12,2) not null default 0 check (tax_amount >= 0),
  line_total numeric(12,2) not null check (line_total >= 0),
  created_at timestamptz not null default now(),
  foreign key (order_id, restaurant_id) references public.orders(id, restaurant_id) on delete cascade
);

create table public.bills (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  order_id uuid not null unique,
  bill_number text not null,
  subtotal numeric(12,2) not null check (subtotal >= 0),
  discount_amount numeric(12,2) not null default 0 check (discount_amount >= 0),
  tax_amount numeric(12,2) not null default 0 check (tax_amount >= 0),
  grand_total numeric(12,2) not null check (grand_total >= 0),
  status text not null default 'issued' check (status in ('issued','voided','refunded')),
  issued_at timestamptz not null default now(),
  created_by uuid references public.profiles(id),
  foreign key (order_id, restaurant_id) references public.orders(id, restaurant_id),
  unique (restaurant_id, bill_number)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  bill_id uuid not null references public.bills(id) on delete restrict,
  method public.payment_method not null,
  amount numeric(12,2) not null check (amount > 0),
  status public.payment_status not null default 'paid',
  reference_number text,
  received_by uuid references public.profiles(id),
  paid_at timestamptz not null default now()
);

create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  unit text not null,
  reorder_level numeric(12,3) not null default 0 check (reorder_level >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (restaurant_id, name),
  unique (id, restaurant_id)
);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  menu_item_id uuid not null,
  inventory_item_id uuid not null,
  quantity_per_serving numeric(12,4) not null check (quantity_per_serving > 0),
  created_at timestamptz not null default now(),
  foreign key (menu_item_id, restaurant_id) references public.menu_items(id, restaurant_id) on delete cascade,
  foreign key (inventory_item_id, restaurant_id) references public.inventory_items(id, restaurant_id),
  unique (menu_item_id, inventory_item_id)
);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  inventory_item_id uuid not null,
  movement_type public.stock_movement_type not null,
  quantity numeric(12,3) not null check (quantity > 0),
  unit_cost numeric(12,4) check (unit_cost is null or unit_cost >= 0),
  reference_type text,
  reference_id uuid,
  notes text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  foreign key (inventory_item_id, restaurant_id) references public.inventory_items(id, restaurant_id)
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  phone text,
  email text,
  address text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  supplier_id uuid references public.suppliers(id),
  supplier_invoice_number text,
  purchase_date date not null default current_date,
  subtotal numeric(12,2) not null default 0,
  tax_amount numeric(12,2) not null default 0,
  total_amount numeric(12,2) not null default 0,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','partial','paid')),
  notes text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  inventory_item_id uuid not null references public.inventory_items(id),
  quantity numeric(12,3) not null check (quantity > 0),
  unit_cost numeric(12,4) not null check (unit_cost >= 0),
  line_total numeric(12,2) not null check (line_total >= 0)
);

create table public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  is_active boolean not null default true,
  unique (restaurant_id, name)
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  category_id uuid references public.expense_categories(id),
  description text not null,
  amount numeric(12,2) not null check (amount > 0),
  expense_date date not null default current_date,
  payment_method public.payment_method,
  receipt_path text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- Seed the restaurant and system roles. Admin is provisioned separately; public sign-up cannot assign it.
insert into public.restaurants (name, slug) values ('Chill And Spicy Cafe', 'chill-and-spicy-cafe')
on conflict (slug) do nothing;

insert into public.roles (role_key, role_name) values
  ('admin', 'Administrator'), ('user', 'User')
on conflict (role_key) do nothing;

insert into public.permissions (permission_key, description) values
 ('dashboard.view','View dashboard'),
 ('orders.view','View orders'), ('orders.create','Create orders'), ('orders.cancel','Cancel orders'),
 ('billing.create','Create bills and record payments'), ('billing.refund','Process refunds'),
 ('menu.view','View menu'), ('menu.manage','Create and manage menu'),
 ('tables.manage','Manage dining tables'),
 ('inventory.view','View inventory'), ('inventory.manage','Manage stock and recipes'),
 ('purchases.manage','Manage suppliers and purchases'),
 ('expenses.view','View expenses'), ('expenses.manage','Create and manage expenses'),
 ('reports.view','View financial reports'),
 ('users.manage','Approve users and manage access'), ('settings.manage','Manage restaurant settings'),
 ('audit.view','View audit logs')
on conflict (permission_key) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r cross join public.permissions p
where r.role_key = 'admin' on conflict do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r join public.permissions p
on p.permission_key in ('dashboard.view','orders.view','orders.create','billing.create','menu.view')
where r.role_key = 'user' on conflict do nothing;

-- Create a profile and pending User membership on successful Supabase Auth registration.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_restaurant_id uuid;
  v_user_role_id uuid;
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;

  select id into v_restaurant_id from public.restaurants
  where slug = 'chill-and-spicy-cafe' and is_active = true limit 1;
  select id into v_user_role_id from public.roles where role_key = 'user' limit 1;

  if v_restaurant_id is not null and v_user_role_id is not null then
    insert into public.restaurant_memberships (restaurant_id, user_id, role_id, status)
    values (v_restaurant_id, new.id, v_user_role_id, 'pending')
    on conflict (restaurant_id, user_id) do nothing;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Security helper: caller must be an approved member with the requested permission.
create or replace function public.has_restaurant_permission(p_restaurant_id uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.restaurant_memberships m
    join public.role_permissions rp on rp.role_id = m.role_id
    join public.permissions p on p.id = rp.permission_id
    where m.restaurant_id = p_restaurant_id
      and m.user_id = auth.uid()
      and m.status = 'approved'
      and p.permission_key = p_permission
  );
$$;

alter table public.restaurants enable row level security;
alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.restaurant_memberships enable row level security;
alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.item_variants enable row level security;
alter table public.addon_groups enable row level security;
alter table public.addons enable row level security;
alter table public.item_addon_groups enable row level security;
alter table public.dining_tables enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.bills enable row level security;
alter table public.payments enable row level security;
alter table public.inventory_items enable row level security;
alter table public.recipes enable row level security;
alter table public.stock_movements enable row level security;
alter table public.suppliers enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;
alter table public.expense_categories enable row level security;
alter table public.expenses enable row level security;

-- Profiles: users may read/update only their own basic profile. Approval/role data is not stored here.
create policy "profiles read own" on public.profiles for select to authenticated using (id = auth.uid());
create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Membership: user can see their own membership; admins can manage memberships for their restaurant.
create policy "membership read self or admin" on public.restaurant_memberships for select to authenticated
using (user_id = auth.uid() or public.has_restaurant_permission(restaurant_id, 'users.manage'));
create policy "membership admin update" on public.restaurant_memberships for update to authenticated
using (public.has_restaurant_permission(restaurant_id, 'users.manage'))
with check (public.has_restaurant_permission(restaurant_id, 'users.manage'));

-- Restaurant data access is permission-gated. Public registration does not grant any data access.
create policy "restaurant members read restaurant" on public.restaurants for select to authenticated
using (public.has_restaurant_permission(id, 'dashboard.view'));

create policy "categories read" on public.menu_categories for select to authenticated
using (public.has_restaurant_permission(restaurant_id, 'menu.view'));
create policy "categories admin write" on public.menu_categories for all to authenticated
using (public.has_restaurant_permission(restaurant_id, 'menu.manage'))
with check (public.has_restaurant_permission(restaurant_id, 'menu.manage'));

create policy "items read" on public.menu_items for select to authenticated
using (public.has_restaurant_permission(restaurant_id, 'menu.view'));
create policy "items admin write" on public.menu_items for all to authenticated
using (public.has_restaurant_permission(restaurant_id, 'menu.manage'))
with check (public.has_restaurant_permission(restaurant_id, 'menu.manage'));

create policy "variants read" on public.item_variants for select to authenticated
using (public.has_restaurant_permission(restaurant_id, 'menu.view'));
create policy "variants admin write" on public.item_variants for all to authenticated
using (public.has_restaurant_permission(restaurant_id, 'menu.manage'))
with check (public.has_restaurant_permission(restaurant_id, 'menu.manage'));

create policy "addon groups read" on public.addon_groups for select to authenticated
using (public.has_restaurant_permission(restaurant_id, 'menu.view'));
create policy "addon groups admin write" on public.addon_groups for all to authenticated
using (public.has_restaurant_permission(restaurant_id, 'menu.manage'))
with check (public.has_restaurant_permission(restaurant_id, 'menu.manage'));

create policy "addons read" on public.addons for select to authenticated
using (public.has_restaurant_permission(restaurant_id, 'menu.view'));
create policy "addons admin write" on public.addons for all to authenticated
using (public.has_restaurant_permission(restaurant_id, 'menu.manage'))
with check (public.has_restaurant_permission(restaurant_id, 'menu.manage'));

create policy "item addon groups read" on public.item_addon_groups for select to authenticated
using (exists (select 1 from public.menu_items mi where mi.id = menu_item_id and public.has_restaurant_permission(mi.restaurant_id, 'menu.view')));
create policy "item addon groups admin write" on public.item_addon_groups for all to authenticated
using (exists (select 1 from public.menu_items mi where mi.id = menu_item_id and public.has_restaurant_permission(mi.restaurant_id, 'menu.manage')))
with check (exists (select 1 from public.menu_items mi where mi.id = menu_item_id and public.has_restaurant_permission(mi.restaurant_id, 'menu.manage')));

create policy "tables read" on public.dining_tables for select to authenticated
using (public.has_restaurant_permission(restaurant_id, 'orders.view'));
create policy "tables admin write" on public.dining_tables for all to authenticated
using (public.has_restaurant_permission(restaurant_id, 'tables.manage'))
with check (public.has_restaurant_permission(restaurant_id, 'tables.manage'));

create policy "orders read" on public.orders for select to authenticated
using (public.has_restaurant_permission(restaurant_id, 'orders.view'));
create policy "orders create" on public.orders for insert to authenticated
with check (public.has_restaurant_permission(restaurant_id, 'orders.create') and created_by = auth.uid());
create policy "orders admin update" on public.orders for update to authenticated
using (public.has_restaurant_permission(restaurant_id, 'orders.cancel'))
with check (public.has_restaurant_permission(restaurant_id, 'orders.cancel'));

create policy "order items read" on public.order_items for select to authenticated
using (public.has_restaurant_permission(restaurant_id, 'orders.view'));
create policy "order items create" on public.order_items for insert to authenticated
with check (public.has_restaurant_permission(restaurant_id, 'orders.create'));

create policy "bills read" on public.bills for select to authenticated
using (public.has_restaurant_permission(restaurant_id, 'orders.view'));
create policy "bills create" on public.bills for insert to authenticated
with check (public.has_restaurant_permission(restaurant_id, 'billing.create'));

create policy "payments read" on public.payments for select to authenticated
using (public.has_restaurant_permission(restaurant_id, 'orders.view'));
create policy "payments create" on public.payments for insert to authenticated
with check (public.has_restaurant_permission(restaurant_id, 'billing.create'));

create policy "inventory read" on public.inventory_items for select to authenticated
using (public.has_restaurant_permission(restaurant_id, 'inventory.view'));
create policy "inventory admin write" on public.inventory_items for all to authenticated
using (public.has_restaurant_permission(restaurant_id, 'inventory.manage'))
with check (public.has_restaurant_permission(restaurant_id, 'inventory.manage'));

create policy "recipes read" on public.recipes for select to authenticated
using (public.has_restaurant_permission(restaurant_id, 'inventory.view'));
create policy "recipes admin write" on public.recipes for all to authenticated
using (public.has_restaurant_permission(restaurant_id, 'inventory.manage'))
with check (public.has_restaurant_permission(restaurant_id, 'inventory.manage'));

create policy "stock movements read" on public.stock_movements for select to authenticated
using (public.has_restaurant_permission(restaurant_id, 'inventory.view'));
create policy "stock movements admin write" on public.stock_movements for all to authenticated
using (public.has_restaurant_permission(restaurant_id, 'inventory.manage'))
with check (public.has_restaurant_permission(restaurant_id, 'inventory.manage'));

create policy "suppliers admin access" on public.suppliers for all to authenticated
using (public.has_restaurant_permission(restaurant_id, 'purchases.manage'))
with check (public.has_restaurant_permission(restaurant_id, 'purchases.manage'));
create policy "purchases admin access" on public.purchases for all to authenticated
using (public.has_restaurant_permission(restaurant_id, 'purchases.manage'))
with check (public.has_restaurant_permission(restaurant_id, 'purchases.manage'));
create policy "purchase items admin access" on public.purchase_items for all to authenticated
using (exists (select 1 from public.purchases p where p.id = purchase_id and public.has_restaurant_permission(p.restaurant_id, 'purchases.manage')))
with check (exists (select 1 from public.purchases p where p.id = purchase_id and public.has_restaurant_permission(p.restaurant_id, 'purchases.manage')));

create policy "expense categories admin access" on public.expense_categories for all to authenticated
using (public.has_restaurant_permission(restaurant_id, 'expenses.manage'))
with check (public.has_restaurant_permission(restaurant_id, 'expenses.manage'));
create policy "expenses read" on public.expenses for select to authenticated
using (public.has_restaurant_permission(restaurant_id, 'expenses.view'));
create policy "expenses admin write" on public.expenses for all to authenticated
using (public.has_restaurant_permission(restaurant_id, 'expenses.manage'))
with check (public.has_restaurant_permission(restaurant_id, 'expenses.manage'));

-- Indexes for common restaurant queries.
create index idx_memberships_user_status on public.restaurant_memberships(user_id, status);
create index idx_menu_items_category on public.menu_items(category_id, is_active, is_available);
create index idx_orders_restaurant_created on public.orders(restaurant_id, created_at desc);
create index idx_orders_restaurant_status on public.orders(restaurant_id, status);
create index idx_order_items_order on public.order_items(order_id);
create index idx_bills_restaurant_issued on public.bills(restaurant_id, issued_at desc);
create index idx_payments_bill on public.payments(bill_id);
create index idx_stock_movements_item_date on public.stock_movements(inventory_item_id, created_at desc);
create index idx_expenses_restaurant_date on public.expenses(restaurant_id, expense_date desc);

-- Seed initial menu categories. Admin can rename, reorder, deactivate or add categories later.
insert into public.menu_categories (restaurant_id, name, sort_order)
select r.id, c.name, c.sort_order
from public.restaurants r
cross join (values
 ('Biryanis',1),('Fast Foods',2),('Starters',3),('Ice Creams',4),('Milkshakes',5),('Mojitos',6),('Beverages',7),('Desserts',8)
) as c(name, sort_order)
where r.slug = 'chill-and-spicy-cafe'
on conflict (restaurant_id, name) do nothing;
