import { useState } from 'react'
import { n, unitCost, variantMetrics } from '../lib/calc'
import { clp, dec, pct } from '../lib/format'
import { useStore } from '../lib/store'
import type { Product, Variant } from '../lib/types'
import { Area, Empty, Field, Head, In, Modal, Pill, useConfirm } from '../ui'

const NUMS: [keyof Variant, string][] = [['price', 'Precio de venta'], ['cost', 'Costo producto'], ['tax', 'Impuesto'], ['ali_shipping', 'Envío AliExpress'], ['packaging', 'Empaque (opcional)']]

export default function Productos() {
  const st = useStore()
  const d = st.data
  const confirm = useConfirm()
  const [openId, setOpenId] = useState<string | null>(null)
  const [archived, setArchived] = useState(false)
  const all = d.products.slice().sort((a, b) => a.sort - b.sort)
  const list = all.filter((p) => p.archived === archived)
  const open = d.products.find((p) => p.id === openId) || null
  const variantsOf = (id: string) => d.variants.filter((v) => v.product_id === id).sort((a, b) => a.sort - b.sort)
  const method = d.commissions.find((c) => c.id === d.settings.ref_method)

  const create = async () => {
    const p = await st.insert('products', { name: 'Nuevo producto', note: '', archived: false, sort: all.reduce((a, x) => Math.max(a, x.sort), -1) + 1 })
    if (!p) return
    await st.insert('variants', { product_id: p.id, name: 'Única', price: 0, cost: 0, tax: 0, ali_shipping: 0, packaging: 0, ali_link: '', photo_url: '', sort: 0 })
    setOpenId(p.id)
  }
  const duplicate = async (p: Product) => {
    const c = await st.insert('products', { name: p.name + ' (copia)', note: p.note, archived: false, sort: all.reduce((a, x) => Math.max(a, x.sort), -1) + 1 })
    if (!c) return
    await st.insertMany('variants', variantsOf(p.id).map((v) => ({
      product_id: c.id, name: v.name, price: v.price, cost: v.cost, tax: v.tax, ali_shipping: v.ali_shipping,
      packaging: v.packaging, ali_link: v.ali_link, photo_url: v.photo_url, sort: v.sort,
    })))
  }
  const del = async (p: Product) => {
    if (await confirm({ title: `¿Eliminar ${p.name}?`, text: 'Se borra el producto con todas sus variantes. Los pedidos ya registrados se conservan. Si solo quieres dejar de venderlo, mejor archívalo.' })) {
      if (openId === p.id) setOpenId(null)
      void st.remove('products', p.id)
    }
  }

  return (
    <>
      <Head title="Productos" sub={`Costos y márgenes por variante, calculados con Shopify${method ? ' + ' + method.name : ''}. El envío al cliente es gratis: ya va dentro del costo.`}>
        <div className="seg">
          <button className={!archived ? 'on' : ''} onClick={() => setArchived(false)}>Activos</button>
          <button className={archived ? 'on' : ''} onClick={() => setArchived(true)}>Archivados ({all.filter((p) => p.archived).length})</button>
        </div>
        <button className="btn accent" onClick={() => void create()} data-testid="nuevo-producto">+ Nuevo producto</button>
      </Head>
      {list.length === 0 ? (
        <Empty title={archived ? 'No hay productos archivados' : 'Aún no tienes productos'} text={archived ? 'Los productos que archives aparecerán aquí.' : 'Crea el primero para calcular sus márgenes.'} />
      ) : list.map((p) => {
        const vs = variantsOf(p.id)
        return (
          <section className="card pcard" key={p.id} data-testid={`producto-${p.name}`}>
            <div className="row between">
              <div className="row">
                {vs.find((v) => v.photo_url) && <img className="thumb" src={vs.find((v) => v.photo_url)!.photo_url} alt="" />}
                <div><h2>{p.name}</h2>{p.note && <small className="muted">{p.note}</small>}</div>
                {p.archived && <Pill tone="mute">Archivado</Pill>}
              </div>
              <div className="row">
                <button className="btn sm" onClick={() => setOpenId(p.id)}>Editar</button>
                <button className="btn ghost sm" onClick={() => void duplicate(p)}>Duplicar</button>
                <button className="btn ghost sm" onClick={() => void st.update('products', p.id, { archived: !p.archived })}>{p.archived ? 'Desarchivar' : 'Archivar'}</button>
                <button className="btn ghost sm del" onClick={() => void del(p)}>Eliminar</button>
              </div>
            </div>
            <div className="tbl flat">
              <table>
                <thead><tr><th>Variante</th><th className="r">Precio</th><th className="r">Costo total</th><th className="r">Comisiones</th><th className="r">Ganancia</th><th className="r">Margen</th><th className="r">ROAS equilibrio</th><th className="r">CPA máximo</th><th>AliExpress</th></tr></thead>
                <tbody>
                  {vs.map((v) => {
                    const m = variantMetrics(v, d.commissions, d.settings.ref_method)
                    const low = m.marginPct * 100 < d.settings.min_margin
                    return (
                      <tr key={v.id}>
                        <td>{v.name}</td><td className="r">{clp(m.price)}</td><td className="r">{clp(m.unitCost)}</td><td className="r">{clp(m.commission)}</td>
                        <td className={'r ' + (m.profit < 0 ? 'neg' : 'pos')}>{clp(m.profit)}</td>
                        <td className="r"><Pill tone={m.profit <= 0 ? 'bad' : low ? 'warn' : 'good'}>{pct(m.marginPct)}</Pill></td>
                        <td className="r">{dec(m.roasBreakEven)}</td><td className="r">{clp(m.cpaMax)}</td>
                        <td>{v.ali_link ? <a href={v.ali_link} target="_blank" rel="noreferrer">Abrir ↗</a> : <span className="muted">Sin link</span>}</td>
                      </tr>
                    )
                  })}
                  {vs.length === 0 && <tr><td colSpan={9} className="muted">Sin variantes. Edita el producto para agregar una.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        )
      })}
      {open && <Editor p={open} variants={variantsOf(open.id)} onClose={() => setOpenId(null)} />}
    </>
  )
}

function Editor({ p, variants, onClose }: { p: Product; variants: Variant[]; onClose: () => void }) {
  const st = useStore()
  const confirm = useConfirm()
  const d = st.data
  const add = () => {
    const last = variants[variants.length - 1]
    void st.insert('variants', {
      product_id: p.id, name: 'Nueva variante', price: last?.price ?? 0, cost: last?.cost ?? 0, tax: last?.tax ?? 0,
      ali_shipping: last?.ali_shipping ?? 0, packaging: last?.packaging ?? 0, ali_link: last?.ali_link ?? '', photo_url: '',
      sort: variants.reduce((a, v) => Math.max(a, v.sort), -1) + 1,
    })
  }
  const delV = async (v: Variant) => {
    if (await confirm({ title: `¿Eliminar la variante ${v.name}?`, text: 'Los pedidos ya registrados se conservan.' })) void st.remove('variants', v.id)
  }
  return (
    <Modal title={`Editar ${p.name}`} onClose={onClose} wide>
      <div className="stack">
        <p className="muted small">Los cambios se guardan solos al salir de cada campo.</p>
        <div className="fields">
          <Field label="Nombre del producto"><In value={p.name} label="Nombre del producto" onCommit={(v) => v.trim() && void st.update('products', p.id, { name: v.trim() })} /></Field>
          <Field label="Nota"><Area rows={1} value={p.note} onCommit={(v) => void st.update('products', p.id, { note: v })} /></Field>
        </div>
        <div className="row between"><h3>Variantes</h3><button className="btn ghost sm" onClick={add}>+ Agregar variante</button></div>
        {variants.map((v) => {
          const m = variantMetrics(v, d.commissions, d.settings.ref_method)
          return (
            <div className="vrow" key={v.id} data-testid={`variante-${v.name}`}>
              <div className="row between">
                <In className="strong" value={v.name} label="Nombre de la variante" onCommit={(x) => x.trim() && void st.update('variants', v.id, { name: x.trim() })} />
                <button className="btn ghost xs del" onClick={() => void delV(v)}>Eliminar</button>
              </div>
              <div className="vgrid">
                {NUMS.map(([k, label]) => (
                  <Field key={k} label={label}><In type="number" min={0} value={v[k] as number} label={`${label} ${v.name}`} onCommit={(x) => void st.update('variants', v.id, { [k]: Math.max(0, n(x)) })} /></Field>
                ))}
              </div>
              <div className="fields">
                <Field label="Link de AliExpress"><In value={v.ali_link} placeholder="https://" onCommit={(x) => void st.update('variants', v.id, { ali_link: x.trim() })} /></Field>
                <Field label="Foto (URL, opcional)"><In value={v.photo_url} placeholder="https://" onCommit={(x) => void st.update('variants', v.id, { photo_url: x.trim() })} /></Field>
              </div>
              <div className="mini">
                <div><span>Costo total</span><b>{clp(unitCost(v))}</b></div>
                <div><span>Comisiones</span><b>{clp(m.commission)}</b></div>
                <div><span>Ganancia</span><b className={m.profit < 0 ? 'neg' : 'pos'}>{clp(m.profit)}</b></div>
                <div><span>Margen</span><b>{pct(m.marginPct)}</b></div>
                <div><span>ROAS equilibrio</span><b>{dec(m.roasBreakEven)}</b></div>
                <div><span>CPA máximo</span><b>{clp(m.cpaMax)}</b></div>
              </div>
            </div>
          )
        })}
      </div>
    </Modal>
  )
}
