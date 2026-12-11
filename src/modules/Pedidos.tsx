import { useMemo, useState } from 'react'
import { commissionTotal, n, orderBreakdown, warrantyStatus } from '../lib/calc'
import { STATUSES, statusLabel, statusTone } from '../lib/defaults'
import { clp, fdate, fdatetime, pct, today } from '../lib/format'
import { NEXT, orderTitle, setStatus } from '../lib/orders'
import { useStore } from '../lib/store'
import type { Order, OrderStatus } from '../lib/types'
import { Area, Empty, Field, Head, In, Modal, Pill, useConfirm } from '../ui'

export default function Pedidos({ newSale }: { newSale: () => void }) {
  const st = useStore()
  const d = st.data
  const [view, setView] = useState<'tabla' | 'kanban'>(() => (localStorage.getItem('tp-os-pedidos-vista') as 'tabla' | 'kanban') || 'tabla')
  const [q, setQ] = useState('')
  const [fStatus, setFStatus] = useState('')
  const [fProduct, setFProduct] = useState('')
  const [fMethod, setFMethod] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [drag, setDrag] = useState<string | null>(null)

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return d.orders.filter((o) =>
      (!fStatus || o.status === fStatus) && (!fProduct || o.product_id === fProduct) && (!fMethod || o.method_id === fMethod) &&
      (!from || o.date >= from) && (!to || o.date <= to) &&
      (!s || [o.customer_name, o.product_name, o.variant_name, o.ali_order, o.tracking, o.note, '#' + o.number, o.coupon_code].join(' ').toLowerCase().includes(s)),
    ).sort((a, b) => (a.date === b.date ? b.number - a.number : a.date < b.date ? 1 : -1))
  }, [d.orders, q, fStatus, fProduct, fMethod, from, to])
  const open = d.orders.find((o) => o.id === openId) || null
  const filtered = !!(q || fStatus || fProduct || fMethod || from || to)
  const setV = (v: 'tabla' | 'kanban') => { setView(v); localStorage.setItem('tp-os-pedidos-vista', v) }
  const main = d.warranties.slice().sort((a, b) => a.sort - b.sort)[0]

  return (
    <>
      <Head title="Pedidos" sub="Cada venta, desde que te pagan hasta que llega y vence su garantía.">
        <div className="seg">
          <button className={view === 'tabla' ? 'on' : ''} onClick={() => setV('tabla')}>Tabla</button>
          <button className={view === 'kanban' ? 'on' : ''} onClick={() => setV('kanban')}>Kanban</button>
        </div>
        <button className="btn accent" onClick={newSale}>+ Nueva venta</button>
      </Head>

      <div className="filters card">
        <input className="in" type="search" placeholder="Buscar cliente, producto, n° de pedido…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
        <select className="in" value={fStatus} onChange={(e) => setFStatus(e.target.value)} aria-label="Estado">
          <option value="">Todos los estados</option>{STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
        <select className="in" value={fProduct} onChange={(e) => setFProduct(e.target.value)} aria-label="Producto">
          <option value="">Todos los productos</option>{d.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className="in" value={fMethod} onChange={(e) => setFMethod(e.target.value)} aria-label="Medio de pago">
          <option value="">Todos los medios de pago</option>{d.commissions.filter((c) => c.kind === 'gateway').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <label className="inline">Desde <input className="in" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="inline">Hasta <input className="in" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        {filtered && <button className="btn ghost sm" onClick={() => { setQ(''); setFStatus(''); setFProduct(''); setFMethod(''); setFrom(''); setTo('') }}>Limpiar</button>}
      </div>

      {d.orders.length === 0 ? (
        <Empty title="Todavía no hay pedidos" text="Cuando llegue tu primera venta, regístrala aquí en unos segundos.">
          <button className="btn accent" onClick={newSale}>+ Nueva venta</button>
        </Empty>
      ) : list.length === 0 ? (
        <Empty title="Ningún pedido calza con esos filtros" text="Prueba cambiando la búsqueda o limpiando los filtros." />
      ) : view === 'tabla' ? (
        <div className="tbl">
          <table>
            <thead><tr><th>N°</th><th>Fecha</th><th>Producto</th><th>Cliente</th><th>Estado</th><th>Pago</th><th className="r">Total</th><th className="r">Ganancia</th><th>Garantía</th></tr></thead>
            <tbody>
              {list.map((o) => {
                const b = orderBreakdown(o)
                const w = main && o.delivered_on ? warrantyStatus(o.delivered_on, main, today()) : null
                return (
                  <tr key={o.id} className="click" onClick={() => setOpenId(o.id)} data-testid={`pedido-${o.number}`}>
                    <td>#{o.number}</td><td>{fdate(o.date)}</td>
                    <td>{orderTitle(o)}{o.qty > 1 ? ` ×${o.qty}` : ''}</td>
                    <td>{o.customer_name || '—'}</td>
                    <td><Pill tone={statusTone(o.status)}>{statusLabel(o.status)}</Pill></td>
                    <td>{o.method_name || '—'}</td>
                    <td className="r">{clp(o.total)}</td>
                    <td className={'r ' + (b.profit < 0 ? 'neg' : '')}>{clp(b.profit)}</td>
                    <td>{w ? (w.active ? `${w.remaining} días` : 'Vencida') : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="kanban">
          {STATUSES.map((s) => {
            const col = list.filter((o) => o.status === s.id)
            return (
              <div key={s.id} className="kcol" onDragOver={(e) => e.preventDefault()}
                onDrop={() => { const o = d.orders.find((x) => x.id === drag); if (o) void setStatus(st, o, s.id); setDrag(null) }}>
                <div className="kcol-h"><Pill tone={s.tone}>{s.label}</Pill><span className="muted">{col.length}</span></div>
                {col.map((o) => (
                  <div key={o.id} className="kcard" draggable onDragStart={() => setDrag(o.id)} onClick={() => setOpenId(o.id)}>
                    <div className="row between"><b>#{o.number} {orderTitle(o)}</b><span>{clp(o.total)}</span></div>
                    <small className="muted">{fdate(o.date)} · {o.customer_name || 'Sin cliente'}</small>
                    {NEXT[o.status] && (
                      <button className="btn ghost xs" onClick={(e) => { e.stopPropagation(); void setStatus(st, o, NEXT[o.status]!) }}>
                        Pasar a {statusLabel(NEXT[o.status]!)} →
                      </button>
                    )}
                  </div>
                ))}
                {col.length === 0 && <small className="muted">Nada aquí</small>}
              </div>
            )
          })}
        </div>
      )}
      {open && <Detalle o={open} onClose={() => setOpenId(null)} />}
    </>
  )
}

function Detalle({ o, onClose }: { o: Order; onClose: () => void }) {
  const st = useStore()
  const d = st.data
  const confirm = useConfirm()
  const b = orderBreakdown(o)
  const up = (patch: Partial<Order>) => void st.update('orders', o.id, patch)
  const events = d.order_events.filter((e) => e.order_id === o.id).sort((a, x) => (a.at < x.at ? 1 : -1))
  const next = NEXT[o.status]
  const methods = d.commissions.filter((c) => c.kind === 'gateway')
  const t = today()

  const del = async () => {
    if (await confirm({ title: `¿Eliminar el pedido #${o.number}?`, text: 'Se borra el pedido y su historial. No se puede deshacer.' })) {
      onClose()
      void st.remove('orders', o.id)
    }
  }
  return (
    <Modal title={`Pedido #${o.number} · ${orderTitle(o)}`} onClose={onClose} wide>
      <div className="stack">
        <div className="row between">
          <div className="row">
            <Pill tone={statusTone(o.status)}>{statusLabel(o.status)}</Pill>
            <span className="muted">{fdate(o.date)} · {o.qty} unidad(es){o.coupon_code ? ` · cupón ${o.coupon_code}` : ''}</span>
          </div>
          <div className="row">
            {next && <button className="btn accent sm" data-testid="avanzar" onClick={() => void setStatus(st, o, next)}>Pasar a {statusLabel(next)} →</button>}
            <select className="in auto" aria-label="Cambiar estado" value={o.status} onChange={(e) => void setStatus(st, o, e.target.value as OrderStatus)}>
              {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </div>
        </div>

        <div className="steps">
          {STATUSES.slice(0, 4).map((s, i) => {
            const idx = STATUSES.findIndex((x) => x.id === o.status)
            return <div key={s.id} className={'step' + (idx >= i && idx < 4 ? ' done' : idx >= 4 && o.status !== 'cancelado' ? ' done' : '')}><i>{i + 1}</i><span>{s.label}</span></div>
          })}
        </div>

        <div className="mini">
          <div><span>Total cobrado</span><b>{clp(o.total)}</b></div>
          <div><span>Costo {o.ali_cost != null ? 'real' : 'estimado'}</span><b>{clp(b.cogs + b.extra)}</b></div>
          <div><span>Comisiones</span><b>{clp(b.commission)}</b></div>
          <div><span>Ganancia</span><b className={b.profit < 0 ? 'neg' : 'pos'}>{clp(b.profit)}</b></div>
          <div><span>Margen</span><b>{b.revenue ? pct(b.profit / b.revenue) : '—'}</b></div>
        </div>

        <h3>AliExpress y envío</h3>
        <div className="fields">
          <Field label="N° de pedido AliExpress"><In value={o.ali_order} onCommit={(v) => up({ ali_order: v })} /></Field>
          <Field label="Costo real pagado" hint={`Estimado: ${clp(o.unit_cost * o.qty)}`}>
            <In type="number" value={o.ali_cost} onCommit={(v) => up({ ali_cost: v === '' ? null : n(v) })} /></Field>
          <Field label="N° de seguimiento"><In value={o.tracking} onCommit={(v) => up({ tracking: v })} /></Field>
          <Field label="Link de seguimiento" hint={o.tracking_url ? undefined : 'Pega el enlace para rastrear'}>
            <In value={o.tracking_url} onCommit={(v) => up({ tracking_url: v })} placeholder="https://" /></Field>
          <Field label="Fecha de entrega"><In type="date" value={o.delivered_on} onCommit={(v) => up({ delivered_on: v || null })} /></Field>
          {o.status === 'reembolso' && (
            <Field label="Monto reembolsado" hint="Vacío = se devolvió todo">
              <In type="number" value={o.refund} onCommit={(v) => up({ refund: v === '' ? null : n(v) })} /></Field>
          )}
        </div>
        {o.tracking_url && <a className="btn ghost sm" href={o.tracking_url} target="_blank" rel="noreferrer">Abrir seguimiento ↗</a>}

        <h3>Venta</h3>
        <div className="fields">
          <Field label="Fecha de venta"><In type="date" value={o.date} onCommit={(v) => v && up({ date: v })} /></Field>
          <Field label="Total cobrado">
            <In type="number" value={o.total} onCommit={(v) => up({ total: Math.round(n(v)), commission: commissionTotal(Math.round(n(v)), d.commissions, o.method_id) })} /></Field>
          <Field label="Medio de pago">
            <select className="in" value={o.method_id ?? ''} onChange={(e) => {
              const m = methods.find((x) => x.id === e.target.value)
              up({ method_id: m?.id ?? null, method_name: m?.name ?? '', commission: commissionTotal(o.total, d.commissions, m?.id ?? null) })
            }}>
              <option value="">Otro / sin comisión de pago</option>
              {methods.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Canal">
            <select className="in" value={o.channel} onChange={(e) => up({ channel: e.target.value })}>
              <option value="">Sin canal</option>
              {[...new Set([...d.settings.channels, o.channel].filter(Boolean))].map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Cliente"><In value={o.customer_name} onCommit={(v) => up({ customer_name: v })} /></Field>
          <Field label="Región">
            <select className="in" value={o.region} onChange={(e) => up({ region: e.target.value })}>
              <option value="">Sin región</option>
              {[...new Set([...d.settings.regions, o.region].filter(Boolean))].map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
          <Field label="Nota" full><Area value={o.note} onCommit={(v) => up({ note: v })} rows={2} /></Field>
        </div>

        <h3>Garantías</h3>
        {!o.delivered_on ? <p className="muted small">Empiezan a correr cuando el pedido se marca como entregado.</p> : d.warranties.length === 0 ? <p className="muted small">No tienes garantías configuradas.</p> : (
          <div className="stack sm">
            {d.warranties.slice().sort((a, x) => a.sort - x.sort).map((w) => {
              const s = warrantyStatus(o.delivered_on!, w, t)
              return (
                <div key={w.id} className="gline">
                  <div className="row between"><span>{w.name} ({w.days} días)</span>
                    <b className={s.active ? (s.progress > 0.8 ? 'wrn' : 'pos') : 'muted'}>{s.active ? `Quedan ${s.remaining} días` : 'Vencida'} · hasta {fdate(s.expires)}</b></div>
                  <div className="bar"><i style={{ width: `${s.progress * 100}%` }} className={s.active ? '' : 'off'} /></div>
                </div>
              )
            })}
          </div>
        )}

        <h3>Historial</h3>
        <ul className="timeline">
          {events.map((e) => <li key={e.id}><b>{statusLabel(e.status)}</b><span className="muted"> · {fdatetime(e.at)}{e.note ? ` · ${e.note}` : ''}</span></li>)}
          {events.length === 0 && <li className="muted">Sin movimientos.</li>}
        </ul>
        <div className="row end"><button className="btn ghost del sm" onClick={() => void del()}>Eliminar pedido</button></div>
      </div>
    </Modal>
  )
}
