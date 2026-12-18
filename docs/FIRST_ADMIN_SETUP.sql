-- Run manually in Supabase SQL Editor as the project owner AFTER the intended owner
-- has registered and confirmed their email (if email confirmation is enabled).
-- Replace the email below. Never expose the Supabase service_role key in the browser.

do $$
declare
  v_owner_email text := lower('balajipatchipulusu@gmail.com');
  v_user_id uuid;
  v_restaurant_id uuid;
  v_admin_role_id uuid;
begin
  select id into v_user_id
  from auth.users
  where lower(email) = v_owner_email;

  if v_user_id is null then
    raise exception 'No Auth user found for %. Register this owner account first.', v_owner_email;
  end if;

  select id into v_restaurant_id
  from public.restaurants
  where slug = 'chill-and-spicy-cafe';

  select id into v_admin_role_id
  from public.roles
  where role_key = 'admin';

  if v_restaurant_id is null or v_admin_role_id is null then
    raise exception 'Restaurant or Admin role seed is missing. Apply the initial migration first.';
  end if;

  insert into public.restaurant_memberships
    (restaurant_id, user_id, role_id, status, approved_by, approved_at)
  values
    (v_restaurant_id, v_user_id, v_admin_role_id, 'approved', v_user_id, now())
  on conflict (restaurant_id, user_id)
  do update set
    role_id = excluded.role_id,
    status = 'approved',
    approved_by = excluded.approved_by,
    approved_at = excluded.approved_at;
end;
$$;
