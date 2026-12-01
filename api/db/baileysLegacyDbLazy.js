/** Adaptador de compatibilidad para rutas Baileys heredadas.
 * NO carga ni crea el pool global hasta que se llama explícitamente al fallback.
 * No usarlo como prueba de aislamiento: el runtime debe inyectar su propia DB.
 */
export async function rawQuery(...args){return (await import('./neon.js')).rawQuery(...args)}
export async function withTransaction(...args){return (await import('./neon.js')).withTransaction(...args)}
