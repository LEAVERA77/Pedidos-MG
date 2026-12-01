# Ensayo Baileys aislado en Neon — diseño pendiente de revisión

**Estado: NO ejecutar.** El comando remoto continúa bloqueado. Los únicos ensayos
realizados son locales, con sockets y bot simulados. Las migraciones marcadas
como solo locales no se aplicarán a Neon. El fixture sintético es una prueba
local y contiene marcadores incompletos; no es una migración para Neon.

## Frontera y limpieza propuestas

1. Operador verifica en Neon proyecto `hidden-glade-24680288` y confirma que el
   proyecto es de prueba. Crear una **rama hija descartable** con un nombre
   identificable y vencimiento adecuado, sin convertirla en default. Registrar
   ID y endpoint directo en privado; revisar costos y vencimiento. La rama clona
   bases, datos y roles de su padre, por lo que no se presume vacía. Nunca
   conectar la app real a ella.
2. Dentro de la rama hija, crear una nueva base explícitamente descartable;
   verificar independencia en consola y ausencia de objetos/datos de usuario.
   No usar `asignacion_schema_prueba` como base descartable solo porque su
   nombre contenga prueba. Verificar host de endpoint y rama a través de consola
   o API Neon, no solamente comprobando `current_database`.
3. Revisar una definición sintética específica para staging y el procedimiento
   transaccional, distinguiendo datos y esquemas falsos de las migraciones
   productivas/locales. Debe crear exclusivamente recursos esperados, con preflight
   que rechace colisiones, y hacer rollback ante cualquier error. No publicar ni
   ejecutar una versión adaptada de las migraciones restringidas sin revisión.
4. Crear roles limitados en rama descartable usando SQL o un método Neon de
   acceso limitado adecuado y credenciales privadas. Los roles creados mediante
   Consola/API por defecto reciben `neon_superuser`: no sirven como roles de
   runtime/gateway. Nunca darles owner, CREATE, BYPASSRLS ni roles poderosos.
   Definir los GRANT de runtime para ensayo, y negar acceso del gateway a tablas
   protegidas; comprobar privilegios efectivos y membresías, incluyendo PUBLIC.
   El diagnóstico actual es parcial y no acredita mínimo privilegio.
5. Configurar Render solo para el ensayo, no usar credenciales owner como fallback,
   no mostrar secretos en logs/chat. Fijar conexión directa, verificación TLS,
   SCRAM-PLUS y parámetros esperados. No habilitar sockets ni bot reales.
6. Ejecutar primero inventario de roles de solo lectura; luego el ensayo simulado
   únicamente tras validar preparación. Registrar resultado, errores sanitizados,
   identidades no secretas, y los límites del diagnóstico. Rechazar cualquier
   divergencia o dependencia del pool global no prevista.
7. Detener runtime, comprobar liberación de ambos leases y cierre de pools. Volver
   al Start Command inactivo, retirar variables temporales y validar logs. Eliminar
   la **rama hija descartable**, nunca la rama `production`, tras verificar ID y
   asegurar que no la utiliza ningún servicio. Verificar en la consola que ya no
   figura la rama hija y que la rama original persiste. Si la eliminación falla,
   declarar limpieza incompleta y no afirmar éxito.

## Riesgos no resueltos

- SCRAM-PLUS depende de hooks privados de pg; falta auditoría y prueba en Neon
  con múltiples conexiones y reconexiones.
- El gateway SQL real y el bot real no se ejercitan. Un preflight de ACL no
  demuestra aislamiento de todos los accesos o cambios posteriores.
- La limpieza de roles, sesiones y pruebas debe verificarse de manera independiente;
  errores, caídas o expiración requieren recuperación manual segura.
- El fixture local usa tablas placeholder y no prueba journal, outbox, RLS o auditoría.
- No arrancar la API estándar: puede iniciar el Baileys global heredado.

Fuentes: https://neon.com/docs/manage/roles y https://neon.com/docs/manage/branches
