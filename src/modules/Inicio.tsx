import { useMemo, useState } from 'react'
import { buildAlerts } from '../lib/alerts'
import { daysBetween, orderBreakdown } from '../lib/calc'
import { CARDS, STATUSES, mergeToggles } from '../lib/defaults'
import { clp, dec, fdate, monthName, monthRange, pct, shiftMonth, today } from '../lib/format'
import { daysOf, summaryFor, summaryForMonth } from '../lib/period'
import { useStore } from '../lib/store'
import { Bars, Head, Kpi, Modal, Pill, Reorder } from '../ui'

type Mode = 'mes' | 'pasado' | 'rango'

export default function Inicio({ go, newSale }: { go: (v: string) => void; newSale: () => void }) {
  const st = useStore()
  const d = st.data
  const s = d.settings
  const t = today()
  const ym = t.slice(0, 7)
  const [mode, setMode] = useState<Mode>('mes')
  const [cFrom, setCFrom] = useState(monthRange(ym)[0])
  const [cTo, setCTo] = useState(t)
  const [custom, setCustom] = useState(false)
  const [showHidden, setShowHidden] = useState(false)

  const [from, to] = mode === 'mes' ? monthRange(ym) : mode === 'pasado' ? monthRange(shiftMonth(ym, -1)) : [cFrom, cTo >= cFrom ? cTo : cFrom]
  const sum = useMemo(() => summaryFor(d, from, to), [d, from, to])
  const orders = useMemo(() => d.orders.filter((o) => o.date >= from && o.date <= to), [d.orders, from, to])
  const alerts = useMemo(() => buildAlerts(d), [d])
  const visible = alerts.filter((a) => !s.hidden_alerts.includes(a.id))
  const hidden = alerts.filter((a) => s.hidden_alerts.includes(a.id))
  const cards = mergeToggles(s.cards, CARDS)
  const label = mode === 'mes' ? monthName(ym) : mode === 'pasado' ? monthName(shiftMonth(ym, -1)) : `${fdate(from)} al ${fdate(to)}`

  const byDay = useMemo(() => daysOf(from, to).map((day) => {
    const os = orders.filter((o) => o.date === day)
    const rev = os.reduce((a, o) => a + orderBreakdown(o).revenue, 0)
    return { label: day.slice(8, 10), a: rev, title: `${fdate(day)}: ${clp(rev)} en ${os.length} pedido(s)` }
  }), [orders, from, to])
  const byMonth = useMemo(() => [-5, -4, -3, -2, -1, 0].map((k) => {
    const m = shiftMonth(ym, k), x = summaryForMonth(d, m)
    return { label: monthName(m).slice(0, 3), a: x.revenue, b: x.net, title: `${monthName(m)}: ventas ${clp(x.revenue)}, ganancia neta ${clp(x.net)}` }
  }), [d, ym])
  const top = useMemo(() => {
    const m = new Map<string, { name: string; units: number; revenue: number; profit: number }>()
    for (const o of orders) {
      const b = orderBreakdown(o)
      if (!b.counts) continue
      const k = o.product_id || o.product_name
      const x = m.get(k) || { name: o.product_name, units: 0, revenue: 0, profit: 0 }
      x.units += b.units; x.revenue += b.revenue; x.profit += b.profit
      m.set(k, x)
    }
    return [...m.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5)
  }, [orders])

  const hide = (id: string) => void st.setSettings({ hidden_alerts: [...new Set([...s.hidden_alerts, id])] })
  const show = (id: string) => void st.setSettings({ hidden_alerts: s.hidden_alerts.filter((x) => x !== id) })
  const launchDays = s.launch_date ? daysBetween(t, s.launch_date) : null
  const goalPct = s.monthly_goal ? Math.min(1, sum.revenue / s.monthly_goal) : 0

  const render: Record<string, () => React.ReactNode> = {
    kpis: () => (
      <div className="grid" key="kpis">
        <Kpi label="Ventas" value={clp(sum.revenue)} sub={`${sum.orders} pedido(s) · ${sum.units} unidad(es)`} />
        <Kpi label="Ganancia neta" value={clp(sum.net)} tone={sum.net < 0 ? 'neg' : sum.net > 0 ? 'pos' : ''} sub="Después de costos, comisiones, fijos y publicidad" />
        <Kpi label="Margen neto" value={sum.revenue ? pct(sum.marginPct) : '—'} tone={sum.revenue && sum.marginPct * 100 < s.min_margin ? 'wrn' : ''} sub={`Mínimo que quieres: ${s.min_margin}%`} />
        <Kpi label="Ticket promedio" value={sum.orders ? clp(sum.aov) : '—'} sub="Lo que paga cada cliente en promedio" />
      </div>
    ),
    alertas: () => (
      <div className="card" key="alertas">
        <div className="row between"><h3>Alertas</h3>
          {hidden.length > 0 && <button className="link" onClick={() => setShowHidden(true)} data-testid="ver-ocultas">Ver alertas ocultas ({hidden.length})</button>}</div>
        {visible.length === 0 ? <p className="muted small">Todo en orden. No hay alertas por ahora.</p> : (
          <div className="alerts">
            {visible.map((a) => (
              <div key={a.id} className={'alert ' + a.tone} data-testid={`alerta-${a.id}`}>
                <span>{a.text}</span>
                <span className="row nowrap">
                  {a.go && <button className="btn ghost xs" onClick={() => go(a.go!)}>Ir</button>}
                  <button className="btn ghost xs" onClick={() => hide(a.id)}>Ocultar</button>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    ),
    meta: () => (
      <div className="card" key="meta">
        <h3>Avance de la meta</h3>
        {s.monthly_goal ? (
          <>
            <div className="big">{pct(sum.revenue / s.monthly_goal, 0)}</div>
            <div className="bar tall"><i style={{ width: `${goalPct * 100}%` }} /></div>
            <p className="muted small">{clp(sum.revenue)} de {clp(s.monthly_goal)} · {sum.revenue >= s.monthly_goal ? '¡Meta cumplida!' : `faltan ${clp(s.monthly_goal - sum.revenue)}`}</p>
          </>
        ) : <Todo text="Aún no defines tu meta mensual." go={() => go('ajustes')} />}
      </div>
    ),
    lanzamiento: () => (
      <div className="card" key="lanzamiento">
        <h3>Lanzamiento</h3>
        {launchDays == null ? <Todo text="Aún no defines la fecha de lanzamiento." go={() => go('ajustes')} /> : (
          <>
            <div className="big">{launchDays > 0 ? `${launchDays} día${launchDays === 1 ? '' : 's'}` : launchDays === 0 ? '¡Es hoy!' : `Hace ${-launchDays} día${launchDays === -1 ? '' : 's'}`}</div>
            <p className="muted small">{launchDays > 0 ? 'Faltan para el' : launchDays === 0 ? 'Lanzamiento el' : 'Lanzaste el'} {fdate(s.launch_date)}</p>
          </>
        )}
      </div>
    ),
    estados: () => (
      <div className="card" key="estados">
        <h3>Pedidos por estado</h3>
        <div className="states">
          {STATUSES.map((x) => (
            <button key={x.id} onClick={() => go('pedidos')}><b>{orders.filter((o) => o.status === x.id).length}</b><Pill tone={x.tone}>{x.label}</Pill></button>
          ))}
        </div>
      </div>
    ),
    equilibrio: () => (
      <div className="card" key="equilibrio">
        <h3>Punto de equilibrio</h3>
        <div className="big">{Number.isFinite(sum.breakEvenOrders) ? `${sum.breakEvenOrders} pedido${sum.breakEvenOrders === 1 ? '' : 's'}` : '—'}</div>
        <p className="muted small">
          {Number.isFinite(sum.breakEvenOrders)
            ? `Necesitas esa cantidad para cubrir ${clp(sum.fixed)} de costos fijos y ${clp(sum.ads)} de publicidad. Llevas ${sum.orders}.`
            : 'Con los números actuales cada venta deja pérdida: revisa precios y costos.'}
          {Number.isFinite(sum.roasBreakEven) ? ` ROAS de equilibrio: ${dec(sum.roasBreakEven)}.` : ''}
        </p>
        {Number.isFinite(sum.breakEvenOrders) && sum.breakEvenOrders > 0 && <div className="bar tall"><i style={{ width: `${Math.min(1, sum.orders / sum.breakEvenOrders) * 100}%` }} /></div>}
      </div>
    ),
    dias: () => (<div className="card" key="dias"><h3>Ventas por día</h3><Bars data={byDay} /></div>),
    meses: () => (
      <div className="card" key="meses">
        <h3>Ventas y ganancia neta por mes</h3><Bars data={byMonth} second />
        <div className="legend"><span><i className="sw-a" />Ventas</span><span><i className="sw-b" />Ganancia neta</span></div>
      </div>
    ),
    top: () => (
      <div className="card" key="top">
        <h3>Top productos</h3>
        {top.length === 0 ? <p className="muted small">Aquí verás qué productos venden más.</p> : (
          <table className="dt"><tbody>
            {top.map((x, i) => <tr key={i}><td>{i + 1}. {x.name}</td><td className="r muted">{x.units} u.</td><td className="r">{clp(x.revenue)}</td><td className={'r ' + (x.profit < 0 ? 'neg' : 'pos')}>{clp(x.profit)}</td></tr>)}
          </tbody></table>
        )}
      </div>
    ),
  }
  const on = cards.filter((c) => c.on)
  const wide = new Set(['kpis', 'alertas', 'dias', 'meses'])

  return (
    <>
      <Head title="Inicio" sub={label}>
        <select className="in auto" value={mode} onChange={(e) => setMode(e.target.value as Mode)} aria-label="Período">
          <option value="mes">Este mes</option><option value="pasado">Mes pasado</option><option value="rango">Rango personalizado</option>
        </select>
        {mode === 'rango' && <>
          <input className="in auto" type="date" value={cFrom} onChange={(e) => e.target.value && setCFrom(e.target.value)} aria-label="Desde" />
          <input className="in auto" type="date" value={cTo} onChange={(e) => e.target.value && setCTo(e.target.value)} aria-label="Hasta" />
        </>}
        <button className="btn ghost" onClick={() => setCustom(true)} data-testid="personalizar-inicio">Personalizar</button>
      </Head>
      {d.orders.length === 0 && (
        <div className="card welcome">
          <div><b>¡Bienvenido a tu tienda! 🐾</b><p className="muted">Todavía no hay ventas. Cuando llegue la primera, regístrala y aquí verás tus números.</p></div>
          <button className="btn accent" onClick={newSale}>+ Nueva venta</button>
        </div>
      )}
      <div className="dash">
        {on.map((c) => <div key={c.id} className={wide.has(c.id) ? 'span2' : ''}>{render[c.id]?.()}</div>)}
        {on.length === 0 && <p className="muted">Apagaste todas las tarjetas. Usa "Personalizar" para volver a mostrarlas.</p>}
      </div>

      {custom && (
        <Modal title="Personalizar el Inicio" onClose={() => setCustom(false)}>
          <p className="muted small">Arrastra o usa las flechas para ordenar. Apaga las tarjetas que no quieras ver. Se guarda solo.</p>
          <Reorder items={cards} label={(id) => CARDS.find((c) => c.id === id)?.label ?? id} onChange={(cards) => void st.setSettings({ cards })} />
        </Modal>
      )}
      {showHidden && (
        <Modal title="Alertas ocultas" onClose={() => setShowHidden(false)}>
          {hidden.length === 0 ? <p className="muted">No hay alertas ocultas.</p> : (
            <div className="alerts">{hidden.map((a) => (
              <div key={a.id} className={'alert ' + a.tone}><span>{a.text}</span><button className="btn ghost xs" onClick={() => show(a.id)}>Mostrar</button></div>
            ))}</div>
          )}
        </Modal>
      )}
    </>
  )
}

const Todo = ({ text, go }: { text: string; go: () => void }) => (
  <div className="todo"><p className="muted small">{text}</p><button className="btn ghost sm" onClick={go}>Completar en Ajustes</button></div>
)
