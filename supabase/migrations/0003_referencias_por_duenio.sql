-- Las referencias entre tablas incluyen user_id: una fila solo puede apuntar a filas del mismo dueño.
-- (Las llaves foráneas simples no pasan por RLS, así que sin esto alguien que supiera un id ajeno
-- podría colgar una fila propia de un producto o pedido de otra persona.)
do $$
declare t text;
begin
  foreach t in array array['products','variants','customers','coupons','commissions','orders'] loop
    execute format('alter table public.%I add constraint %I unique (id, user_id)', t, t || '_id_user_key');
  end loop;
end $$;

alter table public.variants drop constraint variants_product_id_fkey,
  add constraint variants_product_id_fkey foreign key (product_id, user_id) references public.products (id, user_id) on delete cascade;
alter table public.order_events drop constraint order_events_order_id_fkey,
  add constraint order_events_order_id_fkey foreign key (order_id, user_id) references public.orders (id, user_id) on delete cascade;
alter table public.orders
  drop constraint orders_product_id_fkey, drop constraint orders_variant_id_fkey, drop constraint orders_coupon_id_fkey,
  drop constraint orders_method_id_fkey, drop constraint orders_customer_id_fkey,
  add constraint orders_product_id_fkey foreign key (product_id, user_id) references public.products (id, user_id) on delete set null (product_id),
  add constraint orders_variant_id_fkey foreign key (variant_id, user_id) references public.variants (id, user_id) on delete set null (variant_id),
  add constraint orders_coupon_id_fkey foreign key (coupon_id, user_id) references public.coupons (id, user_id) on delete set null (coupon_id),
  add constraint orders_method_id_fkey foreign key (method_id, user_id) references public.commissions (id, user_id) on delete set null (method_id),
  add constraint orders_customer_id_fkey foreign key (customer_id, user_id) references public.customers (id, user_id) on delete set null (customer_id);
