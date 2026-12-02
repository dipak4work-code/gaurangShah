-- Atomic enquiry insert (enquiry + items in one transaction).
-- Called only by the server (service role) after validation, Turnstile and
-- rate limiting. Not executable by anon/authenticated.

create or replace function public.create_enquiry(p_enquiry jsonb, p_items jsonb default '[]'::jsonb)
returns table (id uuid, ref bigint)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_ref bigint;
begin
  insert into public.enquiries (type, customer_name, mobile, message, consent, locale)
  values (
    (p_enquiry ->> 'type')::public.enquiry_type,
    p_enquiry ->> 'customer_name',
    p_enquiry ->> 'mobile',
    nullif(p_enquiry ->> 'message', ''),
    (p_enquiry ->> 'consent')::boolean,
    coalesce(p_enquiry ->> 'locale', 'gu')
  )
  returning enquiries.id, enquiries.ref into v_id, v_ref;

  insert into public.enquiry_items (
    enquiry_id, product_id, variant_id, product_name_snapshot, variant_label_snapshot, qty, price_snapshot
  )
  select
    v_id,
    (item ->> 'product_id')::uuid,
    (item ->> 'variant_id')::uuid,
    item ->> 'product_name',
    item ->> 'variant_label',
    coalesce((item ->> 'qty')::integer, 1),
    (item ->> 'price')::numeric
  from jsonb_array_elements(p_items) as item;

  return query select v_id, v_ref;
end;
$$;

revoke execute on function public.create_enquiry(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.create_enquiry(jsonb, jsonb) to service_role;
