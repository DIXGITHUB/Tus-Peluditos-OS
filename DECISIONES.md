# Decisiones

Lo que no estaba definido y se decidió al construir Tus Peluditos OS.

## Negocio y cálculos
- **Fórmulas:** se conservaron las de la app anterior (`reference/finanzas-original.html`): costo unitario = costo + impuesto + envío AliExpress + empaque; comisiones = Shopify (siempre) + medio de pago usado; ROAS de equilibrio = precio ÷ ganancia; CPA máximo = ganancia.
- **Sin stock:** se eliminó todo lo de inventario y compras anticipadas de la app anterior. El costo de un pedido es el costo de la variante × cantidad, o el **costo real** de AliExpress si lo anotas.
- **Envío al cliente:** se asume gratis para el cliente (el envío de AliExpress ya es parte del costo).
- **Costos fijos:** solo Plan Shopify ($1.800/mes) y Dominio ($14.000/año ÷ 12). No se cargó "Claude Pro" que venía en la app anterior. En rangos personalizados se prorratean por días.
- **Mercado Pago tarjetas:** queda en 0% con alerta "porcentaje por completar"; mientras tanto esas ventas se calculan solo con la comisión de Shopify.
- **Medio de pago de referencia** para márgenes de productos: Mercado Pago (se cambia en Ajustes).
- **Cancelado:** no cuenta como venta; solo cuesta si ya anotaste un costo real de AliExpress.
- **Reembolso:** por defecto devuelve el total (se puede poner un monto parcial). El costo del producto se pierde igual; con reembolso total no se descuentan comisiones.
- **Garantía:** se asume que reenvías el producto, así que el costo se cuenta dos veces.
- **Garantías:** corren desde la fecha de entrega (se pone sola al pasar a Entregado y se puede corregir).
- **Cupón:** se aplica como porcentaje sobre precio × cantidad, redondeado al peso. El total cobrado se puede editar a mano.
- **Clientes:** al registrar una venta se busca al cliente por correo, teléfono o nombre; si existe se actualiza, si no se crea. Una venta sin nombre no crea cliente.
- **Alertas:** meta/lanzamiento sin definir, comisión en 0%, margen bajo el mínimo, pedidos pagados sin comprar, pedidos con más de 30 días en camino, ROAS bajo el de equilibrio, publicidad sin ventas y meta cumplida.

## Técnica
- **Datos:** 12 tablas reales en Postgres (`supabase/migrations`), todas con RLS activado y forzado, política `user_id = auth.uid()`, y en Realtime. Las relaciones entre tablas incluyen `user_id`, así una fila no puede apuntar a datos de otra cuenta.
- **Carga inicial:** la función `tp_seed()` carga productos, comisiones, garantías, costos fijos, regiones, canales y YOGUI10 la primera vez que entra cada cuenta. No se importó ningún cliente ni pedido antiguo.
- **Llave publicable de Supabase:** va en el archivo `.env` del repositorio. Es pública por diseño (queda dentro de la página) y no se pudo guardar como secreto de GitHub Actions por permisos. La contraseña de la base de datos no está en ningún archivo.
- **Sin conexión:** la app abre y muestra los últimos datos guardados, pero no deja hacer cambios hasta que vuelva el internet (evita choques entre aparatos).
- **Sincronización:** se guarda al instante y los otros aparatos se actualizan por Realtime. Si dos aparatos cambian lo mismo, gana el último.
- **Logo personalizado:** se achica a 256 px y se guarda dentro de los ajustes (sin almacenamiento aparte).
- **Fotos de productos:** solo por link, como se pidió.
- **Gráficos:** hechos a mano en SVG, sin librerías.
- **CSV:** separado por punto y coma para que Excel en español lo abra bien.
- **Windows:** instalador NSIS (`-setup.exe`) en español, se instala solo para tu usuario (no pide permisos de administrador). No está firmado, por eso Windows muestra "Windows protegió su PC". Se compila al subir una etiqueta `vX.Y.Z`, no en cada cambio, para no gastar minutos de GitHub.
- **Usuarios de prueba:** se crearon directo por SQL (ya confirmados) para no mandar correos a direcciones falsas, y se borraron al terminar.
- **Módulo Ajustes:** no se puede apagar del menú, para que siempre puedas volver a prender lo demás.

## Pendiente de tu parte
- **Link del correo de confirmación:** en Supabase → Authentication → URL Configuration, pon `https://dixgithub.github.io/Tus-Peluditos-OS/` como *Site URL*. Si no, el link del correo confirma la cuenta igual, pero te deja en una página que no carga; solo vuelve a la app e inicia sesión.
- Completar meta mensual, fecha de lanzamiento y el porcentaje de Mercado Pago tarjetas (la app te lo recuerda).
