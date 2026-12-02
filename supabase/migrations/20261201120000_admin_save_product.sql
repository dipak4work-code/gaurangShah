-- Atomic product save for the admin panel: product fields + full variant list
-- in one transaction. SECURITY INVOKER, so the caller's RLS policies apply
-- (only admins can insert/update products and variants).
--
-- p_product: { id?, slug, category_id, brand, name_en, name_gu, description_en,
--              description_gu, is_featured, is_active }
-- p_variants: [{ id?, label, quantity, unit, price, in_stock }]  (array order = sort order)
-- Variants of the product that are not in p_variants are deleted.

create or replace function public.admin_save_product(p_product jsonb, p_variants jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid := nullif(p_product ->> 'id', '')::uuid;
  v_keep uuid[] := '{}';
  v_variant jsonb;
  v_variant_id uuid;
  v_order integer := 0;
begin
  if v_id is null then
    insert into public.products (
      slug, category_id, brand, name_en, name_gu, description_en, description_gu, is_featured, is_active
    ) values (
      p_product ->> 'slug',
      (p_product ->> 'category_id')::uuid,
      nullif(p_product ->> 'brand', ''),
      p_product ->> 'name_en',
      nullif(p_product ->> 'name_gu', ''),
      nullif(p_product ->> 'description_en', ''),
      nullif(p_product ->> 'description_gu', ''),
      coalesce((p_product ->> 'is_featured')::boolean, false),
      coalesce((p_product ->> 'is_active')::boolean, true)
    )
    returning id into v_id;
  else
    update public.products set
      slug = p_product ->> 'slug',
      category_id = (p_product ->> 'category_id')::uuid,
      brand = nullif(p_product ->> 'brand', ''),
      name_en = p_product ->> 'name_en',
      name_gu = nullif(p_product ->> 'name_gu', ''),
      description_en = nullif(p_product ->> 'description_en', ''),
      description_gu = nullif(p_product ->> 'description_gu', ''),
      is_featured = coalesce((p_product ->> 'is_featured')::boolean, false),
      is_active = coalesce((p_product ->> 'is_active')::boolean, true)
    where id = v_id;
    if not found then
      raise exception 'product not found or not allowed' using errcode = '42501';
    end if;
  end if;

  -- Collect ids being kept, then delete the rest first (frees labels for reuse).
  select coalesce(array_agg((v ->> 'id')::uuid), '{}')
    into v_keep
    from jsonb_array_elements(p_variants) v
   where nullif(v ->> 'id', '') is not null;

  delete from public.product_variants
   where product_id = v_id and not (id = any (v_keep));

  for v_variant in select * from jsonb_array_elements(p_variants)
  loop
    v_order := v_order + 1;
    v_variant_id := nullif(v_variant ->> 'id', '')::uuid;
    if v_variant_id is null then
      insert into public.product_variants (product_id, label, quantity, unit, price, in_stock, sort_order)
      values (
        v_id,
        v_variant ->> 'label',
        (v_variant ->> 'quantity')::numeric,
        (v_variant ->> 'unit')::public.unit_type,
        (v_variant ->> 'price')::numeric,
        coalesce((v_variant ->> 'in_stock')::boolean, true),
        v_order
      );
    else
      update public.product_variants set
        label = v_variant ->> 'label',
        quantity = (v_variant ->> 'quantity')::numeric,
        unit = (v_variant ->> 'unit')::public.unit_type,
        price = (v_variant ->> 'price')::numeric,
        in_stock = coalesce((v_variant ->> 'in_stock')::boolean, true),
        sort_order = v_order
      where id = v_variant_id and product_id = v_id;
    end if;
  end loop;

  return v_id;
end;
$$;

revoke execute on function public.admin_save_product(jsonb, jsonb) from public, anon;
grant execute on function public.admin_save_product(jsonb, jsonb) to authenticated, service_role;
