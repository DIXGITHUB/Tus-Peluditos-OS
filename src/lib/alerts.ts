import { daysBetween, summarize, variantMetrics, monthsInRange } from './calc'
import { clp, dec, monthRange, pct, today } from './format'
import type { Data } from './types'

export interface Alert { id: string; tone: 'warn' | 'bad' | 'good'; text: string; go?: string }

/** Alertas del negocio. Cada una tiene un id estable para poder ocultarla. */
export function buildAlerts(d: Data): Alert[] {
  const a: Alert[] = []
  const s = d.settings
  const t = today()
  if (s.monthly_goal == null) a.push({ id: 'meta-vacia', tone: 'warn', text: 'Falta definir tu meta mensual de ventas. Complétala en Ajustes.', go: 'ajustes' })
  if (!s.launch_date) a.push({ id: 'lanzamiento-vacio', tone: 'warn', text: 'Falta la fecha de lanzamiento de la tienda. Complétala en Ajustes.', go: 'ajustes' })
  for (const c of d.commissions) {
    if (c.active && c.kind === 'gateway' && !c.pct && !c.fixed)
      a.push({ id: `comision-${c.id}`, tone: 'warn', text: `${c.name}: porcentaje por completar. Mientras esté en 0, sus ventas se calculan sin esa comisión.`, go: 'finanzas' })
  }
  const live = new Set(d.products.filter((p) => !p.archived).map((p) => p.id))
  for (const v of d.variants) {
    if (!live.has(v.product_id)) continue
    const m = variantMetrics(v, d.commissions, s.ref_method)
    const p = d.products.find((x) => x.id === v.product_id)
    if (m.price > 0 && m.marginPct * 100 < s.min_margin)
      a.push({ id: `margen-${v.id}`, tone: m.profit <= 0 ? 'bad' : 'warn', text: `${p?.name} ${v.name}: margen de ${pct(m.marginPct)}, bajo tu mínimo de ${s.min_margin}%.`, go: 'productos' })
  }
  const waiting = d.orders.filter((o) => o.status === 'pagado' && daysBetween(o.date, t) >= 1)
  if (waiting.length) a.push({ id: 'pedidos-por-comprar', tone: 'bad', text: `${waiting.length} pedido(s) pagado(s) esperan que los compres en AliExpress.`, go: 'pedidos' })
  const slow = d.orders.filter((o) => o.status === 'en_camino' && daysBetween(o.date, t) > 30)
  if (slow.length) a.push({ id: 'pedidos-lentos', tone: 'warn', text: `${slow.length} pedido(s) llevan más de 30 días en camino. Revisa el seguimiento.`, go: 'pedidos' })

  const ym = t.slice(0, 7)
  const [from, to] = monthRange(ym)
  const orders = d.orders.filter((o) => o.date >= from && o.date <= to)
  const ads = d.ad_spend.filter((x) => x.date >= from && x.date <= to)
  const sum = summarize(orders, ads, d.fixed_costs, monthsInRange(from, to))
  if (sum.ads > 0 && Number.isFinite(sum.roasBreakEven) && sum.roas < sum.roasBreakEven)
    a.push({ id: `roas-${ym}`, tone: 'bad', text: `Este mes tu ROAS es ${dec(sum.roas)} y necesitas al menos ${dec(sum.roasBreakEven)} para no perder plata con la publicidad.`, go: 'publicidad' })
  if (sum.ads > 0 && sum.orders === 0)
    a.push({ id: `ads-sin-ventas-${ym}`, tone: 'bad', text: `Este mes llevas ${clp(sum.ads)} en publicidad y ninguna venta.`, go: 'publicidad' })
  if (s.monthly_goal && sum.revenue >= s.monthly_goal)
    a.push({ id: `meta-cumplida-${ym}`, tone: 'good', text: `¡Meta del mes cumplida! Llevas ${clp(sum.revenue)} de ${clp(s.monthly_goal)}.` })
  return a
}
