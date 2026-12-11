import { describe, expect, it } from 'vitest'
import {
  addDays, commissionLines, commissionTotal, daysBetween, fixedMonthly, monthsInRange, n, orderBreakdown,
  simulate, suggestedTotal, summarize, unitCost, variantMetrics, warrantyStatus,
} from './calc'
import { clp, dec, fdate, monthRange, pct, shiftMonth, toCsv } from './format'
import type { AdSpend, Commission, FixedCost, Order, Variant } from './types'

const com = (id: string, pct: number, kind: 'always' | 'gateway', fixed = 0, active = true) =>
  ({ id, user_id: 'u', name: id, pct, fixed, kind, active, sort: 0 }) as Commission
const COMS = [com('shopify', 2, 'always'), com('mp', 3.19, 'gateway'), com('flow', 2.89, 'gateway'), com('tarjetas', 0, 'gateway')]
const variant = (price: number, cost: number, tax: number, ship: number, packaging = 0) =>
  ({ id: 'v', user_id: 'u', product_id: 'p', name: 'x', price, cost, tax, ali_shipping: ship, packaging, ali_link: '', photo_url: '', sort: 0 }) as Variant
const AZUL = variant(24990, 5900, 1121, 2700)
const order = (o: Partial<Order>) => ({ qty: 1, unit_price: 24990, unit_cost: 9721, total: 24990, commission: 1296.981, status: 'pagado', ali_cost: null, refund: null, date: '2026-12-05', ...o }) as Order
const fixed = (amount: number, frequency: 'monthly' | 'yearly', active = true) => ({ id: 'f' + amount, user_id: 'u', name: 'f', amount, frequency, active }) as FixedCost
const FIXED = [fixed(1800, 'monthly'), fixed(14000, 'yearly')]

describe('n', () => {
  it('convierte textos y vacíos a número', () => {
    expect(n('12.5')).toBe(12.5); expect(n('')).toBe(0); expect(n(null)).toBe(0); expect(n('abc')).toBe(0); expect(n(7)).toBe(7)
  })
})

describe('costo unitario', () => {
  it('suma costo + impuesto + envío + empaque', () => {
    expect(unitCost(AZUL)).toBe(9721)
    expect(unitCost(variant(13990, 4187, 796, 2700))).toBe(7683)
    expect(unitCost(variant(17990, 10400, 1976, 2700, 300))).toBe(15376)
    expect(unitCost(null)).toBe(0)
  })
})

describe('comisiones', () => {
  it('Shopify siempre + solo el medio de pago elegido', () => {
    const l = commissionLines(24990, COMS, 'mp')
    expect(l.map((x) => x.id)).toEqual(['shopify', 'mp'])
    expect(l[0].amount).toBeCloseTo(499.8, 6)
    expect(l[1].amount).toBeCloseTo(797.181, 6)
    expect(commissionTotal(24990, COMS, 'mp')).toBeCloseTo(1296.981, 6)
    expect(commissionTotal(24990, COMS, 'flow')).toBeCloseTo(499.8 + 722.211, 6)
  })
  it('sin medio de pago o con comisión 0 solo cobra Shopify', () => {
    expect(commissionTotal(10000, COMS, null)).toBe(200)
    expect(commissionTotal(10000, COMS, 'tarjetas')).toBe(200)
  })
  it('suma el monto fijo e ignora las inactivas', () => {
    expect(commissionTotal(10000, [com('a', 1, 'always', 150)], null)).toBe(250)
    expect(commissionTotal(10000, [com('a', 1, 'always', 150, false)], null)).toBe(0)
  })
})

describe('números de una variante', () => {
  it('YoguiPet Azul con Mercado Pago', () => {
    const m = variantMetrics(AZUL, COMS, 'mp')
    expect(m.unitCost).toBe(9721)
    expect(m.commission).toBeCloseTo(1296.981, 6)
    expect(m.totalCost).toBeCloseTo(11017.981, 6)
    expect(m.profit).toBeCloseTo(13972.019, 6)
    expect(m.marginPct).toBeCloseTo(13972.019 / 24990, 9)
    expect(m.roasBreakEven).toBeCloseTo(24990 / 13972.019, 9)
    expect(m.cpaMax).toBeCloseTo(13972.019, 6)
  })
  it('si se pierde plata no hay ROAS de equilibrio ni CPA', () => {
    const m = variantMetrics(variant(10000, 9000, 1000, 2700), COMS, 'mp')
    expect(m.profit).toBeLessThan(0)
    expect(m.roasBreakEven).toBe(Infinity)
    expect(m.cpaMax).toBe(0)
  })
  it('precio 0 no divide por cero', () => expect(variantMetrics(variant(0, 0, 0, 0), COMS, null).marginPct).toBe(0))
})

describe('total sugerido', () => {
  it('precio × cantidad − cupón', () => {
    expect(suggestedTotal(24990, 1, 0)).toBe(24990)
    expect(suggestedTotal(24990, 1, 10)).toBe(22491)
    expect(suggestedTotal(24990, 2, 10)).toBe(44982)
    expect(suggestedTotal(13990, 3, 15)).toBe(35675)
  })
  it('limita cupón a 0–100 y cantidad mínima 1', () => {
    expect(suggestedTotal(1000, 0, 150)).toBe(0)
    expect(suggestedTotal(1000, 1, -5)).toBe(1000)
  })
})

describe('desglose de un pedido', () => {
  it('pedido normal', () => {
    const b = orderBreakdown(order({}))
    expect(b.revenue).toBe(24990); expect(b.cogs).toBe(9721); expect(b.discount).toBe(0)
    expect(b.profit).toBeCloseTo(13972.019, 6); expect(b.units).toBe(1); expect(b.counts).toBe(true)
  })
  it('con cupón y dos unidades', () => {
    const b = orderBreakdown(order({ qty: 2, total: 44982, commission: 2334.5658 }))
    expect(b.list).toBe(49980); expect(b.discount).toBe(4998); expect(b.cogs).toBe(19442)
    expect(b.profit).toBeCloseTo(44982 - 19442 - 2334.5658, 6); expect(b.units).toBe(2)
  })
  it('usa el costo real de AliExpress cuando está anotado', () => {
    const b = orderBreakdown(order({ status: 'comprado', ali_cost: 10500 }))
    expect(b.cogs).toBe(10500); expect(b.profit).toBeCloseTo(24990 - 10500 - 1296.981, 6)
  })
  it('cancelado sin comprar: todo en cero', () => {
    const b = orderBreakdown(order({ status: 'cancelado' }))
    expect(b).toMatchObject({ revenue: 0, cogs: 0, commission: 0, profit: 0, units: 0, counts: false })
  })
  it('cancelado ya comprado: se pierde el costo real', () => {
    expect(orderBreakdown(order({ status: 'cancelado', ali_cost: 9000 })).profit).toBe(-9000)
  })
  it('reembolso total: se pierde el producto, sin comisión', () => {
    const b = orderBreakdown(order({ status: 'reembolso' }))
    expect(b).toMatchObject({ revenue: 0, commission: 0, cogs: 9721, profit: -9721, units: 0, counts: false })
  })
  it('reembolso parcial: sigue contando como venta', () => {
    const b = orderBreakdown(order({ status: 'reembolso', refund: 5000 }))
    expect(b.revenue).toBe(19990); expect(b.counts).toBe(true)
    expect(b.profit).toBeCloseTo(19990 - 9721 - 1296.981, 6)
  })
  it('reembolso nunca supera el total', () => expect(orderBreakdown(order({ status: 'reembolso', refund: 99999 })).revenue).toBe(0))
  it('garantía: se paga el producto otra vez', () => {
    const b = orderBreakdown(order({ status: 'garantia' }))
    expect(b.extra).toBe(9721); expect(b.profit).toBeCloseTo(24990 - 9721 * 2 - 1296.981, 6)
  })
})

describe('costos fijos', () => {
  it('prorratea los anuales en 12 e ignora los apagados', () => {
    expect(fixedMonthly(FIXED)).toBeCloseTo(1800 + 14000 / 12, 9)
    expect(fixedMonthly([...FIXED, fixed(5000, 'monthly', false)])).toBeCloseTo(2966.6667, 3)
    expect(fixedMonthly([])).toBe(0)
  })
  it('meses de un rango', () => {
    expect(monthsInRange('2026-12-01', '2026-12-31')).toBe(1)
    expect(monthsInRange('2026-11-01', '2026-12-31')).toBe(2)
    expect(monthsInRange('2026-11-16', '2026-11-30')).toBe(0.5)
    expect(monthsInRange('2026-12-17', '2027-01-31')).toBeCloseTo(15 / 31 + 1, 9)
    expect(monthsInRange('2026-12-10', '2026-12-01')).toBe(0)
    expect(monthsInRange('2028-02-01', '2028-02-29')).toBe(1)
  })
})

describe('resumen del período', () => {
  const ads = [{ amount: 10000 }, { amount: 5000 }] as AdSpend[]
  it('ventas, ganancia neta, ticket, ROAS, CPA y equilibrio', () => {
    const s = summarize([order({}), order({}), order({ status: 'cancelado' }), order({ status: 'reembolso' }), order({ status: 'garantia' })], ads, FIXED, 1)
    expect(s.orders).toBe(3); expect(s.units).toBe(3); expect(s.revenue).toBe(74970)
    expect(s.cancelled).toBe(1); expect(s.refunds).toBe(1); expect(s.warranties).toBe(1); expect(s.refundedAmount).toBe(24990)
    const contribution = 13972.019 * 2 - 9721 + (13972.019 - 9721)
    expect(s.contribution).toBeCloseTo(contribution, 6)
    expect(s.fixed).toBeCloseTo(2966.6667, 3); expect(s.ads).toBe(15000)
    expect(s.net).toBeCloseTo(contribution - 2966.666667 - 15000, 3)
    expect(s.marginPct).toBeCloseTo(s.net / 74970, 9)
    expect(s.aov).toBe(24990); expect(s.roas).toBeCloseTo(4.998, 6); expect(s.cpa).toBe(5000)
    expect(s.roasBreakEven).toBeCloseTo(74970 / contribution, 9)
    expect(s.breakEvenOrders).toBe(Math.ceil((2966.666667 + 15000) / (contribution / 3)))
    expect(s.commissions).toBeCloseTo(1296.981 * 3, 6); expect(s.cogs).toBe(9721 * 5)
  })
  it('sin ventas usa el producto principal para el equilibrio', () => {
    const s = summarize([], [], FIXED, 1, 13972.019, 1.79)
    expect(s.revenue).toBe(0); expect(s.net).toBeCloseTo(-2966.6667, 3); expect(s.marginPct).toBe(0)
    expect(s.aov).toBe(0); expect(s.roas).toBe(0); expect(s.breakEvenOrders).toBe(1); expect(s.roasBreakEven).toBe(1.79)
    expect(summarize([], [], FIXED, 1).breakEvenOrders).toBe(Infinity)
  })
  it('prorratea costos fijos por los meses del rango', () => expect(summarize([], [], FIXED, 2.5).fixed).toBeCloseTo(7416.6667, 3))
  it('cuenta descuentos de cupones', () => expect(summarize([order({ total: 22491 })], [], [], 1).discounts).toBe(2499))
})

describe('simulador', () => {
  const base = { price: 24990, unitCost: 9721, couponPct: 10, couponShare: 0, commissionPct: 5.19, commissionFixed: 0, fixed: 2967, ads: 50000, units: 10 }
  it('sin cupones', () => {
    const r = simulate(base)
    expect(r.unitProfitFull).toBeCloseTo(13972.019, 6); expect(r.avgTicket).toBe(24990)
    expect(r.revenue).toBe(249900); expect(r.net).toBeCloseTo(139720.19 - 52967, 6)
    expect(r.marginPct).toBeCloseTo(r.net / 249900, 9)
    expect(r.breakEvenUnits).toBe(4); expect(r.roas).toBeCloseTo(4.998, 6)
    expect(r.roasBreakEven).toBeCloseTo(24990 / 13972.019, 9); expect(r.cpaMax).toBeCloseTo(13972.019 - 296.7, 6)
  })
  it('con la mitad de las ventas usando cupón', () => {
    const r = simulate({ ...base, couponShare: 50 })
    const withCoupon = 22491 - 9721 - 22491 * 0.0519
    expect(r.unitProfitCoupon).toBeCloseTo(withCoupon, 6)
    expect(r.avgProfit).toBeCloseTo((13972.019 + withCoupon) / 2, 6)
    expect(r.avgTicket).toBe(23740.5); expect(r.net).toBeCloseTo(r.avgProfit * 10 - 52967, 6)
  })
  it('comisión fija y pérdida', () => {
    const r = simulate({ ...base, price: 9000, commissionFixed: 100 })
    expect(r.unitProfitFull).toBeCloseTo(9000 - 9721 - 467.1 - 100, 6)
    expect(r.breakEvenUnits).toBe(Infinity); expect(r.roasBreakEven).toBe(Infinity); expect(r.cpaMax).toBe(0); expect(r.net).toBeLessThan(0)
  })
  it('cero unidades no divide por cero', () => {
    const r = simulate({ ...base, units: 0, ads: 0 })
    expect(r.revenue).toBe(0); expect(r.marginPct).toBe(0); expect(r.roas).toBe(0); expect(r.net).toBe(-2967)
  })
})

describe('garantías y fechas', () => {
  it('días entre fechas y sumar días', () => {
    expect(daysBetween('2026-12-01', '2026-12-31')).toBe(30); expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1)
    expect(addDays('2026-12-11', 30)).toBe('2027-01-10'); expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })
  it('días restantes desde la entrega', () => {
    expect(warrantyStatus('2026-12-01', { days: 30 }, '2026-12-11')).toMatchObject({ elapsed: 10, remaining: 20, active: true, expires: '2026-12-31' })
    expect(warrantyStatus('2026-12-01', { days: 10 }, '2026-12-11')).toMatchObject({ remaining: 0, active: true, progress: 1 })
    expect(warrantyStatus('2026-12-01', { days: 10 }, '2026-12-12')).toMatchObject({ remaining: -1, active: false })
    expect(warrantyStatus('2026-06-01', { days: 180 }, '2026-08-30').progress).toBe(0.5)
  })
})

describe('formato chileno', () => {
  it('pesos', () => {
    expect(clp(24990)).toBe('$24.990'); expect(clp(1234567.6)).toBe('$1.234.568'); expect(clp(0)).toBe('$0')
    expect(clp(-9721)).toBe('-$9.721'); expect(clp(null)).toBe('$0'); expect(clp(Infinity)).toBe('—')
  })
  it('porcentajes, decimales y fechas', () => {
    expect(pct(0.5591)).toBe('55,9%'); expect(pct(0.3, 0)).toBe('30%'); expect(dec(1.789)).toBe('1,79'); expect(dec(Infinity)).toBe('—')
    expect(fdate('2026-12-11')).toBe('11-12-2026'); expect(fdate(null)).toBe('—')
  })
  it('meses', () => {
    expect(monthRange('2026-02')).toEqual(['2026-02-01', '2026-02-28']); expect(monthRange('2028-02')[1]).toBe('2028-02-29')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12'); expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  })
  it('CSV separado por ; (Excel en español) y con comillas escapadas', () => {
    expect(toCsv([['a', 'b;c'], ['d"e', 1]]).replace(/^\uFEFF/, '').split('\r\n')).toEqual(['a;"b;c"', '"d""e";1'])
  })
})
