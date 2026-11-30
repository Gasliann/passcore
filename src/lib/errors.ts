export function getUserFacingError(reason: unknown, action: string) {
  const message = reason instanceof Error ? reason.message : '';
  const normalized = message.toLowerCase();

  if (import.meta.env.DEV && reason) {
    console.error('[PassCore] Error durante una operación:', reason);
  }
  if (
    normalized.includes('falta configurar supabase') ||
    normalized.includes('vite_supabase_')
  ) {
    return `No pudimos ${action}. Inténtalo de nuevo más tarde.`;
  }
  if (normalized.includes('failed to fetch') || normalized.includes('network')) {
    return 'No pudimos conectar con PassCore. Revisa tu conexión a internet e inténtalo otra vez.';
  }
  if (normalized.includes('pase no encontrado')) {
    return 'No encontramos ese pase para esta sucursal. Revisa el código o pide al cliente que lo abra de nuevo.';
  }
  if (normalized.includes('completó su ciclo')) {
    return 'Este pase ya completó sus sellos. Canjea la recompensa antes de sumar más.';
  }
  if (normalized.includes('aún no completó')) {
    return 'Aún faltan sellos para canjear esta recompensa.';
  }
  if (normalized.includes('sucursal no autorizada')) {
    return 'No pudimos validar esta sucursal. Vuelve a iniciar sesión y prueba otra vez.';
  }
  if (
    normalized.startsWith('ya existe una cuenta con ese correo.') ||
    normalized.startsWith('el correo o la contraseña no coinciden.') ||
    normalized.startsWith('confirma tu correo desde el mensaje que te enviamos') ||
    normalized.startsWith('la contraseña no cumple los requisitos.')
  ) {
    return message;
  }

  return `No pudimos ${action}. Inténtalo de nuevo más tarde.`;
}
