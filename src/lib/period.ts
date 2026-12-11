import { addDays, monthsInRange, summarize, variantMetrics, type Summary } from './calc'
import { monthRange } from './format'
import type { Data } from './types'

/** Ganancia y ROAS de equilibrio promedio del primer producto: referencia cuando aún no hay ventas. */
export function fallback(d: Data): { profit: number; roas: number } {
  const p = d.products.filter((x) => !x.archived).sort((a, b) => a.sort - b.sort)[0]
  const vs = p ? d.variants.filter((v) => v.product_id === p.id) : []
  if (!vs.length) return { profit: 0, roas: Infinity }
  const ms = vs.map((v) => variantMetrics(v, d.commissions, d.settings.ref_method))
  const profit = ms.reduce((a, m) => a + m.profit, 0) / ms.length
  const price = ms.reduce((a, m) => a + m.price, 0) / ms.length
  return { profit, roas: profit > 0 ? price / profit : Infinity }
}

export function summaryFor(d: Data, from: string, to: string): Summary {
  const f = fallback(d)
  return summarize(
    d.orders.filter((o) => o.date >= from && o.date <= to),
    d.ad_spend.filter((a) => a.date >= from && a.date <= to),
    d.fixed_costs, monthsInRange(from, to), f.profit, f.roas)
}
export const summaryForMonth = (d: Data, ym: string) => summaryFor(d, ...monthRange(ym))

export function daysOf(from: string, to: string): string[] {
  const out: string[] = []
  for (let x = from; x <= to && out.length < 400; x = addDays(x, 1)) out.push(x)
  return out
}
