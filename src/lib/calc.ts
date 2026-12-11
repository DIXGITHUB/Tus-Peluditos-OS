// Cálculos de dinero de Tus Peluditos OS. Funciones puras: se prueban en calc.test.ts.
// Conservan las fórmulas de reference/finanzas-original.html, adaptadas a dropshipping (sin stock).
import type { AdSpend, Commission, FixedCost, Order, OrderStatus, SimInput, Variant, Warranty } from './types'

export const n = (v: unknown): number => {
  const x = typeof v === 'number' ? v : parseFloat(String(v ?? ''))
  return Number.isFinite(x) ? x : 0
}

type VariantCosts = Pick<Variant, 'cost' | 'tax' | 'ali_shipping' | 'packaging'>

/** Costo unitario = producto + impuesto + envío AliExpress + empaque. */
export const unitCost = (v: VariantCosts | null | undefined): number =>
  v ? n(v.cost) + n(v.tax) + n(v.ali_shipping) + n(v.packaging) : 0

/** Comisiones que aplican a un cobro: las "siempre" (Shopify) + el medio de pago elegido. */
export function commissionLines(total: number, commissions: Commission[], methodId: string | null) {
  return commissions
    .filter((c) => c.active !== false && (c.kind === 'always' || c.id === methodId))
    .map((c) => ({ id: c.id, name: c.name, amount: (total * n(c.pct)) / 100 + n(c.fixed) }))
}
export const commissionTotal = (total: number, commissions: Commission[], methodId: string | null): number =>
  commissionLines(total, commissions, methodId).reduce((a, c) => a + c.amount, 0)

export interface VariantMetrics {
  price: number; unitCost: number; commission: number; totalCost: number
  profit: number; marginPct: number; roasBreakEven: number; cpaMax: number
}
/** Números de una variante vendida a precio de lista con el medio de pago de referencia. */
export function variantMetrics(v: Variant, commissions: Commission[], refMethodId: string | null): VariantMetrics {
  const price = n(v.price)
  const uc = unitCost(v)
  const commission = commissionTotal(price, commissions, refMethodId)
  const totalCost = uc + commission
  const profit = price - totalCost
  return {
    price, unitCost: uc, commission, totalCost, profit,
    marginPct: price ? profit / price : 0,
    roasBreakEven: profit > 0 ? price / profit : Infinity,
    cpaMax: Math.max(0, profit),
  }
}

/** Total sugerido al cliente: precio × cantidad − cupón, redondeado al peso. */
export const suggestedTotal = (price: number, qty: number, couponPct: number): number =>
  Math.round(n(price) * Math.max(1, n(qty)) * (1 - Math.min(100, Math.max(0, n(couponPct))) / 100))

export const ACTIVE_STATUSES: OrderStatus[] = ['pagado', 'comprado', 'en_camino', 'entregado', 'garantia']
const BOUGHT: OrderStatus[] = ['comprado', 'en_camino', 'entregado', 'garantia', 'reembolso']

export interface OrderBreakdown {
  list: number; discount: number; revenue: number; cogs: number; commission: number
  extra: number; cost: number; profit: number; units: number; counts: boolean
}
type OrderMoney = Pick<Order, 'qty' | 'unit_price' | 'unit_cost' | 'total' | 'commission' | 'status' | 'ali_cost' | 'refund'>

/**
 * Desglose de un pedido.
 * - Costo: el costo real pagado en AliExpress si ya se anotó; si no, costo unitario × cantidad.
 * - Cancelado: no cuenta como venta; solo cuesta si ya se había comprado (ali_cost anotado).
 * - Reembolso: se devuelve el monto reembolsado (todo, si no se indica); el producto ya se pagó.
 *   Con reembolso total no se cobran comisiones (igual que la app original).
 * - Garantía: se suma el costo de reenviar el producto.
 */
export function orderBreakdown(o: OrderMoney): OrderBreakdown {
  const qty = Math.max(1, n(o.qty))
  const list = n(o.unit_price) * qty
  const total = n(o.total)
  const estimated = n(o.unit_cost) * qty
  const hasReal = o.ali_cost != null && String(o.ali_cost) !== ''
  let revenue = total
  let cogs = hasReal ? n(o.ali_cost) : estimated
  let commission = n(o.commission)
  let extra = 0
  let units = qty
  let counts = true
  if (o.status === 'cancelado') {
    revenue = 0; commission = 0; units = 0; counts = false
    cogs = hasReal ? n(o.ali_cost) : 0
  } else if (o.status === 'reembolso') {
    const refund = o.refund == null ? total : Math.min(total, Math.max(0, n(o.refund)))
    revenue = total - refund
    if (revenue === 0) { commission = 0; units = 0; counts = false }
  } else if (o.status === 'garantia') {
    extra = estimated
  }
  const cost = cogs + commission + extra
  return { list, discount: list - total, revenue, cogs, commission, extra, cost, profit: revenue - cost, units, counts }
}
export const isBought = (s: OrderStatus) => BOUGHT.includes(s)

/** Costos fijos al mes: los anuales se prorratean en 12. */
export const fixedMonthly = (fixed: FixedCost[]): number =>
  fixed.reduce((a, f) => a + (f.active === false ? 0 : f.frequency === 'yearly' ? n(f.amount) / 12 : n(f.amount)), 0)

/** Meses (posiblemente fraccionados) que cubre un rango de fechas inclusivo, para prorratear costos fijos. */
export function monthsInRange(from: string, to: string): number {
  if (!from || !to || to < from) return 0
  let total = 0
  const [fy, fm] = from.split('-').map(Number)
  const [ty, tm] = to.split('-').map(Number)
  for (let y = fy, m = fm; y < ty || (y === ty && m <= tm); m === 12 ? (y++, (m = 1)) : m++) {
    const dim = new Date(y, m, 0).getDate()
    const start = y === fy && m === fm ? Number(from.slice(8, 10)) : 1
    const end = y === ty && m === tm ? Number(to.slice(8, 10)) : dim
    total += (end - start + 1) / dim
  }
  return total
}

export interface Summary {
  orders: number; units: number; revenue: number; contribution: number; discounts: number
  fixed: number; ads: number; net: number; marginPct: number; aov: number
  roas: number; cpa: number; roasBreakEven: number; breakEvenOrders: number
  refunds: number; warranties: number; cancelled: number; refundedAmount: number; commissions: number; cogs: number
}
/**
 * Resumen de un período. `fallbackProfit`/`fallbackRoas` se usan cuando aún no hay ventas
 * (ganancia y ROAS de equilibrio del producto principal), igual que la app original.
 */
export function summarize(orders: Order[], ads: AdSpend[], fixed: FixedCost[], months: number,
  fallbackProfit = 0, fallbackRoas = Infinity): Summary {
  const r: Summary = { orders: 0, units: 0, revenue: 0, contribution: 0, discounts: 0, fixed: 0, ads: 0, net: 0,
    marginPct: 0, aov: 0, roas: 0, cpa: 0, roasBreakEven: Infinity, breakEvenOrders: Infinity,
    refunds: 0, warranties: 0, cancelled: 0, refundedAmount: 0, commissions: 0, cogs: 0 }
  for (const o of orders) {
    const b = orderBreakdown(o)
    r.units += b.units; r.revenue += b.revenue; r.contribution += b.profit
    r.commissions += b.commission; r.cogs += b.cogs + b.extra
    if (b.counts) { r.orders++; r.discounts += Math.max(0, b.discount) }
    if (o.status === 'reembolso') { r.refunds++; r.refundedAmount += n(o.total) - b.revenue }
    if (o.status === 'garantia') r.warranties++
    if (o.status === 'cancelado') r.cancelled++
  }
  r.fixed = fixedMonthly(fixed) * months
  r.ads = ads.reduce((a, x) => a + n(x.amount), 0)
  r.net = r.contribution - r.fixed - r.ads
  r.marginPct = r.revenue ? r.net / r.revenue : 0
  r.aov = r.orders ? r.revenue / r.orders : 0
  r.roas = r.ads ? r.revenue / r.ads : 0
  r.cpa = r.orders && r.ads ? r.ads / r.orders : 0
  const perOrder = r.orders ? r.contribution / r.orders : fallbackProfit
  r.breakEvenOrders = perOrder > 0 ? Math.ceil((r.fixed + r.ads) / perOrder) : Infinity
  r.roasBreakEven = r.revenue && r.contribution > 0 ? r.revenue / r.contribution : fallbackRoas
  return r
}

export interface SimResult {
  unitProfitFull: number; unitProfitCoupon: number; avgProfit: number; avgTicket: number
  revenue: number; net: number; marginPct: number; breakEvenUnits: number
  roasBreakEven: number; roas: number; cpaMax: number
}
/** Simulador: ganancia esperada con precio, costo, cupón, publicidad y unidades. */
export function simulate(s: SimInput): SimResult {
  const price = n(s.price), cost = n(s.unitCost), com = n(s.commissionPct) / 100, fc = n(s.commissionFixed)
  const share = Math.min(100, Math.max(0, n(s.couponShare))) / 100
  const priceCoupon = price * (1 - Math.min(100, Math.max(0, n(s.couponPct))) / 100)
  const m = (p: number) => p - cost - p * com - fc
  const unitProfitFull = m(price), unitProfitCoupon = m(priceCoupon)
  const avgProfit = unitProfitFull * (1 - share) + unitProfitCoupon * share
  const avgTicket = price * (1 - share) + priceCoupon * share
  const units = n(s.units), fixed = n(s.fixed), ads = n(s.ads)
  const revenue = units * avgTicket
  const net = units * avgProfit - fixed - ads
  return {
    unitProfitFull, unitProfitCoupon, avgProfit, avgTicket, revenue, net,
    marginPct: revenue ? net / revenue : 0,
    breakEvenUnits: avgProfit > 0 ? Math.ceil((fixed + ads) / avgProfit) : Infinity,
    roasBreakEven: avgProfit > 0 ? avgTicket / avgProfit : Infinity,
    roas: ads && units ? revenue / ads : 0,
    cpaMax: Math.max(0, avgProfit - (units ? fixed / units : 0)),
  }
}

const dayNum = (d: string) => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000)
export const daysBetween = (from: string, to: string) => dayNum(to) - dayNum(from)
export function addDays(d: string, days: number): string {
  return new Date(dayNum(d) * 86400000 + days * 86400000).toISOString().slice(0, 10)
}
/** Estado de una garantía: corre desde la fecha de entrega. */
export function warrantyStatus(deliveredOn: string, w: Pick<Warranty, 'days'>, today: string) {
  const elapsed = daysBetween(deliveredOn, today)
  const remaining = n(w.days) - elapsed
  return { elapsed, remaining, active: remaining >= 0, expires: addDays(deliveredOn, n(w.days)),
    progress: n(w.days) ? Math.min(1, Math.max(0, elapsed / n(w.days))) : 1 }
}
