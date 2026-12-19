// Riconosce se il gioco gira su PC o su smartphone/tablet.
export function detectDevice() {
  const ua = navigator.userAgent || '';
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const noHover = window.matchMedia?.('(hover: none)').matches;
  const touchPoints = navigator.maxTouchPoints || 0;
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua) ||
    (/Macintosh/.test(ua) && touchPoints > 1); // iPad con UA desktop
  const mobile = mobileUA || (coarse && noHover && touchPoints > 0);
  return { mobile, touch: touchPoints > 0 || 'ontouchstart' in window };
}
