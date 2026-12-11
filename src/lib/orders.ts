import { commissionTotal, n, unitCost } from './calc'
import { statusLabel } from './defaults'
import { today } from './format'
import type { Store } from './store'
import type { Customer, Order, OrderStatus } from './types'

export interface SaleInput {
  date: string; productId: string; variantId: string; qty: number; couponId: string | null
  methodId: string | null; total: number
  customer: { name: string; email: string; phone: string; marketing: boolean }
  region: string; channel: string; note: string
}

/** Busca al cliente por correo (o por nombre si no hay correo). */
export function findCustomer(customers: Customer[], name: string, email: string): Customer | undefined {
  const e = email.trim().toLowerCase(), nm = name.trim().toLowerCase()
  if (e) { const hit = customers.find((c) => c.email.trim().toLowerCase() === e); if (hit) return hit }
  if (nm) return customers.find((c) => c.name.trim().toLowerCase() === nm && (!e || !c.email))
  return undefined
}

export async function createSale(st: Store, s: SaleInput): Promise<Order | null> {
  const d = st.data
  const product = d.products.find((p) => p.id === s.productId)
  const variant = d.variants.find((v) => v.id === s.variantId)
  if (!product || !variant) return null
  const coupon = d.coupons.find((c) => c.id === s.couponId)
  const method = d.commissions.find((c) => c.id === s.methodId)

  let customerId: string | null = null
  const name = s.customer.name.trim()
  if (name || s.customer.email.trim()) {
    const found = findCustomer(d.customers, name, s.customer.email)
    if (found) {
      customerId = found.id
      await st.update('customers', found.id, {
        name: name || found.name, email: s.customer.email.trim() || found.email,
        phone: s.customer.phone.trim() || found.phone, region: s.region || found.region,
        marketing: s.customer.marketing || found.marketing,
      })
    } else {
      const c = await st.insert('customers', {
        name: name || s.customer.email.trim(), email: s.customer.email.trim(), phone: s.customer.phone.trim(),
        region: s.region, marketing: s.customer.marketing, notes: '',
      })
      if (!c) return null
      customerId = c.id
    }
  }
  const total = Math.round(n(s.total))
  const order = await st.insert('orders', {
    number: d.orders.reduce((a, o) => Math.max(a, o.number), 0) + 1,
    date: s.date, product_id: product.id, variant_id: variant.id, product_name: product.name, variant_name: variant.name,
    qty: Math.max(1, Math.round(n(s.qty))), unit_price: n(variant.price), unit_cost: unitCost(variant),
    coupon_id: coupon?.id ?? null, coupon_code: coupon?.code ?? '', total,
    method_id: method?.id ?? null, method_name: method?.name ?? '',
    commission: commissionTotal(total, d.commissions, method?.id ?? null),
    customer_id: customerId, customer_name: name || s.customer.email.trim(), region: s.region, channel: s.channel,
    note: s.note.trim(), status: 'pagado', ali_order: '', ali_cost: null, tracking: '', tracking_url: '',
    delivered_on: null, refund: null,
  })
  if (order) await st.insert('order_events', { order_id: order.id, status: 'pagado', note: 'Venta registrada', at: new Date().toISOString() })
  return order
}

export async function setStatus(st: Store, o: Order, status: OrderStatus, note = ''): Promise<void> {
  if (o.status === status) return
  const patch: Partial<Order> = { status }
  if (status === 'entregado' && !o.delivered_on) patch.delivered_on = today()
  const ok = await st.update('orders', o.id, patch)
  if (ok) await st.insert('order_events', { order_id: o.id, status, note: note || `Pasó a ${statusLabel(status)}`, at: new Date().toISOString() })
}

export const NEXT: Partial<Record<OrderStatus, OrderStatus>> = { pagado: 'comprado', comprado: 'en_camino', en_camino: 'entregado' }
export const orderTitle = (o: Order) => `${o.product_name}${o.variant_name && o.variant_name !== 'Única' ? ' ' + o.variant_name : ''}`
