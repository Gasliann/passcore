export function isAppleMobileDevice() {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPhone|iPad|iPod/iu.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}
