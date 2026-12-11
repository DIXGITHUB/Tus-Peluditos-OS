// Prueba de punta a punta en un navegador real (Chrome por CDP).
// Uso: TP_EMAIL=… TP_PASS=… node e2e/flujo.mjs <url> <escritorio|celular> [carpeta de capturas]
import { chromium } from 'playwright-core'

const [url, mode = 'escritorio', shots = 'e2e/capturas'] = process.argv.slice(2)
const mobile = mode === 'celular'
const browser = await chromium.connectOverCDP(process.env.CDP || 'http://localhost:29229')
const ctx = await browser.newContext(mobile
  ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
  : { viewport: { width: 1366, height: 850 } })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
let step = 0
const shot = async (name) => page.screenshot({ path: `${shots}/${mode}-${String(++step).padStart(2, '0')}-${name}.png` })
const ok = (msg) => console.log('OK   ' + msg)
const expect = async (cond, msg) => { if (!(await cond)) { await shot('FALLA'); throw new Error('FALLA: ' + msg) } ok(msg) }
const saved = () => page.locator('[data-testid=status]:visible', { hasText: 'Guardado' }).first().waitFor({ timeout: 15000 })
const nav = async (id) => { await page.evaluate((v) => { location.hash = '/' + v }, id); await page.waitForTimeout(250) }
const menuOrder = () => page.locator(mobile ? 'nav.bottom a span' : 'aside nav a span').allInnerTexts()

try {
  await page.goto(url, { waitUntil: 'networkidle' })
  await shot('login')
  await page.fill('input[name=email]', process.env.TP_EMAIL)
  await page.fill('input[name=password]', process.env.TP_PASS)
  await page.click('button[type=submit]')
  await page.locator('h1', { hasText: 'Inicio' }).waitFor({ timeout: 20000 })
  ok('login con correo y contraseña')
  await page.locator('[data-testid^=alerta-]').first().waitFor()
  await shot('inicio')

  // Nueva venta
  await page.click(mobile ? 'button.fab' : '[data-testid=nueva-venta]')
  const form = page.locator('[data-testid=form-venta]')
  await form.waitFor()
  const cliente = 'Cliente Prueba ' + mode
  await form.locator('label.field', { hasText: 'Cliente' }).locator('input').fill(cliente)
  await form.locator('label.field', { hasText: 'Cupón' }).locator('select').selectOption({ label: /YOGUI10/ }).catch(async () => {
    const sel = form.locator('label.field', { hasText: 'Cupón' }).locator('select')
    const v = await sel.locator('option', { hasText: 'YOGUI10' }).getAttribute('value')
    await sel.selectOption(v)
  })
  const total = await form.locator('input[name=total]').inputValue()
  await expect(total === '22491', `total sugerido con YOGUI10 = $22.491 (${total})`)
  await shot('nueva-venta')
  await page.click('[data-testid=registrar-venta]')
  await form.waitFor({ state: 'detached' })
  await saved()
  ok('venta registrada')

  // Avanzar estados
  await nav('pedidos')
  const row = page.locator('[data-testid^=pedido-]', { hasText: cliente }).first()
  await row.waitFor()
  await expect(row.getByText('Pagado').count().then((c) => c > 0), 'el pedido aparece como Pagado')
  await shot('pedidos')
  await row.click()
  const dlg = page.locator('[role=dialog]')
  for (const estado of ['Comprado en AliExpress', 'En camino', 'Entregado']) {
    await dlg.locator('[data-testid=avanzar]').click()
    await dlg.locator('.timeline li', { hasText: estado }).first().waitFor({ timeout: 10000 })
    ok('estado → ' + estado)
  }
  await saved()
  await expect(dlg.locator('.gline').count().then((c) => c >= 3), 'se muestran las garantías con sus días restantes')
  await shot('pedido-entregado')
  await dlg.getByRole('button', { name: 'Cerrar' }).click()
  await expect(row.getByText('Entregado').count().then((c) => c > 0), 'la lista muestra Entregado')
  if (!mobile) { await page.getByRole('button', { name: 'Kanban' }).click(); await page.locator('.kcard').first().waitFor(); await shot('kanban') }

  // Ocultar y restaurar alerta
  await nav('inicio')
  const alerta = page.locator('[data-testid=alerta-meta-vacia]')
  await alerta.waitFor()
  await alerta.getByRole('button', { name: 'Ocultar' }).click()
  await alerta.waitFor({ state: 'detached' })
  ok('alerta oculta')
  await saved()
  await page.click('[data-testid=ver-ocultas]')
  await page.locator('[role=dialog]').getByRole('button', { name: 'Mostrar' }).first().click()
  await page.keyboard.press('Escape')
  await alerta.waitFor()
  ok('alerta restaurada')
  await saved()

  // Cambiar un color
  await nav('ajustes')
  const hex = page.getByLabel('Código Color principal')
  await hex.fill('#8A4F7D'); await hex.blur()
  await saved()
  await expect(page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toLowerCase() === '#8a4f7d'), 'color principal cambiado')
  await shot('color-cambiado')

  // Reordenar un módulo
  const antes = await menuOrder()
  await page.getByRole('button', { name: 'Bajar Pedidos', exact: true }).click()
  await saved()
  const despues = await menuOrder()
  await expect(antes.indexOf('Pedidos') + 1 === despues.indexOf('Pedidos'), `módulo reordenado: ${antes.slice(0, 4).join(', ')} → ${despues.slice(0, 4).join(', ')}`)
  await shot('modulo-reordenado')

  // Editar un producto
  await nav('productos')
  const card = page.locator('[data-testid="producto-CalmaPet"]')
  await card.getByRole('button', { name: 'Editar' }).click()
  const precio = page.locator('[role=dialog] .vgrid label.field', { hasText: 'Precio' }).locator('input').first()
  await precio.fill('15990'); await precio.blur()
  await saved()
  await page.keyboard.press('Escape')
  await expect(card.getByText('$15.990').count().then((c) => c > 0), 'producto editado: CalmaPet a $15.990')
  await shot('producto-editado')

  // Todo quedó guardado en la nube: se recarga la página y sigue igual
  await page.reload({ waitUntil: 'networkidle' })
  await page.locator('[data-testid="producto-CalmaPet"]').getByText('$15.990').first().waitFor({ timeout: 20000 })
  await expect(page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toLowerCase() === '#8a4f7d'), 'tras recargar: color y precio siguen guardados')
  for (const m of ['clientes', 'finanzas', 'cupones', 'publicidad', 'simulador']) {
    await nav(m); await page.locator('main h1').waitFor(); await shot(m)
  }
  await expect(page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'sin desborde horizontal')
  ok('los demás módulos abren')

  // Dejar todo como estaba
  await nav('productos')
  await page.locator('[data-testid="producto-CalmaPet"]').getByRole('button', { name: 'Editar' }).click()
  const p2 = page.locator('[role=dialog] .vgrid label.field', { hasText: 'Precio' }).locator('input').first()
  await p2.fill('13990'); await p2.blur(); await saved(); await page.keyboard.press('Escape')
  await nav('ajustes')
  await page.getByRole('button', { name: 'Subir Pedidos', exact: true }).click(); await saved()
  await page.getByRole('button', { name: 'Volver a los colores originales' }).click(); await saved()
  ok('ajustes de prueba revertidos')
  const real = errors.filter((e) => !/favicon|manifest/i.test(e))
  await expect(real.length === 0, 'sin errores en la consola' + (real.length ? ': ' + real.join(' | ') : ''))
  console.log(`\n${mode.toUpperCase()} OK`)
} catch (e) {
  console.error(String(e.message || e)); if (errors.length) console.error(errors.join('\n'))
  await shot('error').catch(() => {})
  process.exitCode = 1
} finally {
  await ctx.close(); await browser.close()
}
