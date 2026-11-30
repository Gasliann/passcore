function enabled(value: unknown) {
  return String(value ?? '').trim().toLowerCase() === 'true';
}

export const featureFlags = {
  payments: enabled(import.meta.env.VITE_PAYMENT_ENABLED),
  googleWallet: enabled(import.meta.env.VITE_GOOGLE_WALLET_ENABLED),
  appleWallet: enabled(import.meta.env.VITE_APPLE_WALLET_ENABLED),
} as const;
