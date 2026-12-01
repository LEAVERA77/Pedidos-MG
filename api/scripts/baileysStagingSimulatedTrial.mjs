// Bloqueado: el runtime actual importa el pool global al cargar módulos.
// No conectar ni ofrecer una ejecución de staging hasta eliminar y probar esa dependencia.
console.error('STAGING_RUNTIME_BLOQUEADO_DEPENDENCIA_POOL_GLOBAL');
process.exitCode=1;
