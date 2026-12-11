import { useMemo, useState, type FormEvent } from 'react'
import { commissionTotal, suggestedTotal, unitCost } from '../lib/calc'
import { clp, pct, today } from '../lib/format'
import { createSale } from '../lib/orders'
import { useStore } from '../lib/store'
import { Field, Modal } from '../ui'

export default function NuevaVenta({ onClose }: { onClose: () => void }) {
  const st = useStore()
  const d = st.data
  const products = useMemo(() => d.products.filter((p) => !p.archived && d.variants.some((v) => v.product_id === p.id)).sort((a, b) => a.sort - b.sort), [d.products, d.variants])
  const methods = d.commissions.filter((c) => c.kind === 'gateway' && c.active).sort((a, b) => a.sort - b.sort)
  const coupons = d.coupons.filter((c) => c.active)

  const [date, setDate] = useState(today())
  const [productId, setProductId] = useState(products[0]?.id ?? '')
  const variants = d.variants.filter((v) => v.product_id === productId).sort((a, b) => a.sort - b.sort)
  const [variantId, setVariantId] = useState(variants[0]?.id ?? '')
  const [qty, setQty] = useState('1')
  const [couponId, setCouponId] = useState('')
  const [methodId, setMethodId] = useState(d.settings.ref_method && methods.some((m) => m.id === d.settings.ref_method) ? d.settings.ref_method : methods[0]?.id ?? '')
  const [manual, setManual] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [marketing, setMarketing] = useState(false)
  const [region, setRegion] = useState('')
  const [channel, setChannel] = useState(d.settings.channels[0] ?? '')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const variant = variants.find((v) => v.id === variantId) ?? variants[0]
  const coupon = coupons.find((c) => c.id === couponId)
  const q = Math.max(1, parseInt(qty) || 1)
  const suggested = variant ? suggestedTotal(variant.price, q, coupon?.pct ?? 0) : 0
  const total = manual != null ? Math.round(parseFloat(manual) || 0) : suggested
  const com = commissionTotal(total, d.commissions, methodId || null)
  const cost = unitCost(variant) * q
  const profit = total - cost - com

  const pickCustomer = (v: string) => {
    setName(v)
    const c = d.customers.find((x) => x.name.toLowerCase() === v.trim().toLowerCase())
    if (c) { setEmail(c.email); setPhone(c.phone); setMarketing(c.marketing); if (c.region) setRegion(c.region) }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!variant || busy) return
    setBusy(true)
    const o = await createSale(st, {
      date, productId, variantId: variant.id, qty: q, couponId: couponId || null, methodId: methodId || null, total,
      customer: { name, email, phone, marketing }, region, channel, note,
    })
    setBusy(false)
    if (o) onClose()
  }

  if (!products.length) {
    return <Modal title="Nueva venta" onClose={onClose}><p className="muted">Primero crea un producto con al menos una variante en el módulo Productos.</p></Modal>
  }
  return (
    <Modal title="Nueva venta" onClose={onClose}>
      <form onSubmit={submit} className="stack" data-testid="form-venta">
        <div className="fields">
          <Field label="Producto">
            <select className="in" value={productId} onChange={(e) => { setProductId(e.target.value); setVariantId(d.variants.filter((v) => v.product_id === e.target.value).sort((a, b) => a.sort - b.sort)[0]?.id ?? ''); setManual(null) }}>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Variante">
            <select className="in" value={variant?.id ?? ''} onChange={(e) => { setVariantId(e.target.value); setManual(null) }}>
              {variants.map((v) => <option key={v.id} value={v.id}>{v.name} · {clp(v.price)}</option>)}
            </select>
          </Field>
          <Field label="Cantidad"><input className="in" type="number" min="1" step="1" inputMode="numeric" value={qty} onChange={(e) => { setQty(e.target.value); setManual(null) }} /></Field>
          <Field label="Cupón">
            <select className="in" value={couponId} onChange={(e) => { setCouponId(e.target.value); setManual(null) }}>
              <option value="">Sin cupón</option>
              {coupons.map((c) => <option key={c.id} value={c.id}>{c.code} (−{c.pct}%)</option>)}
            </select>
          </Field>
          <Field label="Medio de pago">
            <select className="in" value={methodId} onChange={(e) => setMethodId(e.target.value)}>
              {methods.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              <option value="">Otro / sin comisión de pago</option>
            </select>
          </Field>
          <Field label="Total cobrado" hint={manual != null && total !== suggested ? `Sugerido: ${clp(suggested)}` : 'Se calcula solo; puedes cambiarlo.'}>
            <input className="in" type="number" min="0" step="1" inputMode="numeric" name="total" value={manual ?? String(suggested)} onChange={(e) => setManual(e.target.value)} />
          </Field>
          <Field label="Fecha"><input className="in" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></Field>
          <Field label="Canal">
            <select className="in" value={channel} onChange={(e) => setChannel(e.target.value)}>
              <option value="">Sin canal</option>
              {d.settings.channels.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Cliente" hint="Si ya existe, se actualiza solo.">
            <input className="in" name="cliente" list="clientes-dl" value={name} onChange={(e) => pickCustomer(e.target.value)} placeholder="Nombre y apellido" />
            <datalist id="clientes-dl">{d.customers.map((c) => <option key={c.id} value={c.name} />)}</datalist>
          </Field>
          <Field label="Región">
            <select className="in" value={region} onChange={(e) => setRegion(e.target.value)}>
              <option value="">Sin región</option>
              {d.settings.regions.map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
          <Field label="Correo"><input className="in" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="Teléfono"><input className="in" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <label className="check full"><input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} /> Acepta recibir promociones</label>
          <Field label="Nota" full><input className="in" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
        <div className="mini">
          <div><span>Costo AliExpress</span><b>{clp(cost)}</b></div>
          <div><span>Comisiones</span><b>{clp(com)}</b></div>
          <div><span>Ganancia</span><b className={profit < 0 ? 'neg' : 'pos'}>{clp(profit)}</b></div>
          <div><span>Margen</span><b>{total ? pct(profit / total) : '—'}</b></div>
        </div>
        <div className="row end">
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn accent" type="submit" disabled={busy || !st.online} data-testid="registrar-venta">{busy ? 'Registrando…' : 'Registrar venta'}</button>
        </div>
      </form>
    </Modal>
  )
}
