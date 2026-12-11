import { n } from '../lib/calc'
import { clp } from '../lib/format'
import { useStore } from '../lib/store'
import { In, Pill, Switch, useConfirm } from '../ui'

/** Comisiones y medios de pago: "Siempre" se cobra en cada venta (Shopify); los medios de pago, según el que se use. */
export function ComisionesEditor() {
  const st = useStore()
  const d = st.data
  const confirm = useConfirm()
  const list = d.commissions.slice().sort((a, b) => a.sort - b.sort)
  const add = (kind: 'always' | 'gateway') => void st.insert('commissions', {
    name: kind === 'always' ? 'Nueva comisión' : 'Nuevo medio de pago', pct: 0, fixed: 0, kind, active: true,
    sort: list.reduce((a, c) => Math.max(a, c.sort), -1) + 1,
  })
  return (
    <div className="stack sm">
      <div className="tbl flat">
        <table>
          <thead><tr><th>Nombre</th><th>Tipo</th><th className="r">%</th><th className="r">Fijo por venta</th><th>Activo</th><th /></tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id}>
                <td><In value={c.name} label="Nombre" onCommit={(v) => v.trim() && void st.update('commissions', c.id, { name: v.trim() })} /></td>
                <td>
                  <select className="in auto" value={c.kind} aria-label="Tipo" onChange={(e) => void st.update('commissions', c.id, { kind: e.target.value as 'always' | 'gateway' })}>
                    <option value="always">Siempre</option><option value="gateway">Medio de pago</option>
                  </select>
                </td>
                <td className="r">
                  <In className="narrow" type="number" step="any" value={c.pct} label={`Porcentaje ${c.name}`} onCommit={(v) => void st.update('commissions', c.id, { pct: Math.max(0, n(v)) })} />
                  {c.kind === 'gateway' && c.active && !c.pct && !c.fixed && <div><Pill tone="warn">Porcentaje por completar</Pill></div>}
                </td>
                <td className="r"><In className="narrow" type="number" value={c.fixed} label={`Fijo ${c.name}`} onCommit={(v) => void st.update('commissions', c.id, { fixed: Math.max(0, n(v)) })} /></td>
                <td><Switch on={c.active} label={`${c.name} activo`} onChange={(active) => void st.update('commissions', c.id, { active })} /></td>
                <td className="r"><button className="btn ghost xs del" onClick={async () => {
                  if (await confirm({ title: `¿Eliminar ${c.name}?`, text: 'Los pedidos ya registrados conservan la comisión que se les calculó.' })) void st.remove('commissions', c.id)
                }}>Eliminar</button></td>
              </tr>
            ))}
            {list.length === 0 && <tr><td colSpan={6} className="muted">Sin comisiones.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="row">
        <button className="btn ghost sm" onClick={() => add('gateway')}>+ Medio de pago</button>
        <button className="btn ghost sm" onClick={() => add('always')}>+ Comisión que se cobra siempre</button>
      </div>
    </div>
  )
}

export function CostosFijosEditor() {
  const st = useStore()
  const confirm = useConfirm()
  const list = st.data.fixed_costs
  return (
    <div className="stack sm">
      <div className="tbl flat">
        <table>
          <thead><tr><th>Nombre</th><th className="r">Monto</th><th>Frecuencia</th><th className="r">Al mes</th><th>Activo</th><th /></tr></thead>
          <tbody>
            {list.map((f) => (
              <tr key={f.id}>
                <td><In value={f.name} label="Nombre" onCommit={(v) => v.trim() && void st.update('fixed_costs', f.id, { name: v.trim() })} /></td>
                <td className="r"><In className="narrow" type="number" value={f.amount} label={`Monto ${f.name}`} onCommit={(v) => void st.update('fixed_costs', f.id, { amount: Math.max(0, n(v)) })} /></td>
                <td>
                  <select className="in auto" value={f.frequency} aria-label="Frecuencia" onChange={(e) => void st.update('fixed_costs', f.id, { frequency: e.target.value as 'monthly' | 'yearly' })}>
                    <option value="monthly">Mensual</option><option value="yearly">Anual</option>
                  </select>
                </td>
                <td className="r">{f.active ? clp(f.frequency === 'yearly' ? f.amount / 12 : f.amount) : '—'}</td>
                <td><Switch on={f.active} label={`${f.name} activo`} onChange={(active) => void st.update('fixed_costs', f.id, { active })} /></td>
                <td className="r"><button className="btn ghost xs del" onClick={async () => {
                  if (await confirm({ title: `¿Eliminar ${f.name}?` })) void st.remove('fixed_costs', f.id)
                }}>Eliminar</button></td>
              </tr>
            ))}
            {list.length === 0 && <tr><td colSpan={6} className="muted">Sin costos fijos.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="row"><button className="btn ghost sm" onClick={() => void st.insert('fixed_costs', { name: 'Nuevo costo', amount: 0, frequency: 'monthly', active: true })}>+ Costo fijo</button></div>
    </div>
  )
}

export function GarantiasEditor() {
  const st = useStore()
  const confirm = useConfirm()
  const list = st.data.warranties.slice().sort((a, b) => a.sort - b.sort)
  return (
    <div className="stack sm">
      {list.map((w) => (
        <div className="row" key={w.id}>
          <In className="grow" value={w.name} label="Nombre de la garantía" onCommit={(v) => v.trim() && void st.update('warranties', w.id, { name: v.trim() })} />
          <label className="inline"><In className="narrow" type="number" value={w.days} label={`Días ${w.name}`} onCommit={(v) => void st.update('warranties', w.id, { days: Math.max(0, Math.round(n(v))) })} /> días</label>
          <button className="btn ghost xs del" onClick={async () => { if (await confirm({ title: `¿Eliminar ${w.name}?` })) void st.remove('warranties', w.id) }}>Eliminar</button>
        </div>
      ))}
      {list.length === 0 && <p className="muted small">Sin garantías.</p>}
      <div className="row"><button className="btn ghost sm" onClick={() => void st.insert('warranties', { name: 'Nueva garantía', days: 30, sort: list.reduce((a, w) => Math.max(a, w.sort), -1) + 1 })}>+ Garantía</button></div>
    </div>
  )
}
