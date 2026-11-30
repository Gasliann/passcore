const productionAppUrl =
  import.meta.env.VITE_APP_URL?.trim() || 'https://passcore-eight.vercel.app';

export function getAppUrl(path: string) {
  const baseUrl = import.meta.env.DEV ? window.location.origin : productionAppUrl;
  return new URL(path, baseUrl).toString();
}
