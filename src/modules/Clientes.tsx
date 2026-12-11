import { useMemo, useState } from 'react'
import { orderBreakdown } from '../lib/calc'
import { statusLabel, statusTone } from '../lib/defaults'
import { clp, fdate } from '../lib/format'
import { orderTitle } from '../lib/orders'
import { useStore } from '../lib/store'
import type { Customer } from '../lib/types'
import { Area, Empty, Field, Head, In, Modal, Pill, useConfirm } from '../ui'

export default function Clientes() {
  const st = useStore()
  const d = st.data
  const [q, setQ] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const stats = useMemo(() => {
    const m = new Map<string, { n: number; spent: number; last: string }>()
    for (const o of d.orders) {
      if (!o.customer_id) continue
      const b = orderBreakdown(o)
      const x = m.get(o.customer_id) || { n: 0, spent: 0, last: '' }
      if (b.counts) { x.n++; x.spent += b.revenue }
      if (o.date > x.last) x.last = o.date
      m.set(o.customer_id, x)
    }
    return m
  }, [d.orders])
  const s = q.trim().toLowerCase()
  const list = d.customers.filter((c) => !s || [c.name, c.email, c.phone, c.region].join(' ').toLowerCase().includes(s))
    .sort((a, b) => (stats.get(b.id)?.spent ?? 0) - (stats.get(a.id)?.spent ?? 0) || a.name.localeCompare(b.name))
  const open = d.customers.find((c) => c.id === openId) || null
  const create = async () => {
    const c = await st.insert('customers', { name: 'Nuevo cliente', email: '', phone: '', region: '', marketing: false, notes: '' })
    if (c) setOpenId(c.id)
  }
  return (
    <>
      <Head title="Clientes" sub="Se crean y actualizan solos cuando registras un pedido.">
        <input className="in auto" type="search" placeholder="Buscar cliente…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar cliente" />
        <button className="btn ghost" onClick={() => void create()}>+ Agregar cliente</button>
      </Head>
      {d.customers.length === 0 ? <Empty title="Aún no tienes clientes" text="Aparecerán aquí solos con tu primera venta." />
        : list.length === 0 ? <Empty title="Nadie calza con esa búsqueda" /> : (
          <div className="tbl">
            <table>
              <thead><tr><th>Nombre</th><th>Correo</th><th>Teléfono</th><th>Región</th><th>Marketing</th><th className="r">Compras</th><th className="r">Total gastado</th><th>Última compra</th></tr></thead>
              <tbody>
                {list.map((c) => {
                  const x = stats.get(c.id)
                  return (
                    <tr key={c.id} className="click" onClick={() => setOpenId(c.id)}>
                      <td><b>{c.name}</b></td><td>{c.email || '—'}</td><td>{c.phone || '—'}</td><td>{c.region || '—'}</td>
                      <td>{c.marketing ? <Pill tone="good">Acepta</Pill> : <span className="muted">No</span>}</td>
                      <td className="r">{x?.n ?? 0}</td><td className="r">{clp(x?.spent ?? 0)}</td><td>{fdate(x?.last)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      {open && <Ficha c={open} onClose={() => setOpenId(null)} />}
    </>
  )
}

function Ficha({ c, onClose }: { c: Customer; onClose: () => void }) {
  const st = useStore()
  const d = st.data
  const confirm = useConfirm()
  const orders = d.orders.filter((o) => o.customer_id === c.id).sort((a, b) => (a.date < b.date ? 1 : -1))
  const spent = orders.reduce((a, o) => a + (orderBreakdown(o).counts ? orderBreakdown(o).revenue : 0), 0)
  const up = (patch: Partial<Customer>) => void st.update('customers', c.id, patch)
  const del = async () => {
    if (await confirm({ title: `¿Eliminar a ${c.name}?`, text: 'Sus pedidos se conservan, pero quedan sin ficha de cliente.' })) { onClose(); void st.remove('customers', c.id) }
  }
  return (
    <Modal title={c.name} onClose={onClose} wide>
      <div className="stack">
        <div className="mini">
          <div><span>Pedidos</span><b>{orders.length}</b></div>
          <div><span>Total gastado</span><b>{clp(spent)}</b></div>
        </div>
        <div className="fields">
          <Field label="Nombre"><In value={c.name} onCommit={(v) => v.trim() && up({ name: v.trim() })} /></Field>
          <Field label="Correo"><In type="email" value={c.email} onCommit={(v) => up({ email: v.trim() })} /></Field>
          <Field label="Teléfono"><In value={c.phone} onCommit={(v) => up({ phone: v.trim() })} /></Field>
          <Field label="Región">
            <select className="in" value={c.region} onChange={(e) => up({ region: e.target.value })}>
              <option value="">Sin región</option>
              {[...new Set([...d.settings.regions, c.region].filter(Boolean))].map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
          <label className="check full"><input type="checkbox" checked={c.marketing} onChange={(e) => up({ marketing: e.target.checked })} /> Acepta recibir promociones</label>
          <Field label="Notas" full><Area value={c.notes} onCommit={(v) => up({ notes: v })} /></Field>
        </div>
        <h3>Historial de compras</h3>
        {orders.length === 0 ? <p className="muted small">Todavía no tiene pedidos.</p> : (
          <table className="dt"><tbody>
            {orders.map((o) => <tr key={o.id}><td>#{o.number}</td><td>{fdate(o.date)}</td><td>{orderTitle(o)}{o.qty > 1 ? ` ×${o.qty}` : ''}</td><td><Pill tone={statusTone(o.status)}>{statusLabel(o.status)}</Pill></td><td className="r">{clp(o.total)}</td></tr>)}
          </tbody></table>
        )}
        <div className="row end"><button className="btn ghost del sm" onClick={() => void del()}>Eliminar cliente</button></div>
      </div>
    </Modal>
  )
}
