export function getUserFacingError(reason: unknown, action: string) {
  const message = reason instanceof Error ? reason.message : '';
  const normalized = message.toLowerCase();

  if (message.startsWith('Falta configurar Supabase.')) return message;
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

  return `No pudimos ${action}. Revisa tu conexión e inténtalo otra vez.`;
}
