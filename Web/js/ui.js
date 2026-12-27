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
  left: 'M14.500 5.500 8 12l6.500 6.500', right: 'M9.500 5.500 16 12l-6.500 6.500',
  close: 'M6 6l12 12M18 6 6 18',
  star: 'm12 4 2.400 5 5.600.700-4.100 3.800 1.100 5.500-5-2.800-5 2.800 1.100-5.500L4 9.700 9.600 9Z',
};
// Dibujos a color para acciones y alimentos: [relleno, trazado]…
const DRAWINGS = {
  food: [['#8a5a33', 'M5 18h22c0 6-4 10-11 10S5 24 5 18Z'], ['#b98350', 'M5 18h22l-.6 3H5.600Z'], ['#c8553f', 'M8 17a4 4 0 0 1 8 0Zm8.500-1.500a4 4 0 0 1 7.500 1.500h-7Z'], ['#7d9148', 'M13 9c-1-4 2-6 5-6 0 4-1.500 6-5 6Z'], ['#e58a6d', 'M12 17a4.500 4.500 0 0 1 9 0Z'], ['#fff3dc', 'M10 14.500a1.200 1 0 1 0 .1 0Z']],
  water: [['#5c9aa0', 'M16 3c5 6.500 8 10.500 8 15a8 8 0 0 1-16 0c0-4.500 3-8.500 8-15Z'], ['#8cc3c2', 'M16 3c1.500 6-4 10-4 15 0 4 2 6.500 4 8a8 8 0 0 1-8-8c0-4.500 3-8.500 8-15Z'], ['#eaf7f1', 'M12.500 16c.5-1.500 1.300-3 2.200-4 .5 1.500-.5 4-1.500 5.500Z']],
  play: [['#c8704f', 'M16 4a12 12 0 1 0 .1 0Z'], ['#e39470', 'M14 4.200A12 12 0 0 0 5 21c7 0 11-7 9-16.800Z'], ['#f6cfae', 'M6 11c7 1 14 6 17 14l-1.500 1.200C18 19 12 14 5 13.200Zm5-5.500c7 2 13 7 16 13l-.7 2.200C23 14.500 17 9.500 9.500 6.700Z']],
  care: [['#cf6d55', 'M16 28C8 22 4 18 4 12.500A6.500 6.500 0 0 1 16 9a6.500 6.500 0 0 1 12 3.500C28 18 24 22 16 28Z'], ['#ea9b80', 'M9.500 7.500c-3 .5-4 3-3.500 5.500 1-1.500 3-2 4.500-2.500 1.500-1 .8-3.200-1-3Z'], ['#fbe6cf', 'm16 13.500 1.300 2.700 2.900.4-2.100 2 .5 2.900-2.600-1.400-2.600 1.400.5-2.900-2.100-2 2.900-.4Z']],
  sleep: [['#7a78ad', 'M27 19.500A12 12 0 1 1 13 4.500a9.800 9.800 0 0 0 14 15Z'], ['#a7a5cf', 'M13 4.500C7 8 6 15 9 21c-4-3-6-14 4-16.500Z'], ['#f2cf7c', 'm23.500 5 1 2.200 2.400.3-1.700 1.600.4 2.400-2.100-1.200-2.100 1.200.4-2.400L20 7.500l2.500-.3Z']],
  wake: [['#f0c063', 'M16 1.500 18.200 7 23.500 4 22.800 10l6 .2-4 4.800 4.700 3.700-5.800 1.600 1.500 5.800-5.700-2L16 29.500l-3.500-5.400-5.700 2 1.500-5.800-5.800-1.600L7.200 15l-4-4.800 6-.2L8.500 4l5.300 3Z'], ['#e59a42', 'M16 9a7 7 0 1 0 .1 0Z'], ['#fbe3a6', 'M13.500 10.500c-3 1-4 4-3.200 6.500 1-2.500 2.500-4 5-5Z']],
  yarn: [['#6f8450', 'M16 5a11 11 0 1 0 .1 0Z'], ['#97aa66', 'M13 5.500A11 11 0 0 0 6 21c6-2 9-8 7-15.500Z'], ['#d5dc9e', 'M7 11.500c6 .5 12 5 14 13l-1.500.7C17 18 12 14 6 13.200Zm5-5.500c6 1.500 12 6.500 14 13l-.8 1.500C22.500 14.500 17 9.500 10.500 7Z'], ['#6f8450', 'M24 25c3 0 4 2 7 1l.3 1.600c-3.300 1-5-.8-7.300-.9Z']],
  rain: [['#5c9aa0', 'M9 4c2.500 3.500 4 5.500 4 8a4 4 0 0 1-8 0c0-2.500 1.500-4.500 4-8Z'], ['#e0a83f', 'M22 2c2.200 3 3.500 5 3.500 7a3.500 3.500 0 0 1-7 0c0-2 1.300-4 3.500-7Z'], ['#c8704f', 'M5 19h22c-1 7-5 10-11 10S6 26 5 19Z'], ['#e39470', 'M5 19h22l-.5 2.500H5.500Z']],
  hand: [['#e2ad83', 'M9 17V9a2.200 2.200 0 0 1 4.400 0v5-8a2.200 2.200 0 0 1 4.400 0v8-6.500a2.200 2.200 0 0 1 4.400 0V16v-3a2.100 2.100 0 0 1 4.200 0v8c0 5-3.500 8.500-8.500 8.500-3.500 0-5.500-1.300-7.400-4.300L5.500 19c-1-2.200 1.700-3.600 3.500-2Z'], ['#cf6d55', 'M18 25.500c-3-2.200-4.300-3.500-4.300-5.300a2.200 2.200 0 0 1 4.300-1 2.200 2.200 0 0 1 4.300 1c0 1.800-1.300 3.100-4.300 5.300Z']],
  bath: [['#d3e8e3', 'M9 14a4 4 0 1 1 5-5 4.500 4.500 0 0 1 8 2 3 3 0 0 1 2 3Z'], ['#a8d3d1', 'M20 6a2.200 2.200 0 1 0 .1 0Zm-13 0a1.600 1.600 0 1 0 .1 0Z'], ['#c98f5a', 'M3 14h26v2.500c0 6-4 9.500-9 9.500h-8c-5 0-9-3.500-9-9.500Z'], ['#e2b07c', 'M3 14h26v3H3Z'], ['#7d4f2c', 'm9 25.500-1.500 3.500H10l1.500-3Zm14 0 1.500 3.500H22l-1.500-3Z']],
  toilet: [['#7d9148', 'M16 3c6 3 8.500 7 7 13-6-1-8.500-6-7-13Z'], ['#a9b75e', 'M16 3c-6 3-8.500 7-7 13 6-1 8.500-6 7-13Z'], ['#b9774a', 'M7 15h18l-2.500 13h-13Z'], ['#d99a68', 'M6 14h20v4H6Z']],
  clean: [['#8a5a33', 'M19 2.500 22 4l-5.500 12-3-1.400Z'], ['#e0b04f', 'M9 14.500 20 20c0 4-2 8-5 10.500L4 25c3-2.500 4.500-6.500 5-10.500Z'], ['#c8704f', 'M9.500 13 21 18.700l-1 2.300L8.500 15.300Z'], ['#b5812f', 'm8 26 3-6 .8.4L9 26.600Zm4 2 3-6 .8.400L13 28.600Z']],
  lamp: [['#8a5a33', 'M15 2h2v5h-2Z'], ['#f2c25e', 'M8 12h16c1.500 7-3 14-8 16-5-2-9.500-9-8-16Z'], ['#fbe7a9', 'M13 12h4c1 6 0 12-1 16-2.500-4-4-10-3-16Z'], ['#6b4123', 'M5 13c0-9 22-9 22 0-7 2-15 2-22 0Z'], ['#a56f41', 'M8 10.500c2-3 6-4 9-3.500-3 .5-6 2-7 4Z']],
  garden: [['#a5713f', 'M7 20h18l-2.500 9h-13Z'], ['#c98f5a', 'M6 19h20v3.500H6Z'], ['#6f8450', 'M15 19c-6 0-9.500-3.500-9.500-9.500C12 9.500 15.500 13 15 19Z'], ['#94a95a', 'M16.500 19C16 10 19 5 26.500 4c.5 8-3.500 14-10 15Z']],
  home: [['#8a5a33', 'M7 15h18v13H7Z'], ['#6f8450', 'M2.500 17C6 9 11 5 16 3c5 2 10 6 13.500 14-9-3-18-3-27 0Z'], ['#a0b362', 'M6 13c3-4.500 6-7 10-8.500-2 3-5 6-10 8.500Z'], ['#4a2d18', 'M10 28v-6a3 3 0 0 1 6 0v6Z'], ['#ffd27a', 'M20.500 18a2.500 2.500 0 1 0 .1 0Z']],
  book: [['#7a4a35', 'M5 5h20c1.500 0 2 1 2 2v20H7c-1.500 0-2-1-2-2Z'], ['#f8ecd2', 'M8 22h19v4H8a2 2 0 0 1 0-4Z'], ['#a9674a', 'M8 5h17c1.500 0 2 1 2 2v14H8Z'], ['#ead08c', 'M17.500 8.500c4 2.500 4 6 0 9-4-3-4-6.500 0-9Z']],
  gear: [['#c98f5a', 'M4 7h24v3H4Zm0 7.500h24v3H4ZM4 22h24v3H4Z'], ['#6f8450', 'M21 5a3.500 3.500 0 1 0 .1 0Z'], ['#c8704f', 'M11 12.500a3.500 3.500 0 1 0 .1 0Z'], ['#d99b3f', 'M19 20a3.500 3.500 0 1 0 .1 0Z']],
  meal: [['#8a5a33', 'M4 17h24c0 7-5 11-12 11S4 24 4 17Z'], ['#b98350', 'M4 17h24l-.5 3h-23Z'], ['#efc56a', 'M7 16c1-5 17-5 18 0Z'], ['#7d9148', 'M12 12c0-3 3-4 5-4 0 3-2 4-5 4Z']],
  fruit: [['#c8553f', 'M16 10c8-4 12 2 10 9-1.500 6-5 10-10 8-5 2-8.500-2-10-8-2-7 2-13 10-9Z'], ['#e58a6d', 'M9 12c-3 2-3 7-1 10 0-4 1-7 4-9.500Z'], ['#7d9148', 'M16 10c0-4 3-7 8-7-1 5-4 7-8 7Z']],
  snack: [['#c98f4f', 'M16 5a11.500 11 0 1 0 .1 0Z'], ['#e5b673', 'M12 6A11 11 0 0 0 6 20c4-1 8-7 6-14Z'], ['#6e3f22', 'M12 12a1.700 1.700 0 1 0 .1 0Zm8-1a1.500 1.500 0 1 0 .1 0Zm-3 6a1.900 1.900 0 1 0 .1 0Zm-6 4a1.500 1.500 0 1 0 .1 0Zm11 0a1.600 1.600 0 1 0 .1 0Z']],
  sweet: [['#e8a7a0', 'M6 17h20l-3 11H9Z'], ['#fbe3d2', 'M5 17c-1-4 3-5 4-5 0-5 6-8 10-5 5-1 8 4 7 6 2 1 2 4 0 4Z'], ['#c8553f', 'M17 3a2.500 2.500 0 1 0 .1 0Z']],
  drink: [['#a86a3c', 'M6 11h17v11a6 6 0 0 1-6 6h-5a6 6 0 0 1-6-6Z'], ['#f7e8c9', 'M6 11h17v5c-5 3-11-2-17 1Z'], ['#a86a3c', 'M23 14h2.500a4 4 0 0 1 0 8H23v-2.500h2a1.500 1.500 0 0 0 0-3h-2Z'], ['#7d9148', 'M14 8c-1-3 1-5 4-6 1 3-1 5-4 6Z']],
};
export function drawing(name, size = 32) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [key, value] of [['viewBox', '0 0 32 32'], ['width', size], ['height', size], ['class', 'd'], ['aria-hidden', 'true']]) svg.setAttribute(key, value);
  for (const [fill, d] of DRAWINGS[name] || DRAWINGS.meal) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', fill);
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}
export const drawingNames = Object.keys(DRAWINGS);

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
  const text = s >= 86400 ? t('duration.days', Math.floor(s / 86400), Math.floor(s % 86400 / 3600))
    : s >= 3600 ? t('duration.hours', Math.floor(s / 3600), Math.floor(s % 3600 / 60))
    : s >= 60 ? t('duration.minutes', Math.floor(s / 60)) : t('duration.seconds', s);
  // «6 d 0 h» es «6 d», y la cifra no se separa de su unidad al partir la línea.
  return text.replace(/ 0 \S+$/, '').replaceAll(' ', '\u00a0');
}
export const clock = minutes => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
export const minutesOf = value => { const [a, b] = value.split(':').map(Number); return a * 60 + b; };
export const formName = id => id ? id[0].toUpperCase() + id.slice(1) : '';
