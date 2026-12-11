import { useRef, useState } from 'react'
import { buildAlerts } from '../lib/alerts'
import { n, orderBreakdown } from '../lib/calc'
import { CARDS, DEFAULT_COLORS, MODULES, mergeToggles, statusLabel } from '../lib/defaults'
import { download, fdate, toCsv, today } from '../lib/format'
import { useStore } from '../lib/store'
import { supabase } from '../lib/supabase'
import { TABLES, type Colors, type Data, type Settings, type TableName } from '../lib/types'
import { Area, Field, Head, In, Reorder, useConfirm } from '../ui'
import { ComisionesEditor, GarantiasEditor } from './Editores'

const COLOR_LABELS: [keyof Colors, string][] = [['bg', 'Fondo'], ['ink', 'Texto'], ['accent', 'Color principal'], ['soft', 'Tono suave']]
const IMPORT_ORDER: TableName[] = ['commissions', 'warranties', 'products', 'variants', 'customers', 'coupons', 'orders', 'order_events', 'fixed_costs', 'ad_spend', 'scenarios']

function resizeImage(file: File, max = 256): Promise<string> {
  return new Promise((res, rej) => {
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(img.src)
      res(c.toDataURL('image/png'))
    }
    img.onerror = () => rej(new Error('No se pudo leer la imagen'))
    img.src = URL.createObjectURL(file)
  })
}

export default function Ajustes() {
  const st = useStore()
  const d = st.data
  const s = d.settings
  const confirm = useConfirm()
  const fileRef = useRef<HTMLInputElement>(null)
  const importRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const set = (patch: Partial<Settings>) => void st.setSettings(patch)
  const colors = { ...DEFAULT_COLORS, ...s.colors }
  const methods = d.commissions.filter((c) => c.kind === 'gateway')
  const hidden = buildAlerts(d).filter((a) => s.hidden_alerts.includes(a.id))
  const lines = (v: string) => [...new Set(v.split('\n').map((x) => x.trim()).filter(Boolean))]

  const exportJson = () => {
    const out = { app: 'tus-peluditos-os', version: 1, exportedAt: new Date().toISOString(), data: d }
    download(`tus-peluditos-respaldo-${today()}.json`, JSON.stringify(out, null, 2), 'application/json')
  }
  const exportOrders = () => download(`pedidos-${today()}.csv`, toCsv([
    ['N°', 'Fecha', 'Producto', 'Variante', 'Cantidad', 'Cupón', 'Total', 'Medio de pago', 'Comisiones', 'Costo', 'Ganancia', 'Estado', 'Cliente', 'Región', 'Canal', 'Pedido AliExpress', 'Seguimiento', 'Entregado', 'Nota'],
    ...d.orders.slice().sort((a, b) => a.number - b.number).map((o) => {
      const b = orderBreakdown(o)
      return [o.number, fdate(o.date), o.product_name, o.variant_name, o.qty, o.coupon_code, o.total, o.method_name, Math.round(b.commission), Math.round(b.cogs + b.extra), Math.round(b.profit), statusLabel(o.status), o.customer_name, o.region, o.channel, o.ali_order, o.tracking, o.delivered_on ? fdate(o.delivered_on) : '', o.note]
    }),
  ]), 'text/csv;charset=utf-8')
  const exportCustomers = () => download(`clientes-${today()}.csv`, toCsv([
    ['Nombre', 'Correo', 'Teléfono', 'Región', 'Acepta marketing', 'Pedidos', 'Total gastado', 'Notas'],
    ...d.customers.map((c) => {
      const os = d.orders.filter((o) => o.customer_id === c.id && orderBreakdown(o).counts)
      return [c.name, c.email, c.phone, c.region, c.marketing ? 'Sí' : 'No', os.length, os.reduce((a, o) => a + orderBreakdown(o).revenue, 0), c.notes]
    }),
  ]), 'text/csv;charset=utf-8')

  const importJson = async (file: File) => {
    setMsg('')
    try {
      const parsed = JSON.parse(await file.text())
      const data = parsed?.data as Data | undefined
      if (parsed?.app !== 'tus-peluditos-os' || !data?.settings) throw new Error('Este archivo no es un respaldo de Tus Peluditos OS.')
      if (!(await confirm({ title: '¿Restaurar este respaldo?', text: `Se reemplazan TODOS tus datos actuales por los del respaldo del ${fdate(String(parsed.exportedAt).slice(0, 10))}.`, ok: 'Restaurar' }))) return
      if (!(await st.wipe(false))) return
      const { user_id: _u, ...settings } = data.settings
      void _u
      const r = await supabase.from('settings').update(settings).eq('user_id', st.uid)
      if (r.error) throw new Error(r.error.message)
      for (const t of IMPORT_ORDER) {
        const rows = ((data[t] || []) as unknown as Record<string, unknown>[]).map(({ user_id: _x, ...row }) => { void _x; return row })
        for (let i = 0; i < rows.length; i += 200) {
          const ins = await supabase.from(t).insert(rows.slice(i, i + 200))
          if (ins.error) throw new Error(`${t}: ${ins.error.message}`)
        }
      }
      await st.reload()
      setMsg('Respaldo restaurado.')
    } catch (e) {
      setMsg('No se pudo restaurar: ' + (e instanceof Error ? e.message : String(e)))
      await st.reload()
    }
  }

  const wipe = async (reseed: boolean) => {
    const total = TABLES.reduce((a, t) => a + d[t].length, 0)
    if (!(await confirm({ title: '¿Borrar todos los datos?', text: `Se van a borrar ${total} registros: productos, pedidos, clientes, cupones, costos y publicidad. ${reseed ? 'Después se cargan de nuevo los datos iniciales.' : 'Tus ajustes (nombre, colores, listas) se conservan.'} Exporta un respaldo antes.`, ok: 'Sí, continuar' }))) return
    if (!(await confirm({ title: 'Última confirmación', text: 'Esto no se puede deshacer.', typeWord: 'BORRAR', ok: 'Borrar todo' }))) return
    if (await st.wipe(reseed)) setMsg(reseed ? 'Listo: volviste a los datos iniciales.' : 'Listo: se borraron todos los datos.')
  }

  return (
    <>
      <Head title="Ajustes" sub="Todo se guarda solo y se sincroniza con tus otros aparatos." />
      {msg && <div className="banner good" role="status">{msg}</div>}

      <div className="card stack">
        <h3>Tienda</h3>
        <div className="fields">
          <Field label="Nombre de la tienda"><In value={s.store_name} label="Nombre de la tienda" onCommit={(v) => v.trim() && set({ store_name: v.trim() })} /></Field>
          <Field label="Logo">
            <div className="row">
              {s.logo && <img className="thumb" src={s.logo} alt="Logo actual" />}
              <button className="btn ghost sm" onClick={() => fileRef.current?.click()}>Subir imagen</button>
              {s.logo && <button className="btn ghost sm" onClick={() => set({ logo: null })}>Volver al logo original</button>}
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => {
                const f = e.target.files?.[0]; e.target.value = ''
                if (f) try { set({ logo: await resizeImage(f) }) } catch (err) { setMsg(String(err)) }
              }} />
            </div>
          </Field>
        </div>
        <h3>Colores</h3>
        <div className="row">
          {COLOR_LABELS.map(([k, label]) => (
            <label key={k} className="color">
              <input type="color" value={colors[k]} data-testid={`color-${k}`} aria-label={label}
                onChange={(e) => document.documentElement.style.setProperty('--' + k, e.target.value)}
                onBlur={(e) => { if (e.target.value.toLowerCase() !== colors[k].toLowerCase()) set({ colors: { ...s.colors, [k]: e.target.value } }) }} />
              <span>{label}</span>
              <In className="hex" value={colors[k]} label={`Código ${label}`} onCommit={(v) => { if (/^#[0-9a-fA-F]{6}$/.test(v.trim())) set({ colors: { ...s.colors, [k]: v.trim() } }) }} />
            </label>
          ))}
          <button className="btn ghost sm" onClick={() => set({ colors: {} })}>Volver a los colores originales</button>
        </div>
      </div>

      <div className="card stack">
        <h3>Metas</h3>
        <div className="fields">
          <Field label="Meta mensual de ventas (CLP)" hint={s.monthly_goal == null ? 'Por completar' : undefined}>
            <In type="number" min={0} value={s.monthly_goal} label="Meta mensual" placeholder="Ej: 500000" onCommit={(v) => set({ monthly_goal: v === '' ? null : Math.max(0, n(v)) })} /></Field>
          <Field label="Fecha de lanzamiento" hint={!s.launch_date ? 'Por completar' : undefined}>
            <In type="date" value={s.launch_date} label="Fecha de lanzamiento" onCommit={(v) => set({ launch_date: v || null })} /></Field>
          <Field label="Margen mínimo aceptable (%)"><In type="number" min={0} value={s.min_margin} label="Margen mínimo" onCommit={(v) => set({ min_margin: Math.max(0, n(v)) })} /></Field>
          <Field label="Medio de pago para estimar márgenes" hint="Se usa en Productos y en el Simulador">
            <select className="in" value={s.ref_method ?? ''} onChange={(e) => set({ ref_method: e.target.value || null })}>
              <option value="">Ninguno (solo Shopify)</option>
              {methods.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
        </div>
      </div>

      <div className="grid2">
        <div className="card stack">
          <h3>Menú</h3><p className="muted small">Arrastra o usa las flechas para ordenar los módulos; apaga los que no uses. Ajustes siempre queda visible.</p>
          <Reorder items={mergeToggles(s.modules, MODULES)} label={(id) => MODULES.find((m) => m.id === id)?.label ?? id} onChange={(modules) => set({ modules })} />
        </div>
        <div className="card stack">
          <h3>Tarjetas del Inicio</h3><p className="muted small">Elige qué ver en el Inicio y en qué orden.</p>
          <Reorder items={mergeToggles(s.cards, CARDS)} label={(id) => CARDS.find((m) => m.id === id)?.label ?? id} onChange={(cards) => set({ cards })} />
        </div>
      </div>

      <div className="card stack">
        <h3>Alertas ocultas</h3>
        {s.hidden_alerts.length === 0 ? <p className="muted small">No has ocultado ninguna alerta.</p> : (
          <>
            <div className="alerts">
              {hidden.map((a) => <div key={a.id} className={'alert ' + a.tone}><span>{a.text}</span>
                <button className="btn ghost xs" onClick={() => set({ hidden_alerts: s.hidden_alerts.filter((x) => x !== a.id) })}>Mostrar</button></div>)}
            </div>
            <div className="row"><button className="btn ghost sm" data-testid="restaurar-alertas" onClick={() => set({ hidden_alerts: [] })}>Volver a mostrar todas ({s.hidden_alerts.length})</button></div>
          </>
        )}
      </div>

      <div className="grid2">
        <div className="card stack"><h3>Canales de venta</h3><p className="muted small">Uno por línea.</p>
          <Area rows={6} value={s.channels.join('\n')} onCommit={(v) => set({ channels: lines(v) })} /></div>
        <div className="card stack"><h3>Regiones</h3><p className="muted small">Una por línea.</p>
          <Area rows={6} value={s.regions.join('\n')} onCommit={(v) => set({ regions: lines(v) })} /></div>
      </div>
      <div className="card stack"><h3>Medios de pago y comisiones</h3><ComisionesEditor /></div>
      <div className="card stack"><h3>Garantías</h3><p className="muted small">Corren desde la fecha de entrega. La primera es la que se muestra en la lista de pedidos.</p><GarantiasEditor /></div>

      <div className="card stack">
        <h3>Respaldo</h3>
        <p className="muted small">Descarga una copia de todo, o los pedidos y clientes en CSV (se abren en Excel).</p>
        <div className="row">
          <button className="btn ghost sm" onClick={exportJson}>Exportar respaldo (JSON)</button>
          <button className="btn ghost sm" onClick={() => importRef.current?.click()}>Importar respaldo (JSON)</button>
          <button className="btn ghost sm" onClick={exportOrders}>Exportar pedidos (CSV)</button>
          <button className="btn ghost sm" onClick={exportCustomers}>Exportar clientes (CSV)</button>
          <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importJson(f) }} />
        </div>
      </div>

      <div className="card stack danger-zone">
        <h3>Borrar todos los datos</h3>
        <p className="muted small">Pide dos confirmaciones. Exporta un respaldo antes.</p>
        <div className="row">
          <button className="btn danger sm" onClick={() => void wipe(false)}>Borrar todos los datos</button>
          <button className="btn ghost sm del" onClick={() => void wipe(true)}>Borrar y volver a los datos iniciales</button>
        </div>
      </div>

      <div className="card stack">
        <h3>Cuenta</h3>
        <p className="muted small">Sesión iniciada como {st.email}.</p>
        <div className="row"><button className="btn ghost sm" onClick={() => void supabase.auth.signOut()}>Cerrar sesión</button></div>
      </div>
    </>
  )
}
