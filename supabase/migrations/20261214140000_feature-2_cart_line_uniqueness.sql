-- =============================================================================
-- Feature 2 additive migration: one cart line per (order, member, catalog item)
-- so concurrent "add to cart" upserts cannot duplicate rows.
-- Additive only: no core column, status, or policy is changed.
-- =============================================================================

create unique index if not exists feature_2_group_order_items_line_uidx
  on public.group_order_items (order_id, user_id, catalog_item_id);

-- Atomic qty delta so two concurrent "add" taps cannot lose a line or an
-- increment. Service-role only; the browser never calls this RPC directly.
create or replace function public.feature_2_change_item_qty(
  p_order_id uuid,
  p_user_id uuid,
  p_catalog_item_id text,
  p_name text,
  p_unit_price_paise integer,
  p_image_url text,
  p_delta integer
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  new_qty integer;
begin
  if p_delta = 0 then
    return 0;
  end if;

  if p_delta < 0 then
    update public.group_order_items
      set qty = qty + p_delta
      where order_id = p_order_id
        and user_id = p_user_id
        and catalog_item_id = p_catalog_item_id
      returning qty into new_qty;

    if new_qty is null then
      return 0;
    end if;
    if new_qty <= 0 then
      delete from public.group_order_items
        where order_id = p_order_id
          and user_id = p_user_id
          and catalog_item_id = p_catalog_item_id;
      return 0;
    end if;
    return new_qty;
  end if;

  insert into public.group_order_items (
    order_id, user_id, catalog_item_id, name, unit_price_paise, qty, image_url
  )
  values (
    p_order_id, p_user_id, p_catalog_item_id, p_name,
    p_unit_price_paise, p_delta, p_image_url
  )
  on conflict (order_id, user_id, catalog_item_id)
  do update set qty = public.group_order_items.qty + excluded.qty
  returning qty into new_qty;

  return new_qty;
end;
$$;

revoke all on function public.feature_2_change_item_qty(
  uuid, uuid, text, text, integer, text, integer
) from public, anon, authenticated;

grant execute on function public.feature_2_change_item_qty(
  uuid, uuid, text, text, integer, text, integer
) to service_role;
