import { useState, type FormEvent } from 'react'
import { n, orderBreakdown } from '../lib/calc'
import { clp } from '../lib/format'
import { useStore } from '../lib/store'
import { Empty, Head, In, Switch, useConfirm } from '../ui'

export default function Cupones() {
  const st = useStore()
  const d = st.data
  const confirm = useConfirm()
  const [code, setCode] = useState('')
  const [pct, setPct] = useState('10')
  const add = async (e: FormEvent) => {
    e.preventDefault()
    const c = code.trim().toUpperCase()
    if (!c) return
    if (d.coupons.some((x) => x.code.toUpperCase() === c)) { alert('Ya existe un cupón con ese código.'); return }
    await st.insert('coupons', { code: c, pct: Math.min(100, Math.max(0, n(pct))), active: true })
    setCode('')
  }
  return (
    <>
      <Head title="Cupones" sub="Códigos de descuento que puedes aplicar al registrar una venta." />
      <form className="card row" onSubmit={add}>
        <input className="in auto grow" placeholder="Código (ej: PELUDITO15)" value={code} onChange={(e) => setCode(e.target.value)} aria-label="Código" />
        <label className="inline"><input className="in narrow" type="number" min="0" max="100" step="any" value={pct} onChange={(e) => setPct(e.target.value)} aria-label="Porcentaje" /> %</label>
        <button className="btn accent" type="submit">+ Crear cupón</button>
      </form>
      {d.coupons.length === 0 ? <Empty title="No tienes cupones" text="Crea uno arriba para ofrecer descuentos." /> : (
        <div className="tbl">
          <table>
            <thead><tr><th>Código</th><th className="r">Descuento %</th><th>Activo</th><th className="r">Veces usado</th><th className="r">Ventas con cupón</th><th className="r">Descuento entregado</th><th /></tr></thead>
            <tbody>
              {d.coupons.map((c) => {
                const used = d.orders.filter((o) => (o.coupon_id === c.id || (!o.coupon_id && o.coupon_code === c.code)) && orderBreakdown(o).counts)
                return (
                  <tr key={c.id}>
                    <td><In className="strong" value={c.code} label="Código" onCommit={(v) => v.trim() && void st.update('coupons', c.id, { code: v.trim().toUpperCase() })} /></td>
                    <td className="r"><In className="narrow" type="number" value={c.pct} label="Porcentaje" onCommit={(v) => void st.update('coupons', c.id, { pct: Math.min(100, Math.max(0, n(v))) })} /></td>
                    <td><Switch on={c.active} label={`Cupón ${c.code} activo`} onChange={(active) => void st.update('coupons', c.id, { active })} /></td>
                    <td className="r">{used.length}</td>
                    <td className="r">{clp(used.reduce((a, o) => a + o.total, 0))}</td>
                    <td className="r">{clp(used.reduce((a, o) => a + Math.max(0, orderBreakdown(o).discount), 0))}</td>
                    <td className="r"><button className="btn ghost xs del" onClick={async () => {
                      if (await confirm({ title: `¿Eliminar el cupón ${c.code}?`, text: 'Los pedidos que lo usaron conservan su descuento.' })) void st.remove('coupons', c.id)
                    }}>Eliminar</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
