import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './styles.css'
import App from './App'

// En el programa de Windows los links externos (AliExpress, seguimiento) se abren en el navegador.
if ('__TAURI_INTERNALS__' in window) {
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest?.('a[target="_blank"]') as HTMLAnchorElement | null
    if (!a || !/^https?:/.test(a.href)) return
    e.preventDefault()
    void import('@tauri-apps/plugin-opener').then((m) => m.openUrl(a.href))
  })
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
