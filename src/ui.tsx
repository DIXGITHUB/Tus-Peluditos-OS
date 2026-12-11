import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { clp } from './lib/format'

export const Icon = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-h">
          <h2>{title}</h2>
          <button className="btn ghost sm" onClick={onClose} aria-label="Cerrar">Cerrar</button>
        </div>
        {children}
      </div>
    </div>
  )
}

interface ConfirmOpts { title: string; text?: string; ok?: string; danger?: boolean; typeWord?: string }
const ConfirmCtx = createContext<(o: ConfirmOpts) => Promise<boolean>>(() => Promise.resolve(false))
export const useConfirm = () => useContext(ConfirmCtx)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOpts | null>(null)
  const [word, setWord] = useState('')
  const resolver = useRef<(v: boolean) => void>(() => {})
  const confirm = useCallback((o: ConfirmOpts) => {
    setWord('')
    setOpts(o)
    return new Promise<boolean>((res) => { resolver.current = res })
  }, [])
  const close = (v: boolean) => { setOpts(null); resolver.current(v) }
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      {opts && (
        <div className="modal-bg top" onMouseDown={(e) => { if (e.target === e.currentTarget) close(false) }}>
          <div className="modal small" role="alertdialog" aria-modal="true" aria-label={opts.title}>
            <h2>{opts.title}</h2>
            {opts.text && <p className="muted">{opts.text}</p>}
            {opts.typeWord && (
              <label className="field">
                <span>Escribe <b>{opts.typeWord}</b> para confirmar</span>
                <input className="in" autoFocus value={word} onChange={(e) => setWord(e.target.value)} />
              </label>
            )}
            <div className="row end">
              <button className="btn ghost" onClick={() => close(false)}>Cancelar</button>
              <button className={'btn' + (opts.danger === false ? '' : ' danger')} data-testid="confirm-ok"
                disabled={!!opts.typeWord && word.trim().toUpperCase() !== opts.typeWord}
                onClick={() => close(true)}>{opts.ok || 'Eliminar'}</button>
            </div>
          </div>
        </div>
      )}
    </ConfirmCtx.Provider>
  )
}

type InProps = { value: string | number | null | undefined; onCommit: (v: string) => void; type?: string
  placeholder?: string; className?: string; label?: string; min?: number; step?: string; list?: string; id?: string }

/** Campo con guardado automático: guarda al salir del campo o con Enter. */
export function In({ value, onCommit, type = 'text', className, label, ...rest }: InProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft ?? (value == null ? '' : String(value))
  const commit = () => {
    if (draft != null && draft !== (value == null ? '' : String(value))) onCommit(draft)
    setDraft(null)
  }
  return (
    <input className={'in ' + (className || '')} type={type} value={shown} aria-label={label}
      inputMode={type === 'number' ? 'decimal' : undefined}
      onChange={(e) => setDraft(e.target.value)} onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} {...rest} />
  )
}
export function Area({ value, onCommit, placeholder, rows = 3 }: { value: string; onCommit: (v: string) => void; placeholder?: string; rows?: number }) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <textarea className="in" rows={rows} placeholder={placeholder} value={draft ?? value}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => { if (draft != null && draft !== value) onCommit(draft); setDraft(null) }} />
  )
}

export const Field = ({ label, hint, children, full }: { label: string; hint?: string; children: ReactNode; full?: boolean }) => (
  <label className={'field' + (full ? ' full' : '')}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
)

export const Kpi = ({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) => (
  <div className="card kpi"><span>{label}</span><b className={tone || ''}>{value}</b>{sub && <em>{sub}</em>}</div>
)

export const Empty = ({ title, text, children }: { title: string; text?: string; children?: ReactNode }) => (
  <div className="empty"><div className="empty-paw" aria-hidden="true">🐾</div><b>{title}</b>{text && <p>{text}</p>}{children}</div>
)

export const Pill = ({ tone, children }: { tone?: string; children: ReactNode }) => <span className={'pill ' + (tone || '')}>{children}</span>

export const Head = ({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) => (
  <div className="sec-h"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{children && <div className="row">{children}</div>}</div>
)

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={'switch' + (on ? ' on' : '')}
      onClick={() => onChange(!on)}><i /></button>
  )
}

/** Gráfico de barras simple (una o dos series), sin librerías. */
export function Bars({ data, height = 160, second }: { data: { label: string; a: number; b?: number; title?: string }[]; height?: number; second?: boolean }) {
  if (!data.length) return <div className="muted small">Sin datos en este período.</div>
  const max = Math.max(1, ...data.map((d) => Math.max(d.a, d.b ?? 0)))
  const min = Math.min(0, ...data.map((d) => Math.min(d.a, d.b ?? 0)))
  const W = 600, pad = 18, H = height
  const span = max - min || 1
  const y = (v: number) => pad + ((max - v) / span) * (H - pad * 2)
  const bw = (W - 8) / data.length
  const every = Math.ceil(data.length / 12)
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H + 16}`} role="img" aria-label="Gráfico de barras">
      <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="var(--line)" />
      <text x="0" y="10">{clp(max)}</text>
      {data.map((d, i) => {
        const x = 4 + i * bw
        const w = second ? Math.max(2, bw / 2 - 2) : Math.max(2, bw - 4)
        const bar = (v: number, dx: number, cls: string) => (
          <rect x={x + dx} y={Math.min(y(v), y(0))} width={w} height={Math.max(v ? 1.5 : 0, Math.abs(y(v) - y(0)))} rx="2" className={cls} />
        )
        return (
          <g key={i}>
            <title>{d.title || `${d.label}: ${clp(d.a)}`}</title>
            {bar(d.a, 1, 'bar-a')}
            {second && bar(d.b ?? 0, 1 + w + 1, (d.b ?? 0) < 0 ? 'bar-neg' : 'bar-b')}
            {i % every === 0 && <text x={x + bw / 2} y={H + 12} textAnchor="middle">{d.label}</text>}
          </g>
        )
      })}
    </svg>
  )
}

/** Lista reordenable: con flechas y también arrastrando. */
export function Reorder<T extends { id: string; on: boolean }>({ items, label, onChange }: { items: T[]; label: (id: string) => string; onChange: (items: T[]) => void }) {
  const drag = useRef<number | null>(null)
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return
    const next = items.slice()
    const [x] = next.splice(from, 1)
    next.splice(to, 0, x)
    onChange(next)
  }
  return (
    <ul className="reorder">
      {items.map((it, i) => (
        <li key={it.id} draggable data-testid={`reorder-${it.id}`}
          onDragStart={() => { drag.current = i }} onDragOver={(e) => e.preventDefault()}
          onDrop={() => { if (drag.current != null) move(drag.current, i); drag.current = null }}>
          <span className="grip" aria-hidden="true">⋮⋮</span>
          <span className="grow">{label(it.id)}</span>
          <button className="btn ghost xs" aria-label={`Subir ${label(it.id)}`} disabled={i === 0} onClick={() => move(i, i - 1)}>↑</button>
          <button className="btn ghost xs" aria-label={`Bajar ${label(it.id)}`} disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>↓</button>
          <Switch on={it.on} label={`Mostrar ${label(it.id)}`} onChange={(on) => onChange(items.map((x) => (x.id === it.id ? { ...x, on } : x)))} />
        </li>
      ))}
    </ul>
  )
}
