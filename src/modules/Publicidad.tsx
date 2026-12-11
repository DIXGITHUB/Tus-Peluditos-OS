import { useMemo, useState, type FormEvent } from 'react'
import { n } from '../lib/calc'
import { clp, dec, fdate, monthName, monthRange, today } from '../lib/format'
import { summaryFor } from '../lib/period'
import { useStore } from '../lib/store'
import { Empty, Head, In, Kpi, useConfirm } from '../ui'

const PLATFORMS = ['Meta Ads', 'TikTok Ads', 'Google Ads', 'Influencer', 'Otro']

export default function Publicidad() {
  const st = useStore()
  const d = st.data
  const confirm = useConfirm()
  const t = today()
  const months = useMemo(() => [...new Set([t.slice(0, 7), ...d.ad_spend.map((a) => a.date.slice(0, 7))])].sort().reverse(), [d.ad_spend, t])
  const [ym, setYm] = useState(t.slice(0, 7))
  const [date, setDate] = useState(t)
  const [platform, setPlatform] = useState(PLATFORMS[0])
  const [campaign, setCampaign] = useState('')
  const [amount, setAmount] = useState('')
  const [from, to] = monthRange(ym)
  const sum = summaryFor(d, from, to)
  const list = d.ad_spend.filter((a) => a.date >= from && a.date <= to).sort((a, b) => (a.date < b.date ? 1 : -1))
  const low = sum.ads > 0 && Number.isFinite(sum.roasBreakEven) && sum.roas < sum.roasBreakEven
  const groups = useMemo(() => {
    const m = new Map<string, number>()
    for (const a of list) { const k = `${a.platform || 'Sin plataforma'} · ${a.campaign || 'Sin campaña'}`; m.set(k, (m.get(k) || 0) + n(a.amount)) }
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [list])

  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!n(amount)) return
    await st.insert('ad_spend', { date, platform, campaign: campaign.trim(), amount: Math.round(n(amount)), note: '' })
    setAmount('')
  }
  return (
    <>
      <Head title="Publicidad" sub="Anota lo que gastas por día, plataforma y campaña para saber si te conviene.">
        <select className="in auto" value={ym} onChange={(e) => setYm(e.target.value)} aria-label="Mes">
          {months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
        </select>
      </Head>
      {low && <div className="banner bad">Tu ROAS ({dec(sum.roas)}) está bajo el de equilibrio ({dec(sum.roasBreakEven)}): la publicidad te está costando más de lo que deja.</div>}
      <div className="grid">
        <Kpi label="Gasto del mes" value={clp(sum.ads)} />
        <Kpi label="ROAS" value={sum.ads ? dec(sum.roas) : '—'} tone={low ? 'neg' : sum.ads ? 'pos' : ''} sub="Ventas ÷ gasto en publicidad" />
        <Kpi label="ROAS de equilibrio" value={dec(sum.roasBreakEven)} sub="Bajo esto, pierdes plata" />
        <Kpi label="Costo por venta" value={sum.cpa ? clp(sum.cpa) : '—'} sub={`${sum.orders} pedido(s) en el mes`} />
      </div>
      <form className="card row" onSubmit={add}>
        <input className="in auto" type="date" value={date} onChange={(e) => setDate(e.target.value)} required aria-label="Fecha" />
        <select className="in auto" value={platform} onChange={(e) => setPlatform(e.target.value)} aria-label="Plataforma">{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select>
        <input className="in auto grow" placeholder="Campaña" value={campaign} onChange={(e) => setCampaign(e.target.value)} aria-label="Campaña" />
        <input className="in auto" type="number" min="0" step="1" inputMode="numeric" placeholder="Gasto $" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Gasto" />
        <button className="btn accent" type="submit">+ Agregar gasto</button>
      </form>
      {list.length === 0 ? <Empty title="Sin gastos de publicidad este mes" text="Cuando empieces a hacer anuncios, anótalos arriba." /> : (
        <>
          <div className="card"><h3>Por plataforma y campaña</h3>
            <table className="dt"><tbody>{groups.map(([k, v]) => <tr key={k}><td>{k}</td><td className="r">{clp(v)}</td></tr>)}</tbody></table></div>
          <div className="tbl">
            <table>
              <thead><tr><th>Fecha</th><th>Plataforma</th><th>Campaña</th><th className="r">Gasto</th><th /></tr></thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.id}>
                    <td>{fdate(a.date)}</td>
                    <td><In value={a.platform} label="Plataforma" onCommit={(v) => void st.update('ad_spend', a.id, { platform: v })} /></td>
                    <td><In value={a.campaign} label="Campaña" onCommit={(v) => void st.update('ad_spend', a.id, { campaign: v })} /></td>
                    <td className="r"><In className="narrow" type="number" value={a.amount} label="Gasto" onCommit={(v) => void st.update('ad_spend', a.id, { amount: Math.round(n(v)) })} /></td>
                    <td className="r"><button className="btn ghost xs del" onClick={async () => {
                      if (await confirm({ title: '¿Eliminar este gasto?', text: `${fdate(a.date)} · ${a.platform} · ${clp(a.amount)}` })) void st.remove('ad_spend', a.id)
                    }}>Eliminar</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}
