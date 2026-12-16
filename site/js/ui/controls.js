// Keyboard, mouse and touch input. Produces a look direction (yaw, pitch) and
// a walking intent; the walking model decides where the visitor can go.
//
// Yaw is the rotation about the vertical axis with 0 looking toward -z
// (toward Thirty-first Street) and positive turning to the left, matching the
// renderer's camera convention. Pitch is positive looking up.

const KEYMAP = {
  KeyF: 'find',
  KeyW: 'forward', ArrowUp: 'forward',
  KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left',
  KeyD: 'right',
  ArrowLeft: 'turnLeft', ArrowRight: 'turnRight',
  KeyQ: 'turnLeft', KeyE: 'turnRight',
  PageUp: 'lookUp', PageDown: 'lookDown',
  ShiftLeft: 'brisk', ShiftRight: 'brisk',
};

const PITCH_LIMIT = (89 * Math.PI) / 180;

export class Controls {
  constructor(element, { onToggleMenu, onToggleMap, onToggleHud, onTogglePlacards } = {}) {
    this.el = element;
    this.yaw = 0;
    this.pitch = 0;
    this.held = new Set();
    this.enabled = false;
    this.lookSensitivity = 0.0022;   // radians per mouse pixel
    this.touchLookSensitivity = 0.005;
    this.touchMove = { x: 0, y: 0 }; // joystick, each -1..1
    this.joystick = null;            // { id, x0, y0 }
    this.lookTouch = null;           // { id, x, y }
    this.drag = null;                // mouse drag-look without pointer lock
    this.callbacks = { onToggleMenu, onToggleMap, onToggleHud, onTogglePlacards };
    this.hint = document.getElementById('touch-hint');
    this._bind();
  }

  setLook(yaw, pitch) {
    this.yaw = yaw;
    this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch));
  }

  _look(dx, dy, k) {
    this.setLook(this.yaw - dx * k, this.pitch - dy * k);
  }

  _bind() {
    const el = this.el;
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.code === 'Escape') {
        // Some browsers deliver Escape to the page before releasing
        // the pointer. Leave the current card available for a click.
        if (document.pointerLockElement === el) document.exitPointerLock();
        else if (!e.repeat) this.callbacks.onToggleMenu?.();
        return;
      }
      if (e.target?.matches?.('input, select') || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.repeat) return;
      if (e.code === 'KeyC') { document.getElementById('look-clock').click(); return; }
      if (e.target?.id === 'find' && ['Space', 'Enter'].includes(e.code)) { this.held.add('findButton'); return; }
      if (e.code === 'KeyT') { this.callbacks.onToggleMenu?.(); return; }
      if (e.code === 'KeyM') { this.callbacks.onToggleMap?.(); return; }
      if (e.code === 'KeyH') { this.callbacks.onToggleHud?.(); return; }
      if (e.code === 'KeyP') { this.callbacks.onTogglePlacards?.(); return; }
      const a = KEYMAP[e.code];
      if (a) {
        this.held.add(a);
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => {
      if (['Space', 'Enter'].includes(e.code)) this.held.delete('findButton');
      const a = KEYMAP[e.code];
      if (a) this.held.delete(a);
    });
    window.addEventListener('blur', () => this.held.clear());

    el.addEventListener('click', () => {
      if (this.enabled && matchMedia('(pointer: fine)').matches && document.pointerLockElement !== el) {
        el.requestPointerLock?.()?.catch?.(() => {});
      }
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement === el) {
        this._look(e.movementX, e.movementY, this.lookSensitivity);
      } else if (this.drag) {
        this._look(e.clientX - this.drag.x, e.clientY - this.drag.y, this.lookSensitivity * 1.4);
        this.drag = { x: e.clientX, y: e.clientY };
      }
    });
    el.addEventListener('mousedown', (e) => {
      if (document.pointerLockElement !== el) this.drag = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('mouseup', () => { this.drag = null; });

    // Touch: a joystick appears wherever the left thumb lands; anywhere else
    // drags the view.
    el.addEventListener('touchstart', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        const leftSide = t.clientX < window.innerWidth * 0.45;
        if (leftSide && !this.joystick) {
          this.joystick = { id: t.identifier, x0: t.clientX, y0: t.clientY };
          this._showHint(t.clientX, t.clientY, 0, 0);
        } else if (!this.lookTouch) {
          this.lookTouch = { id: t.identifier, x: t.clientX, y: t.clientY };
        }
      }
    }, { passive: false });
    el.addEventListener('touchmove', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (this.joystick && t.identifier === this.joystick.id) {
          const R = 55;
          let dx = t.clientX - this.joystick.x0, dy = t.clientY - this.joystick.y0;
          const len = Math.hypot(dx, dy);
          if (len > R) { dx *= R / len; dy *= R / len; }
          this.touchMove = { x: dx / R, y: -dy / R };
          this._showHint(this.joystick.x0, this.joystick.y0, dx, dy);
        } else if (this.lookTouch && t.identifier === this.lookTouch.id) {
          this._look(t.clientX - this.lookTouch.x, t.clientY - this.lookTouch.y, this.touchLookSensitivity);
          this.lookTouch.x = t.clientX;
          this.lookTouch.y = t.clientY;
        }
      }
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (this.joystick && t.identifier === this.joystick.id) {
          this.joystick = null;
          this.touchMove = { x: 0, y: 0 };
          if (this.hint) this.hint.hidden = true;
        }
        if (this.lookTouch && t.identifier === this.lookTouch.id) this.lookTouch = null;
      }
    };
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
  }

  _showHint(x, y, dx, dy) {
    if (!this.hint) return;
    this.hint.hidden = false;
    this.hint.style.left = `${x}px`;
    this.hint.style.top = `${y}px`;
    this.hint.style.setProperty('--dx', `${dx}px`);
    this.hint.style.setProperty('--dy', `${dy}px`);
  }

  // Walking intent for this frame: forward and strafe in -1..1 plus whether
  // the visitor is hurrying. Turning keys rotate the view directly.
  update(dt) {
    const h = this.held;
    const turn = 1.6 * dt;
    if (h.has('turnLeft')) this.setLook(this.yaw + turn, this.pitch);
    if (h.has('turnRight')) this.setLook(this.yaw - turn, this.pitch);
    if (h.has('lookUp')) this.setLook(this.yaw, this.pitch + turn);
    if (h.has('lookDown')) this.setLook(this.yaw, this.pitch - turn);
    let forward = (h.has('forward') ? 1 : 0) - (h.has('back') ? 1 : 0);
    let strafe = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0);
    forward += this.touchMove.y;
    strafe += this.touchMove.x;
    const len = Math.hypot(forward, strafe);
    if (len > 1) { forward /= len; strafe /= len; }
    const touchPush = Math.hypot(this.touchMove.x, this.touchMove.y);
    return { forward, strafe, brisk: h.has('brisk') || touchPush > 0.97 };
  }
}

// World displacement for an intent at a given yaw (camera convention).
export function intentToWorld(forward, strafe, yaw, distance) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  return { dx: (forward * fx + strafe * rx) * distance, dz: (forward * fz + strafe * rz) * distance };
}

// Yaw that looks along a model direction (dx, dz).
export function yawToward(dx, dz) {
  return Math.atan2(-dx, -dz);
}
