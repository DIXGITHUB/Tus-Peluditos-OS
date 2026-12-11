// Prueba de RLS: el usuario B no puede ver, editar, borrar ni insertar datos del usuario A.
// Uso: SUPABASE_KEY=<publishable> TP_PASS=<clave> node scripts/rls-test.mjs correoA correoB
import { createClient } from '@supabase/supabase-js'

const URL = 'https://lhrqycggpmxaigauxbkp.supabase.co'
const [mailA, mailB] = process.argv.slice(2)
const TABLES = ['settings', 'commissions', 'warranties', 'products', 'variants', 'customers', 'coupons', 'orders', 'order_events', 'fixed_costs', 'ad_spend', 'scenarios']
let fails = 0
const check = (ok, msg) => { console.log((ok ? 'OK   ' : 'FALLA ') + msg); if (!ok) fails++ }
const login = async (email) => {
  const c = createClient(URL, process.env.SUPABASE_KEY, { auth: { persistSession: false } })
  const { data, error } = await c.auth.signInWithPassword({ email, password: process.env.TP_PASS })
  if (error) throw new Error(`login ${email}: ${error.message}`)
  return { c, uid: data.user.id }
}

const anon = createClient(URL, process.env.SUPABASE_KEY, { auth: { persistSession: false } })
const A = await login(mailA), B = await login(mailB)
for (const u of [A, B]) {
  const s = await u.c.rpc('tp_seed')
  if (s.error) throw new Error('tp_seed: ' + s.error.message)
}
const again = await A.c.rpc('tp_seed')
check(again.data === false, 'tp_seed no vuelve a cargar datos si ya existen')

const cust = await A.c.from('customers').insert({ name: 'Cliente de A' }).select().single()
check(!cust.error, 'A crea un cliente' + (cust.error ? ': ' + cust.error.message : ''))
const prodA = (await A.c.from('products').select('id,name')).data
check(prodA.length === 3, `A ve sus 3 productos iniciales (${prodA.length})`)
const varA = (await A.c.from('variants').select('id')).data
check(varA.length === 7, `A ve sus 7 variantes (${varA.length})`)

for (const t of TABLES) {
  const mine = await A.c.from(t).select('user_id')
  const theirs = await B.c.from(t).select('user_id')
  const an = await anon.from(t).select('user_id')
  check(!mine.error && mine.data.every((r) => r.user_id === A.uid), `${t}: A solo ve filas propias (${mine.data?.length})`)
  check(!theirs.error && theirs.data.every((r) => r.user_id === B.uid), `${t}: B solo ve filas propias (${theirs.data?.length})`)
  check(!!an.error || an.data.length === 0, `${t}: sin sesión no se ve nada`)
}
const peek = await B.c.from('customers').select('id').eq('id', cust.data.id)
check(peek.data.length === 0, 'B no puede leer el cliente de A por id')
const upd = await B.c.from('customers').update({ name: 'hackeado' }).eq('id', cust.data.id).select()
check((upd.data ?? []).length === 0, 'B no puede editar el cliente de A')
const del = await B.c.from('products').delete().eq('id', prodA[0].id).select()
check((del.data ?? []).length === 0, 'B no puede borrar un producto de A')
const ins = await B.c.from('customers').insert({ name: 'intruso', user_id: A.uid })
check(!!ins.error, 'B no puede insertar filas a nombre de A')
const nA = (await A.c.from('coupons').select('id')).data.length
const own = await B.c.from('coupons').insert({ code: 'RLS' + Date.now(), pct: 5 }).select().single()
const steal = await B.c.from('coupons').update({ user_id: A.uid }).eq('id', own.data.id).select()
check(!own.error && !!steal.error && (await A.c.from('coupons').select('id')).data.length === nA, 'B no puede traspasar sus filas a A')
const cross = await B.c.from('variants').insert({ product_id: prodA[0].id, name: 'x' })
check(!!cross.error, 'B no puede colgar una variante de un producto de A')
const still = await A.c.from('customers').select('name').eq('id', cust.data.id).single()
check(still.data?.name === 'Cliente de A', 'el cliente de A sigue intacto')
await B.c.rpc('tp_wipe', { reseed: false })
check((await A.c.from('products').select('id')).data.length === 3, 'tp_wipe de B no toca los datos de A')
check((await B.c.from('products').select('id')).data.length === 0, 'tp_wipe de B borra los datos de B')
await A.c.from('customers').delete().eq('id', cust.data.id)
console.log(fails ? `\n${fails} FALLA(S)` : '\nRLS OK')
process.exit(fails ? 1 : 0)
