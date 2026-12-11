-- Carga los datos iniciales la primera vez que un usuario entra (base vacía para ese usuario).
-- Devuelve true si sembró. Corre con los permisos del usuario (RLS aplica).
create or replace function public.tp_seed() returns boolean
language plpgsql security invoker set search_path = public as $$
declare
  uid uuid := auth.uid();
  n int;
  mp uuid; p uuid;
  yogui text := 'https://es.aliexpress.com/item/1005010717492881.html?spm=a2g0o.productlist.main.1.a04f7e7auERvlO&algo_pvid=7ca24091-745b-47be-9d58-99c687b7ea45&pdp_ext_f=%7B%22order%22%3A%221725%22%2C%22eval%22%3A%221%22%2C%22fromPage%22%3A%22search%22%7D&utparam-url=scene%3Asearch%7Cquery_from%3A%7Cx_object_id%3A1005010717492881%7C_p_origin_prod%3A';
begin
  if uid is null then raise exception 'sin sesión'; end if;
  insert into settings (user_id, channels, regions)
  values (uid,
    '["Meta Ads","Instagram orgánico","TikTok orgánico","WhatsApp / directo","Otro"]'::jsonb,
    '["Metropolitana","Arica y Parinacota","Tarapacá","Antofagasta","Atacama","Coquimbo","Valparaíso","O''Higgins","Maule","Ñuble","Biobío","La Araucanía","Los Ríos","Los Lagos","Aysén","Magallanes"]'::jsonb)
  on conflict (user_id) do nothing;
  get diagnostics n = row_count;
  if n = 0 then return false; end if;

  insert into commissions (user_id, name, pct, kind, sort) values (uid, 'Shopify', 2, 'always', 0);
  insert into commissions (user_id, name, pct, kind, sort) values (uid, 'Mercado Pago', 3.19, 'gateway', 1) returning id into mp;
  insert into commissions (user_id, name, pct, kind, sort) values
    (uid, 'Mercado Pago tarjetas', 0, 'gateway', 2),
    (uid, 'Flow', 2.89, 'gateway', 3);
  update settings set ref_method = mp where user_id = uid;

  insert into warranties (user_id, name, days, sort) values
    (uid, 'Garantía Peludito Feliz', 30, 0),
    (uid, 'Derecho a retracto', 10, 1),
    (uid, 'Garantía legal', 180, 2);

  insert into fixed_costs (user_id, name, amount, frequency) values
    (uid, 'Plan Shopify', 1800, 'monthly'),
    (uid, 'Dominio', 14000, 'yearly');

  insert into coupons (user_id, code, pct) values (uid, 'YOGUI10', 10);

  insert into products (user_id, name, sort) values (uid, 'YoguiPet', 0) returning id into p;
  insert into variants (user_id, product_id, name, price, cost, tax, ali_shipping, ali_link, sort) values
    (uid, p, 'Azul', 24990, 5900, 1121, 2700, yogui, 0),
    (uid, p, 'Rosa', 24990, 6000, 1140, 2700, yogui, 1),
    (uid, p, 'Amarillo', 24990, 5900, 1121, 2700, yogui, 2),
    (uid, p, 'Negro', 24990, 6300, 1197, 2700, yogui, 3);

  insert into products (user_id, name, sort) values (uid, 'CalmaPet', 1) returning id into p;
  insert into variants (user_id, product_id, name, price, cost, tax, ali_shipping, ali_link, sort) values
    (uid, p, 'Única', 13990, 4187, 796, 2700, 'https://es.aliexpress.com/item/1005012942419875.html?mp=1&gatewayAdapt=glo2esp', 0);

  insert into products (user_id, name, note, sort) values (uid, 'CortiPet', 'Cortaúñas con luz.', 2) returning id into p;
  insert into variants (user_id, product_id, name, price, cost, tax, ali_shipping, ali_link, sort) values
    (uid, p, 'Azul', 17990, 6200, 1177, 2700, 'https://es.aliexpress.com/item/1005013197074325.html?spm=a2g0o.cart.0.0.39e17a9dAH88uU&mp=1&gatewayAdapt=glo2esp', 0),
    (uid, p, 'Blanco', 17990, 10400, 1976, 2700, 'https://es.aliexpress.com/item/1005012872433403.html?mp=1&gatewayAdapt=glo2esp', 1);
  return true;
end $$;

-- Borra todos los datos del usuario. Con reseed = true vuelve a cargar los datos iniciales;
-- con false conserva los ajustes (nombre, colores, listas) y deja todo lo demás vacío.
create or replace function public.tp_wipe(reseed boolean default false) returns void
language plpgsql security invoker set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sin sesión'; end if;
  delete from order_events where user_id = uid;
  delete from orders where user_id = uid;
  delete from customers where user_id = uid;
  delete from coupons where user_id = uid;
  delete from variants where user_id = uid;
  delete from products where user_id = uid;
  delete from commissions where user_id = uid;
  delete from warranties where user_id = uid;
  delete from fixed_costs where user_id = uid;
  delete from ad_spend where user_id = uid;
  delete from scenarios where user_id = uid;
  if reseed then
    delete from settings where user_id = uid;
    perform tp_seed();
  else
    insert into settings (user_id) values (uid) on conflict (user_id) do nothing;
    update settings set ref_method = null, hidden_alerts = '[]'::jsonb where user_id = uid;
  end if;
end $$;

revoke all on function public.tp_seed() from public, anon;
revoke all on function public.tp_wipe(boolean) from public, anon;
grant execute on function public.tp_seed() to authenticated;
grant execute on function public.tp_wipe(boolean) to authenticated;
