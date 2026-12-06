// Keyboard and mouse: held keys become flight controls, presses become one-shot commands.
export function createInput(canvas, view) {
  const held = new Set();
  const pressed = [];
  const mouse = { x: 0, y: 0, clicked: false };
  const toView = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * view.width, y: ((e.clientY - r.top) / r.height) * view.height };
  };
  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!held.has(e.code)) pressed.push(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousemove', (e) => Object.assign(mouse, toView(e)));
  canvas.addEventListener('mousedown', (e) => { Object.assign(mouse, toView(e)); mouse.clicked = true; });
  return {
    controls() {
      const turn = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0);
      return { turn, thrust: held.has('KeyW') || held.has('ArrowUp'), brake: held.has('KeyS') || held.has('ArrowDown') };
    },
    takePresses() { return pressed.splice(0, pressed.length); },
    takeClick() { const c = mouse.clicked; mouse.clicked = false; return c ? { x: mouse.x, y: mouse.y } : null; },
    mouse,
  };
}
