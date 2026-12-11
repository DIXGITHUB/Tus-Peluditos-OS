import { useMemo, useState } from 'react'
import { fixedMonthly, orderBreakdown } from '../lib/calc'
import { statusLabel, statusTone } from '../lib/defaults'
import { clp, fdate, monthName, monthRange, pct, today } from '../lib/format'
import { orderTitle } from '../lib/orders'
import { summaryForMonth } from '../lib/period'
import { useStore } from '../lib/store'
import { Head, Kpi, Pill } from '../ui'
import { ComisionesEditor, CostosFijosEditor } from './Editores'

export default function Finanzas() {
  const st = useStore()
  const d = st.data
  const t = today()
  const months = useMemo(() => [...new Set([t.slice(0, 7), ...d.orders.map((o) => o.date.slice(0, 7)), ...d.ad_spend.map((a) => a.date.slice(0, 7))])].sort().reverse(), [d.orders, d.ad_spend, t])
  const [ym, setYm] = useState(t.slice(0, 7))
  const s = summaryForMonth(d, ym)
  const [from, to] = monthRange(ym)
  const issues = d.orders.filter((o) => o.date >= from && o.date <= to && ['garantia', 'reembolso', 'cancelado'].includes(o.status))
  const live = d.orders.filter((o) => o.date >= from && o.date <= to && o.status !== 'cancelado').length
  const rate = live ? (s.refunds + s.warranties) / live : 0
  const line = (label: string, v: number, cls = '') => <tr className={cls}><td>{label}</td><td className="r">{clp(v)}</td></tr>

  return (
    <>
      <Head title="Finanzas" sub="Cuánto entra, cuánto sale y cuánto te queda cada mes.">
        <select className="in auto" value={ym} onChange={(e) => setYm(e.target.value)} aria-label="Mes">
          {months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
        </select>
      </Head>
      <div className="grid">
        <Kpi label="Ventas" value={clp(s.revenue)} sub={`${s.orders} pedido(s)`} />
        <Kpi label="Ganancia neta" value={clp(s.net)} tone={s.net < 0 ? 'neg' : s.net > 0 ? 'pos' : ''} />
        <Kpi label="Costos fijos al mes" value={clp(fixedMonthly(d.fixed_costs))} sub="Anuales divididos en 12" />
        <Kpi label="Garantías y reembolsos" value={`${s.warranties + s.refunds}`} sub={live ? `${pct(rate)} de los pedidos` : 'Sin pedidos'} />
      </div>
      <div className="grid2">
        <div className="card">
          <h3>Estado de resultados · {monthName(ym)}</h3>
          <table className="dt pl"><tbody>
            {line('Ventas cobradas', s.revenue + s.refundedAmount)}
            {line('− Reembolsos', -s.refundedAmount)}
            {line('= Ingresos', s.revenue, 'sum')}
            {line('− Costo de productos (AliExpress)', -s.cogs)}
            {line('− Comisiones (Shopify y pagos)', -s.commissions)}
            {line('= Ganancia de las ventas', s.contribution, 'sum')}
            {line('− Costos fijos', -s.fixed)}
            {line('− Publicidad', -s.ads)}
            <tr className={'sum total ' + (s.net < 0 ? 'neg' : 'pos')}><td>= Ganancia neta</td><td className="r">{clp(s.net)}</td></tr>
          </tbody></table>
          <p className="muted small">Descuentos entregados con cupones: {clp(s.discounts)}.</p>
        </div>
        <div className="card">
          <h3>Historial por mes</h3>
          <div className="tbl flat"><table>
            <thead><tr><th>Mes</th><th className="r">Pedidos</th><th className="r">Ventas</th><th className="r">Publicidad</th><th className="r">Ganancia neta</th></tr></thead>
            <tbody>
              {months.map((m) => {
                const x = summaryForMonth(d, m)
                return <tr key={m} className="click" onClick={() => setYm(m)}><td>{monthName(m)}</td><td className="r">{x.orders}</td><td className="r">{clp(x.revenue)}</td><td className="r">{clp(x.ads)}</td><td className={'r ' + (x.net < 0 ? 'neg' : 'pos')}>{clp(x.net)}</td></tr>
              })}
            </tbody>
          </table></div>
        </div>
      </div>
      <div className="card"><h3>Costos fijos</h3><p className="muted small">Lo que pagas vendas o no. Los anuales se reparten en 12 meses.</p><CostosFijosEditor /></div>
      <div className="card"><h3>Comisiones y medios de pago</h3><p className="muted small">Shopify se cobra en todas las ventas; el medio de pago, según cuál use el cliente.</p><ComisionesEditor /></div>
      <div className="card">
        <h3>Reembolsos, garantías y cancelados · {monthName(ym)}</h3>
        {issues.length === 0 ? <p className="muted small">Ninguno este mes. ¡Bien!</p> : (
          <table className="dt"><tbody>
            {issues.map((o) => {
              const b = orderBreakdown(o)
              return <tr key={o.id}><td>#{o.number}</td><td>{fdate(o.date)}</td><td>{orderTitle(o)}</td><td>{o.customer_name || '—'}</td><td><Pill tone={statusTone(o.status)}>{statusLabel(o.status)}</Pill></td><td className={'r ' + (b.profit < 0 ? 'neg' : '')}>{clp(b.profit)}</td></tr>
            })}
          </tbody></table>
        )}
      </div>
    </>
  )
}
