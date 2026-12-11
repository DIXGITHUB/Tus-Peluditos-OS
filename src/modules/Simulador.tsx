import { useMemo, useState } from 'react'
import { fixedMonthly, n, simulate, unitCost } from '../lib/calc'
import { clp, dec, pct } from '../lib/format'
import { useStore } from '../lib/store'
import type { SimInput } from '../lib/types'
import { Field, Head, useConfirm } from '../ui'

const FIELDS: [keyof SimInput, string, string?][] = [
  ['price', 'Precio de venta'], ['unitCost', 'Costo por unidad', 'Producto + impuesto + envío AliExpress + empaque'],
  ['couponPct', 'Cupón (%)'], ['couponShare', '% de ventas que usan el cupón'],
  ['commissionPct', 'Comisiones (%)', 'Shopify + medio de pago'], ['commissionFixed', 'Comisión fija por venta'],
  ['fixed', 'Costos fijos al mes'], ['ads', 'Gasto en publicidad'], ['units', 'Unidades vendidas'],
]

export default function Simulador() {
  const st = useStore()
  const d = st.data
  const confirm = useConfirm()
  const base = useMemo<SimInput>(() => {
    const p = d.products.filter((x) => !x.archived).sort((a, b) => a.sort - b.sort)[0]
    const vs = p ? d.variants.filter((v) => v.product_id === p.id) : []
    const avg = (f: (v: (typeof vs)[number]) => number) => (vs.length ? Math.round(vs.reduce((a, v) => a + f(v), 0) / vs.length) : 0)
    const cs = d.commissions.filter((c) => c.active && (c.kind === 'always' || c.id === d.settings.ref_method))
    return {
      price: avg((v) => v.price), unitCost: avg(unitCost), couponPct: d.coupons.find((c) => c.active)?.pct ?? 0, couponShare: 0,
      commissionPct: Math.round(cs.reduce((a, c) => a + c.pct, 0) * 100) / 100, commissionFixed: cs.reduce((a, c) => a + c.fixed, 0),
      fixed: Math.round(fixedMonthly(d.fixed_costs)), ads: 0, units: 20,
    }
  }, [d])
  const [input, setInput] = useState<SimInput | null>(null)
  const [name, setName] = useState('')
  const v = input ?? base
  const r = simulate(v)
  const save = async () => {
    const nm = name.trim() || `Escenario ${d.scenarios.length + 1}`
    await st.insert('scenarios', { name: nm, data: v })
    setName('')
  }
  return (
    <>
      <Head title="Simulador" sub="Prueba escenarios sin tocar tus datos reales. Parte con los números de tu primer producto.">
        <button className="btn ghost" onClick={() => setInput(null)}>Volver a mis números</button>
      </Head>
      <div className="sim">
        <div className="card">
          <div className="fields">
            {FIELDS.map(([k, label, hint]) => (
              <Field key={k} label={label} hint={hint}>
                <input className="in" type="number" step="any" inputMode="decimal" value={String(v[k])} aria-label={label}
                  onChange={(e) => setInput({ ...v, [k]: e.target.value === '' ? ('' as unknown as number) : n(e.target.value) })} />
              </Field>
            ))}
          </div>
        </div>
        <div className="card stack">
          <div><span className="muted small">Ganancia esperada</span><div className={'big xl ' + (r.net >= 0 ? 'pos' : 'neg')} data-testid="sim-ganancia">{clp(r.net)}</div></div>
          <div className="mini">
            <div><span>Ventas</span><b>{clp(r.revenue)}</b></div>
            <div><span>Margen neto</span><b>{r.revenue ? pct(r.marginPct) : '—'}</b></div>
            <div><span>Ganancia por unidad</span><b className={r.unitProfitFull < 0 ? 'neg' : ''}>{clp(r.unitProfitFull)}</b></div>
            <div><span>Ganancia con cupón</span><b className={r.unitProfitCoupon < 0 ? 'neg' : ''}>{clp(r.unitProfitCoupon)}</b></div>
            <div><span>Unidades para equilibrio</span><b>{Number.isFinite(r.breakEvenUnits) ? r.breakEvenUnits : '—'}</b></div>
            <div><span>ROAS de equilibrio</span><b>{dec(r.roasBreakEven)}</b></div>
            <div><span>ROAS que tendrías</span><b className={r.roas ? (r.roas >= r.roasBreakEven ? 'pos' : 'neg') : ''}>{r.roas ? dec(r.roas) : '—'}</b></div>
            <div><span>CPA máximo</span><b>{clp(r.cpaMax)}</b></div>
          </div>
          <p className="muted small">Para ganar plata, conseguir cada venta con publicidad debe costarte menos de {clp(r.cpaMax)}.</p>
          <div className="row">
            <input className="in auto grow" placeholder="Nombre del escenario" value={name} onChange={(e) => setName(e.target.value)} aria-label="Nombre del escenario" />
            <button className="btn" onClick={() => void save()}>Guardar escenario</button>
          </div>
        </div>
      </div>
      {d.scenarios.length > 0 && (
        <div className="card"><h3>Escenarios guardados</h3>
          <table className="dt"><tbody>
            {d.scenarios.map((s) => {
              const x = simulate(s.data)
              return (
                <tr key={s.id}>
                  <td><b>{s.name}</b></td><td className="muted">{s.data.units} u. a {clp(s.data.price)}</td>
                  <td className={'r ' + (x.net < 0 ? 'neg' : 'pos')}>{clp(x.net)}</td>
                  <td className="r"><span className="row end nowrap">
                    <button className="btn ghost xs" onClick={() => setInput(s.data)}>Cargar</button>
                    <button className="btn ghost xs del" onClick={async () => { if (await confirm({ title: `¿Eliminar "${s.name}"?` })) void st.remove('scenarios', s.id) }}>Eliminar</button>
                  </span></td>
                </tr>
              )
            })}
          </tbody></table>
        </div>
      )}
    </>
  )
}
