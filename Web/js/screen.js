// Pantalla completa de verdad en la app instalada en iPhone. iOS 26 tiene dos defectos con las webs añadidas a la pantalla de inicio
// que dibujan bajo la barra de estado: da una altura a la que le falta justo esa barra (queda una franja vacía abajo) y difumina el
// borde superior si arriba no encuentra algo fijo y opaco. El hueco no se supone: se mide, y si un día no existe vale cero.
const root = document.documentElement;
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
let gap = 0, fixed, whole;

/** Alto que ocupa la app en pantalla, contando lo que iOS se deja. */
export const tall = () => innerHeight + gap;

function measure() {
  // Con el teclado abierto las medidas bailan: se espera a que se cierre.
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
  const lost = Math.round(whole.offsetHeight - fixed.offsetHeight), next = lost > 0 && lost <= 120 ? lost : 0;
  if (scrollY) scrollTo(0, 0);
  if (next === gap) return;
  gap = next; root.style.setProperty('--gap', gap + 'px');
  dispatchEvent(new Event('resize'));
}

export function fillScreen() {
  if (!installed) return;      // en una pestaña manda la barra de Safari
  root.classList.add('app');
  const probe = id => { const node = document.createElement('i'); node.id = id; node.className = 'probe'; node.setAttribute('aria-hidden', 'true'); document.body.append(node); return node; };
  fixed = probe('probe-fixed'); whole = probe('probe-whole'); probe('edge');
  new ResizeObserver(measure).observe(fixed);
  for (const name of ['resize', 'orientationchange', 'pageshow', 'focusout']) addEventListener(name, () => { measure(); setTimeout(measure, 400); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { measure(); setTimeout(measure, 400); } });
  measure();
}
/** Color del borde superior: el mismo que se ve arriba, por si iOS lo usa para la barra de estado. */
export function edgeTone(color) { root.style.setProperty('--edge', color); }
