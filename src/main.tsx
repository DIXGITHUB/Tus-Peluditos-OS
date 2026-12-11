import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './styles.css'
import App from './App'
import { Capacitor } from '@capacitor/core'

// En el programa de Windows y en Android los links externos (AliExpress, seguimiento) se abren en el navegador.
if (Capacitor.isNativePlatform()) {
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest?.('a[target="_blank"]') as HTMLAnchorElement | null
    if (!a || !/^https?:/.test(a.href)) return
    e.preventDefault()
    void import('@capacitor/browser').then((m) => m.Browser.open({ url: a.href }))
  })
} else if ('__TAURI_INTERNALS__' in window) {
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest?.('a[target="_blank"]') as HTMLAnchorElement | null
    if (!a || !/^https?:/.test(a.href)) return
    e.preventDefault()
    void import('@tauri-apps/plugin-opener').then((m) => m.openUrl(a.href))
  })
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
