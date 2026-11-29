// input.js — keyboard + mouse input. One job: turn raw keys into a
// per-player intent object the engine consumes each fixed tick.
// Blocking is "hold away from the opponent" (classic fighting-game
// style); there is no separate block button to remember.
//
// P1: A/D move, W jump, S crouch, F jab, G mid, H heavy, J launcher,
//     K special (costs 50 meter), Shift dash.
// P2: Arrow keys move/jump/crouch, Numpad 1 jab, 2 mid, 3 heavy,
//     0 launcher, Enter special (digits 1/2/3/0 also work), Shift dash.
export const P1_KEYS = {
  left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
  jab: ['KeyF'], mid: ['KeyG'], heavy: ['KeyH'],
  launcher: ['KeyJ'], special: ['KeyK'], dash: ['ShiftLeft'],
};
export const P2_KEYS = {
  left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
  jab: ['Numpad1', 'Digit1'], mid: ['Numpad2', 'Digit2'], heavy: ['Numpad3', 'Digit3'],
  launcher: ['Numpad0', 'Digit0'], special: ['NumpadEnter', 'Enter'], dash: ['ShiftRight'],
};

export class Input {
  constructor() {
    this.down = new Set();       // currently held codes
    this.pressed = new Set();    // pressed since last tick (edge)
    this.mouse = { x: 0, y: 0, clicked: false };
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    };
    this._onKeyUp = (e) => this.down.delete(e.code);
    this._onMouse = (e) => {
      const r = e.target.getBoundingClientRect ? e.target.getBoundingClientRect() : { left: 0, top: 0 };
      this.mouse.x = e.clientX - r.left; this.mouse.y = e.clientY - r.top;
      this.mouse.clicked = true;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousedown', this._onMouse);
  }
  held(map, action) { return map[action].some((c) => this.down.has(c)); }
  hit(map, action) { return map[action].some((c) => this.pressed.has(c)); }
  anyHit(codes) { return codes.some((c) => this.pressed.has(c)); }
  // Build one player's intent for this tick. `facing` is +1 (faces right)
  // or -1; "back" means the key away from the opponent.
  intent(map, facing) {
    const back = facing === 1 ? map.left : map.right;
    const fwd = facing === 1 ? map.right : map.left;
    const attack = this.hit(map, 'jab') ? 'jab'
      : this.hit(map, 'mid') ? 'mid'
      : this.hit(map, 'heavy') ? 'heavy'
      : this.hit(map, 'launcher') ? 'launcher'
      : this.hit(map, 'special') ? 'special' : null;
    return {
      left: this.held(map, 'left'), right: this.held(map, 'right'),
      up: this.hit(map, 'up'), down: this.held(map, 'down'),
      back: back.some((c) => this.down.has(c)),
      fwd: fwd.some((c) => this.down.has(c)),
      dash: this.hit(map, 'dash'), attack,
    };
  }
  endTick() { this.pressed.clear(); this.mouse.clicked = false; }
}
