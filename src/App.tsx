import { useEffect, useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { StoreProvider, useStore } from './lib/store'
import { DEFAULT_COLORS, MODULES, mergeToggles } from './lib/defaults'
import { ConfirmProvider, Icon } from './ui'
import Auth from './modules/Auth'
import Inicio from './modules/Inicio'
import Productos from './modules/Productos'
import Pedidos from './modules/Pedidos'
import Clientes from './modules/Clientes'
import Finanzas from './modules/Finanzas'
import Cupones from './modules/Cupones'
import Publicidad from './modules/Publicidad'
import Simulador from './modules/Simulador'
import Ajustes from './modules/Ajustes'
import NuevaVenta from './modules/NuevaVenta'
import defaultLogo from './assets/logo.png'

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  if (session === undefined) return <div className="splash"><img src={defaultLogo} alt="" width="72" height="72" /></div>
  if (!session) return <Auth />
  return (
    <StoreProvider key={session.user.id} uid={session.user.id} email={session.user.email || ''}>
      <ConfirmProvider><Shell /></ConfirmProvider>
    </StoreProvider>
  )
}

const VIEWS: Record<string, (p: { go: (v: string) => void; newSale: () => void }) => React.ReactNode> = {
  inicio: (p) => <Inicio {...p} />, productos: () => <Productos />, pedidos: (p) => <Pedidos {...p} />,
  clientes: () => <Clientes />, finanzas: () => <Finanzas />, cupones: () => <Cupones />,
  publicidad: () => <Publicidad />, simulador: () => <Simulador />, ajustes: () => <Ajustes />,
}
const viewFromHash = () => location.hash.replace(/^#\/?/, '').split('?')[0]

function Shell() {
  const st = useStore()
  const { settings } = st.data
  const [view, setView] = useState(viewFromHash)
  const [sale, setSale] = useState(false)
  const [more, setMore] = useState(false)

  useEffect(() => {
    const h = () => setView(viewFromHash())
    window.addEventListener('hashchange', h)
    return () => window.removeEventListener('hashchange', h)
  }, [])
  const go = (v: string) => { window.location.assign('#/' + v); setMore(false); window.scrollTo(0, 0) }

  useEffect(() => {
    const c = { ...DEFAULT_COLORS, ...settings.colors }
    const r = document.documentElement.style
    r.setProperty('--bg', c.bg); r.setProperty('--ink', c.ink); r.setProperty('--accent', c.accent); r.setProperty('--soft', c.soft)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c.bg)
    document.title = `${settings.store_name || 'Tus Peluditos'} OS`
  }, [settings.colors, settings.store_name])

  // Ajustes siempre queda visible para no perder el acceso a volver a prender módulos.
  const menu = useMemo(() => mergeToggles(settings.modules, MODULES)
    .filter((m) => m.on || m.id === 'ajustes').map((m) => MODULES.find((x) => x.id === m.id)!), [settings.modules])
  const current = VIEWS[view] && menu.some((m) => m.id === view) ? view : menu[0].id
  const logo = settings.logo || defaultLogo
  const bottom = menu.slice(0, 4)
  const rest = menu.slice(4)

  return (
    <div className="app">
      <aside className="side">
        <div className="brand"><img src={logo} alt="" /><div><b>{settings.store_name}</b><small>OS</small></div></div>
        <button className="btn accent" onClick={() => setSale(true)} data-testid="nueva-venta">+ Nueva venta</button>
        <nav aria-label="Módulos">
          {menu.map((m) => (
            <a key={m.id} href={'#/' + m.id} className={current === m.id ? 'on' : ''} data-testid={`nav-${m.id}`}>
              <Icon d={m.icon} /><span>{m.label}</span>
            </a>
          ))}
        </nav>
        <div className="side-foot">
          <Status />
          <small className="muted ellipsis" title={st.email}>{st.email}</small>
          <button className="btn ghost sm" onClick={() => void supabase.auth.signOut()}>Cerrar sesión</button>
        </div>
      </aside>

      <header className="mtop">
        <div className="brand"><img src={logo} alt="" /><b>{settings.store_name}</b></div>
        <Status />
      </header>

      <main>
        {!st.online && <div className="banner">Sin conexión. Estás viendo los últimos datos guardados; los cambios se podrán hacer cuando vuelva el internet.</div>}
        {st.error && <div className="banner bad" role="alert">{st.error} <button className="btn ghost xs" onClick={st.clearError}>Cerrar</button></div>}
        {st.loading && st.data.products.length === 0 && st.data.orders.length === 0
          ? <div className="empty"><b>Cargando tus datos…</b></div>
          : VIEWS[current]({ go, newSale: () => setSale(true) })}
      </main>

      <button className="fab" onClick={() => setSale(true)} aria-label="Nueva venta">+ Nueva venta</button>
      <nav className="bottom" aria-label="Módulos">
        {bottom.map((m) => (
          <a key={m.id} href={'#/' + m.id} className={current === m.id ? 'on' : ''}><Icon d={m.icon} /><span>{m.label}</span></a>
        ))}
        {rest.length > 0 && (
          <button className={rest.some((m) => m.id === current) ? 'on' : ''} onClick={() => setMore(!more)} aria-expanded={more}>
            <Icon d="M5 12h.01M12 12h.01M19 12h.01" /><span>Más</span>
          </button>
        )}
      </nav>
      {more && (
        <div className="sheet-bg" onClick={() => setMore(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            {rest.map((m) => (
              <a key={m.id} href={'#/' + m.id} className={current === m.id ? 'on' : ''} onClick={() => setMore(false)}>
                <Icon d={m.icon} /><span>{m.label}</span>
              </a>
            ))}
            <button className="btn ghost sm" onClick={() => void supabase.auth.signOut()}>Cerrar sesión</button>
          </div>
        </div>
      )}
      {sale && <NuevaVenta onClose={() => setSale(false)} />}
    </div>
  )
}

function Status() {
  const st = useStore()
  if (!st.online) return <span className="status off" data-testid="status">● Sin conexión</span>
  if (st.pending > 0) return <span className="status" data-testid="status">● Guardando…</span>
  return <span className="status ok" data-testid="status">● Guardado</span>
}
