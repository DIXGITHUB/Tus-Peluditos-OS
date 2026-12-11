import { useState, type FormEvent } from 'react'
import { supabase, WEB_URL } from '../lib/supabase'
import logo from '../assets/logo.png'

const ERRORS: [RegExp, string][] = [
  [/invalid login credentials/i, 'Correo o contraseña incorrectos.'],
  [/email not confirmed/i, 'Todavía no confirmas tu correo. Revisa tu bandeja de entrada (y el spam) y aprieta el enlace.'],
  [/already registered|already been registered/i, 'Ese correo ya tiene cuenta. Usa "Iniciar sesión".'],
  [/password should be at least/i, 'La contraseña debe tener al menos 6 caracteres.'],
  [/rate limit|security purposes/i, 'Demasiados intentos seguidos. Espera unos minutos y vuelve a probar.'],
  [/failed to fetch|network/i, 'Sin conexión a internet. Revisa tu red e inténtalo de nuevo.'],
  [/invalid.*email|unable to validate email/i, 'Ese correo no parece válido.'],
]
const translate = (m: string) => ERRORS.find(([re]) => re.test(m))?.[1] ?? m

export default function Auth() {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ bad: boolean; text: string } | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setMsg(null)
    try {
      if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pass })
        if (error) throw error
      } else {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: pass, options: { emailRedirectTo: WEB_URL } })
        if (error) throw error
        if (data.user && data.user.identities && data.user.identities.length === 0) throw new Error('already registered')
        if (!data.session) {
          setMsg({ bad: false, text: 'Cuenta creada. Te enviamos un correo: ábrelo y aprieta el enlace para confirmar. Después vuelve aquí e inicia sesión.' })
          setMode('in')
        }
      }
    } catch (err) {
      setMsg({ bad: true, text: translate(err instanceof Error ? err.message : String(err)) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <form className="card auth-card" onSubmit={submit}>
        <img src={logo} alt="Tus Peluditos" width="84" height="84" />
        <h1>Tus Peluditos OS</h1>
        <p className="muted">{mode === 'in' ? 'Inicia sesión para ver tu tienda.' : 'Crea tu cuenta con tu correo y una contraseña.'}</p>
        <div className="seg" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'in'} className={mode === 'in' ? 'on' : ''} onClick={() => { setMode('in'); setMsg(null) }}>Iniciar sesión</button>
          <button type="button" role="tab" aria-selected={mode === 'up'} className={mode === 'up' ? 'on' : ''} onClick={() => { setMode('up'); setMsg(null) }}>Crear cuenta</button>
        </div>
        <label className="field"><span>Correo</span>
          <input className="in" type="email" name="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="field"><span>Contraseña</span>
          <input className="in" type="password" name="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required minLength={6} value={pass} onChange={(e) => setPass(e.target.value)} />
          {mode === 'up' && <small>Mínimo 6 caracteres.</small>}</label>
        {msg && <div className={'banner' + (msg.bad ? ' bad' : ' good')} role="alert">{msg.text}</div>}
        <button className="btn accent" disabled={busy} type="submit">{busy ? 'Un momento…' : mode === 'in' ? 'Entrar' : 'Crear cuenta'}</button>
      </form>
    </div>
  )
}
