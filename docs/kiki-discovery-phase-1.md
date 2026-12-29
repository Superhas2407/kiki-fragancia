# Kiki Discovery — fase 1 (experimento)
Base aprobada: 940185b. No fusionar en main sin revisión.

## Auditoría estática del catálogo versionado
- 667 productos, 95 marcas, 0 IDs duplicados.
- Familia presente: 654/667; 200 textos distintos (variantes de idioma, capitalización y grafía).
- Notas presentes: 666/667. Precio presente: 666/667.
- El índice inicial no incluía acordes ni ocasiones. El esquema de Studio sí los contempla; los acordes se consultan en vivo y ahora se incorporan al índice en la siguiente compilación.
- Supabase Auth respalda inicio de sesión; lista de deseos usa wishlists + localStorage. Revisión pendiente: aislamiento al cambiar de cuenta, errores de sincronización y autorización administrativa (Tienda considera cualquier sesión como admin para el filtro de agotados).

## Primer incremento
- Filtros multiselección de familia, notas, acordes y volumen con URL reproducible.
- Coincidencia OR dentro de faceta y AND entre facetas; contadores excluyen la propia faceta y consideran categoría/género/colección, no todos los filtros anteriores.
- Preferencias explícitas en user_metadata del usuario autenticado, nunca como autorización. Una sola selección guardada, no historial ni perfil completo todavía. No hay migración ni escritura en Sanity.
- No inventar acordes/ocasiones ni rellenar categorías desconocidas.
- Pendiente: verificación visual móvil/escritorio, login con cuenta de prueba aislada, comprobar despliegue y QA de regresión (promociones, búsqueda, variantes, navegación).
