import type { Colors, Settings, Toggle } from './types'

export const MODULES: { id: string; label: string; icon: string }[] = [
  { id: 'inicio', label: 'Inicio', icon: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
  { id: 'pedidos', label: 'Pedidos', icon: 'M6 7h12l1 13H5zM9 7a3 3 0 0 1 6 0' },
  { id: 'productos', label: 'Productos', icon: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9' },
  { id: 'clientes', label: 'Clientes', icon: 'M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M21 20v-1.5a4 4 0 0 0-3-3.8M15.5 4.2a3.5 3.5 0 0 1 0 6.6' },
  { id: 'finanzas', label: 'Finanzas', icon: 'M4 20V10M10 20V4M16 20v-7M21 20H3' },
  { id: 'cupones', label: 'Cupones', icon: 'M3 9V6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3a3 3 0 0 0 0 6v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a3 3 0 0 0 0-6zM14 5v14' },
  { id: 'publicidad', label: 'Publicidad', icon: 'M4 10v4h3l7 5V5l-7 5zM17.5 9a4 4 0 0 1 0 6' },
  { id: 'simulador', label: 'Simulador', icon: 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM8 7h8M8 12h2M12 12h0M16 12h0M8 16h2M12 16h0M16 16h0' },
  { id: 'ajustes', label: 'Ajustes', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.9 2.9l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.8-1.2l-.1.1a2 2 0 1 1-2.9-2.9l.1-.1a1.7 1.7 0 0 0-1.2-2.8H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.8l-.1-.1a2 2 0 1 1 2.9-2.9l.1.1a1.7 1.7 0 0 0 2.8-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.8 1.2l.1-.1a2 2 0 1 1 2.9 2.9l-.1.1a1.7 1.7 0 0 0 1.2 2.8H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z' },
]
export const CARDS: { id: string; label: string }[] = [
  { id: 'kpis', label: 'Números principales' },
  { id: 'alertas', label: 'Alertas' },
  { id: 'meta', label: 'Avance de la meta' },
  { id: 'lanzamiento', label: 'Cuenta regresiva al lanzamiento' },
  { id: 'estados', label: 'Pedidos por estado' },
  { id: 'equilibrio', label: 'Punto de equilibrio' },
  { id: 'dias', label: 'Ventas por día' },
  { id: 'meses', label: 'Ventas y ganancia por mes' },
  { id: 'top', label: 'Top productos' },
]
export const DEFAULT_COLORS: Required<Colors> = { bg: '#FAF6F0', ink: '#332C26', accent: '#5F6F52', soft: '#EBE3D7' }

/** Combina lo guardado con la lista completa: respeta el orden guardado y agrega lo nuevo al final. */
export function mergeToggles(saved: Toggle[] | null | undefined, all: { id: string }[]): Toggle[] {
  const ids = new Set(all.map((a) => a.id))
  const out = (saved || []).filter((t) => ids.has(t.id)).map((t) => ({ id: t.id, on: t.on !== false }))
  for (const a of all) if (!out.some((t) => t.id === a.id)) out.push({ id: a.id, on: true })
  return out
}

export const emptySettings = (uid: string): Settings => ({
  user_id: uid, store_name: 'Tus Peluditos', logo: null, colors: {}, monthly_goal: null, min_margin: 30,
  launch_date: null, channels: [], regions: [], modules: [], cards: [], hidden_alerts: [], ref_method: null,
})

export const STATUSES: { id: import('./types').OrderStatus; label: string; tone: string }[] = [
  { id: 'pagado', label: 'Pagado', tone: 'warn' },
  { id: 'comprado', label: 'Comprado en AliExpress', tone: 'info' },
  { id: 'en_camino', label: 'En camino', tone: 'info' },
  { id: 'entregado', label: 'Entregado', tone: 'good' },
  { id: 'garantia', label: 'Garantía', tone: 'warn' },
  { id: 'reembolso', label: 'Reembolso', tone: 'bad' },
  { id: 'cancelado', label: 'Cancelado', tone: 'mute' },
]
export const statusLabel = (s: string) => STATUSES.find((x) => x.id === s)?.label ?? s
export const statusTone = (s: string) => STATUSES.find((x) => x.id === s)?.tone ?? 'mute'
