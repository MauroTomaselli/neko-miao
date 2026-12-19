// Comandi: tastiera su PC, tasti a schermo e swipe su smartphone.
export const input = {
  left: false, right: false, jump: false, down: false,
  pressed: new Set(),   // azioni premute in questo frame (edge)
  consume(a) { const h = this.pressed.has(a); this.pressed.delete(a); return h; },
  endFrame() { this.pressed.clear(); }
};

const keyMap = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyZ: 'jump',
  ArrowDown: 'down', KeyS: 'down',
  Digit1: 'boost1', Numpad1: 'boost1', Digit2: 'boost2', Numpad2: 'boost2',
  KeyP: 'pause', Escape: 'pause'
};

function press(a) { if (!(a in input) || !input[a]) input.pressed.add(a); if (a in input) input[a] = true; }
function release(a) { if (a in input) input[a] = false; }

export function initInput() {
  addEventListener('keydown', e => {
    const a = keyMap[e.code]; if (!a) return;
    if (e.target.tagName === 'INPUT') return;
    e.preventDefault();
    if (!e.repeat) press(a);
  });
  addEventListener('keyup', e => { const a = keyMap[e.code]; if (a) release(a); });
  addEventListener('blur', () => { input.left = input.right = input.jump = input.down = false; });

  const bind = (id, a) => {
    const el = document.getElementById(id);
    const on = e => { e.preventDefault(); el.classList.add('on'); press(a); };
    const off = e => { e.preventDefault(); el.classList.remove('on'); release(a); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
  };
  bind('t-left', 'left'); bind('t-right', 'right'); bind('t-jump', 'jump');

  // swipe sul canvas (utile nel livello bonus)
  let sx = 0, sy = 0, st = 0;
  const cv = document.getElementById('game');
  cv.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; st = performance.now(); });
  cv.addEventListener('pointerup', e => {
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (performance.now() - st > 500) return;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) input.pressed.add(dx < 0 ? 'swipeLeft' : 'swipeRight');
    else if (dy < -40) input.pressed.add('swipeUp');
  });
}

export function pressAction(a) { input.pressed.add(a); }
