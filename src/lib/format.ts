export const clp = (v: number | null | undefined): string => {
  if (v != null && !Number.isFinite(v)) return '—'
  const x = Math.round(v || 0)
  return (x < 0 ? '-$' : '$') + Math.abs(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}
export const pct = (v: number, digits = 1): string =>
  Number.isFinite(v) ? (v * 100).toFixed(digits).replace('.', ',') + '%' : '—'
export const dec = (v: number): string => (Number.isFinite(v) ? v.toFixed(2).replace('.', ',') : '—')
/** aaaa-mm-dd → dd-mm-aaaa */
export const fdate = (d: string | null | undefined): string =>
  d ? `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}` : '—'
export const fdatetime = (iso: string): string => {
  const d = new Date(iso)
  const p = (x: number) => String(x).padStart(2, '0')
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`
}
export const today = (): string => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
export const monthName = (ym: string): string => `${MONTHS[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`
export const monthRange = (ym: string): [string, string] => {
  const [y, m] = ym.split('-').map(Number)
  return [`${ym}-01`, `${ym}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`]
}
export const shiftMonth = (ym: string, delta: number): string => {
  const d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
export function toCsv(rows: (string | number | boolean | null | undefined)[][]): string {
  const esc = (v: unknown) => {
    const s = v == null ? '' : String(v)
    return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
  }
  return '\ufeff' + rows.map((r) => r.map(esc).join(';')).join('\r\n')
}
export function download(name: string, content: string, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
