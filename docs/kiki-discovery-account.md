# Kiki Discovery — cuenta personal, revisión 3
Rama experimental; no publicar sin aprobación y pruebas reales.
- Ruta /mi-cuenta, accesible desde el menú de cuenta.
- Preferencias olfativas, favoritos, hasta ocho búsquedas guardadas, recomendaciones deterministas de catálogo (coincidencias, no IA).
- Los favoritos de usuario autenticado se leen y escriben en wishlists, siempre filtrados por su ID. El estado visible se aísla por sesión; invitado utiliza clave nueva y no se fusiona automáticamente. La clave histórica se conserva intacta porque no se puede determinar a quién pertenecen sus favoritos. Importación de favoritos de invitado solo por acción explícita. 
- Se reutiliza user_metadata para perfil y búsquedas, no para autorización. No modifica Sanity ni exige migración.
- Validar con dos cuentas de pruebas (lectura, alta, baja, cambio de cuenta, error de red y RLS) antes de producción. Verificar configuración de Supabase del preview y callback de login. 
- Advertencia de auditoría: el ProtectedRoute existente de /kiki-desk solo comprueba que haya una sesión. No se ha verificado si los permisos de administración están correctamente aplicados en backend. Revisar de modo separado antes de difundir las cuentas de cliente. No se modificaron los permisos administrativos.
- Colección propia e historial de pedidos quedan fuera de esta revisión.
