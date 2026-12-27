// Utilidades de interfaz: textos, iconos y construcción de nodos. Todo el texto entra con textContent.
let table = {};
export function setTexts(texts) { table = texts; }
export const has = key => key in table;
export function t(key, ...args) {
  let text = table[key] ?? key;
  args.forEach((arg, index) => { text = text.split('{' + index + '}').join(String(arg)); });
  return text;
}

export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else if (key === 'style') node.setAttribute('style', value);
    else if (key in node && typeof value !== 'string' && key !== 'list') node[key] = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) if (child !== null && child !== undefined && child !== false) node.append(child);
  return node;
}

const PATHS = {
  food: 'M4 11h16a8 8 0 0 1-16 0Zm4-3c0-2 2-2 2-4m4 4c0-2 2-2 2-4',
  water: 'M12 3.5c3.6 4.6 5.6 7.300 5.600 10.200a5.600 5.600 0 0 1-11.200 0C6.400 10.800 8.400 8.100 12 3.500Z',
  play: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm-7.500 5.500c5 0 9 3 10.500 9.500M8 5c5 1 9 5 11.500 9',
  care: 'M12 20C7 16.500 4 13.500 4 9.800A4.300 4.300 0 0 1 12 7.500a4.300 4.300 0 0 1 8 2.300c0 3.700-3 6.700-8 10.200Z',
  sleep: 'M19.500 14.500A8 8 0 1 1 9.500 4.500a6.500 6.500 0 0 0 10 10Z',
  wake: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2M3 12h2m14 0h2M5.600 5.600 7 7m10 10 1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400',
  garden: 'M12 20v-8m0 0c0-4 2.500-6.500 7-7 0 4.500-2.500 7-7 7Zm0 3c0-3-2-5-6.500-5.500C5.500 13 8 15 12 15Z',
  home: 'M4 11.500 12 5l8 6.500M6 10v9h12v-9m-7.500 9v-5h3v5',
  book: 'M12 6.500C10 5 7 4.500 4 5v13c3-.500 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.500-6 0-8 1.500Zm0 0v13',
  gear: 'M4 7h9m4 0h3M4 17h3m4 0h9M15 5v4M9 15v4M4 12h16',
  seed: 'M6 18C4 11 9 5 19 5c0 9-5 14.500-13 13Zm0 0 7-7',
  bath: 'M4 12h16v2a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Zm3 0V6.500A2.500 2.500 0 0 1 12 6',
  toilet: 'M6 4h12v6H6Zm-1 6h14c0 4-2.500 6-5 6.500V20h-4v-3.500C7.500 16 5 14 5 10Z',
  clean: 'M14 4 11 12m-4.500 0h9l1.500 8h-12Zm3 4v4m3-4v4',
  lamp: 'M9 4h6l3 8H6Zm3 8v7m-4 1h8',
  hand: 'M8 12V6.500a1.500 1.500 0 0 1 3 0V11m0-5.500a1.500 1.500 0 0 1 3 0V11m0-4a1.500 1.500 0 0 1 3 0v6.500A6.500 6.500 0 0 1 10.500 20c-2 0-3-1-4-2.500L4.500 14c-.500-1.500 1-2.500 2-1.500L8 14',
  close: 'M6 6l12 12M18 6 6 18',
  star: 'm12 4 2.400 5 5.600.700-4.100 3.800 1.100 5.500-5-2.800-5 2.800 1.100-5.500L4 9.700 9.600 9Z',
};
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'i');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', PATHS[name]);
  svg.append(path);
  return svg;
}

export function duration(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  if (s >= 86400) return t('duration.days', Math.floor(s / 86400), Math.floor(s % 86400 / 3600));
  if (s >= 3600) return t('duration.hours', Math.floor(s / 3600), Math.floor(s % 3600 / 60));
  if (s >= 60) return t('duration.minutes', Math.floor(s / 60));
  return t('duration.seconds', s);
}
export const clock = minutes => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
export const minutesOf = value => { const [a, b] = value.split(':').map(Number); return a * 60 + b; };
export const formName = id => id ? id[0].toUpperCase() + id.slice(1) : '';
