// Keyboard + mouse input. Keys are tracked as held state plus a pressed
// edge set the main loop drains each frame; clicks carry canvas coordinates
// so menus can hit-test their buttons.

export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = new Set();
    this.clicks = [];
    this.anyGesture = false;
    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(key);
      this.held.add(key);
      this.anyGesture = true;
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.held.clear());
    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.clicks.push({
        x: ((e.clientX - rect.left) / rect.width) * canvas.width,
        y: ((e.clientY - rect.top) / rect.height) * canvas.height,
      });
      this.anyGesture = true;
    });
  }

  down(...keys) { return keys.some((k) => this.held.has(k)); }
  wasPressed(...keys) { return keys.some((k) => this.pressed.has(k)); }
  drainClicks() { const c = this.clicks; this.clicks = []; return c; }
  endFrame() { this.pressed.clear(); }

  get steer() {
    return (this.down('arrowright', 'd') ? 1 : 0) - (this.down('arrowleft', 'a') ? 1 : 0);
  }
  get throttle() { return this.down('arrowup', 'w'); }
  get brake() { return this.down('arrowdown', 's'); }
  get drifting() { return this.down('shift'); }
}
