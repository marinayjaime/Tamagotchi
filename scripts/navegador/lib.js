// Lo común a todas las pruebas: abrir el juego, hacer fotos, pasar conversaciones y llegar rápido a una partida empezada.
const { chromium } = require('playwright'), fs = require('fs'), os = require('os'), path = require('path');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

exports.open = async ({ carpeta = null, medida = '390x844', perfil = null, calidad = 0, url = `http://localhost:${process.env.PUERTO || 8123}/Web/`, limite = +(process.env.LIMITE || 115) } = {}) => {
  setTimeout(() => { console.log('FALLO: se ha pasado de tiempo'); process.exit(2); }, limite * 1000).unref();
  const [width, height] = medida.split('x').map(Number), fallos = [];
  const b = await chromium.launchPersistentContext(perfil ?? fs.mkdtempSync(path.join(os.tmpdir(), 'nido-')), { viewport: { width, height }, hasTouch: true, args: ARGS }), p = await b.newPage();
  p.on('console', m => m.type() === 'error' && fallos.push(m.text().slice(0, 300))); p.on('pageerror', e => fallos.push(String(e.stack || e).slice(0, 500)));
  const wait = ms => p.waitForTimeout(ms); let n = 0;
  const g = {
    b, p, fallos, wait,
    /** Entra o vuelve a entrar, y espera a que se pueda jugar. */
    load: async (to = `${url}?debug=1&calidad=${calidad}`) => { await p.goto(to); await p.waitForSelector('body[data-ready]', { timeout: 60000 }); await p.evaluate(quietos); },
    /** Nadie camina: lo que haya cambiado de sitio a la vista, y quien se haya ido mientras hablaba. */
    quietos: async () => { for (const one of await p.evaluate(() => window.vigila?.out ?? [])) g.check(false, one); },
    shot: async name => { if (carpeta) { fs.mkdirSync(carpeta, { recursive: true }); await p.screenshot({ path: path.join(carpeta, `${String(++n).padStart(2, '0')}_${name}.png`) }); } },
    /** Falta algo que debía estar: se apunta y se sigue. */
    check: (ok, what) => { if (!ok) fallos.push('no se cumple: ' + what); return ok; },
    until: (f, what, timeout = 45000) => p.waitForFunction(f, null, { timeout }).catch(() => fallos.push('no llega: ' + what)),
    /** Pasa lo que se está contando; si preguntan, contesta lo primero. */
    say: async (max = 25) => { for (let i = 0; i < max && await p.evaluate(() => nido.talker.on); i++) { const reply = await p.$('#reply-0'); if (reply) await reply.click(); else await p.evaluate(() => document.getElementById('talk').click()); await wait(120); } },
    go: async place => { await p.evaluate(to => nido.go(to), place); await wait(1200); },
    /** Hasta la próxima vez que sean las `h`. */
    hour: h => p.evaluate(h => { const now = new Date(Date.now() + (nido.state.clockOffset || 0) * 1000), next = new Date(now); next.setHours(h, 5, 0, 0); if (next <= now) next.setDate(next.getDate() + 1); return nido.travel(Math.round((next - now) / 1000)).ok; }, h),
    /** Un día: lee las cartas, oye las historias, cosecha y recoge. */
    day: () => p.evaluate(() => { nido.travel(86400); const c = () => nido.state.cozy, quiet = { silent: true }; for (const one of [...c().letters.filter(x => !x.read), ...c().scenes]) nido.cozy('story', { id: one.id }, quiet); nido.cozy('harvest', {}, quiet); for (const w of [...c().wild]) nido.cozy('pick', { n: w.id }, quiet); }),
    end: async () => { await g.quietos(); await b.close(); for (const one of new Set(fallos)) console.log('FALLO:', one); console.log(fallos.length ? `${fallos.length} fallos` : '0 fallos'); process.exit(fallos.length ? 1 : 0); }
  };
  await g.load(); return g;
};

/** Se ejecuta en la página: en cada fotograma mira dónde está cada personaje. Solo pueden cambiar de sitio con la hoja o el telón tapándolos. */
function quietos() {
  const last = {}, out = []; window.vigila = { out, frames: 0 }; const note = text => { if (out.length < 12) out.push(text); };
  const look = () => {
    requestAnimationFrame(look); const { stage, view, walk, talker } = nido; if (!stage?.shown || stage.paused) return; vigila.frames += 1; const { page } = stage, hidden = page.way === 2 && (page.k < .15 || last.way !== 2) || stage.veiled || stage.unseen && !stage.play || document.getElementById('stage').classList.contains('away') || document.body.classList.contains('filming') || nido.arrange?.on;
    for (const [who, holder] of [['la criatura', stage.petHolder], ['la compañía', walk?.friend ? walk.friend.petHolder : stage.guest.petHolder]]) {
      const now = { x: holder.position.x, y: holder.position.y, z: holder.position.z, on: holder.visible && !!holder.children.length, view }, was = last[who]; last[who] = now; if (!was || hidden || last.film || was.view !== view) continue; // con el telón de la llegada aún puesto en el fotograma anterior, lo de antes no se vio
      if (now.on && was.on && Math.hypot(now.x - was.x, now.y - was.y, now.z - was.z) > .02) note(`${who} se mueve a la vista en ${view}: ${[was.x, was.z].map(n => n.toFixed(2))} → ${[now.x, now.z].map(n => n.toFixed(2))}`);
      if (now.on !== was.on && (now.on || was.on) && !(page.way === 2) && !talker?.on) note(`${who} ${now.on ? 'aparece' : 'desaparece'} de golpe en ${view}`);
    }
    last.way = page.way; last.film = document.body.classList.contains('filming'); const { who } = talker ?? {};
    if (talker?.on && who && who !== 'yo' && !(walk ? walk.friend : stage.guest.record && stage.guest.petHolder.visible)) note(`habla ${who} y no se le ve en ${view}`);
  };
  requestAnimationFrame(look);
}

/** Una partida ya instalada, sin ver la llegada. */
exports.settle = async (g, { biome = 'mistwood', name = 'Nube' } = {}) => {
  await g.p.evaluate(([biome, name]) => {
    const quiet = { silent: true }; for (const lineage of ['grove', 'brumal', 'lumen', 'forest']) if (nido.send('arrive', { lineage, name, biome }).ok) break;
    nido.cozy('intro', { id: 'welcome' }, quiet); nido.cozy('intro', { id: 'farm' }, quiet); nido.cozy('harvest', {}, quiet);
    const one = nido.state.cozy.shops[0].offers.find(offer => offer.price <= nido.state.save.wallet.seeds); nido.cozy('buy', { id: 'general', piece: one.piece }, quiet);
    const { home } = nido.state, plan = structuredClone(home.plan); plan.items.push(nido.engine.call('homeSpot', { plan, kind: one.piece, x: 0, z: 0 }).extra); nido.command('arrangeHome', { plan }); nido.engine.call('persist');
  }, [biome, name]);
  await g.wait(400); await g.load(); await g.wait(1200);
};

/** Botones a la vista que se pisan, se salen o son pequeños para un dedo. */
exports.layout = p => p.evaluate(() => {
  const out = [], seen = [...document.querySelectorAll('button')].filter(el => { const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; return r.width && x > 0 && y > 0 && x < innerWidth && y < innerHeight && el.contains(document.elementFromPoint(x, y)); });
  const name = el => el.id || el.textContent.trim().slice(0, 24) || el.className;
  for (const [i, el] of seen.entries()) {
    const a = el.getBoundingClientRect(); if (Math.min(a.width, a.height) < 32) out.push(`${name(el)} mide ${Math.round(a.width)}×${Math.round(a.height)}`);
    if (!el.closest('[class*=rail], .wares, #sheet, .places') && !el.id.startsWith('edge-') && (a.left < -1 || a.right > innerWidth + 1)) out.push(`${name(el)} se sale`);
    for (const other of seen.slice(i + 1)) { if (el.contains(other) || other.contains(el) || [el, other].some(one => one.id.startsWith('land-'))) continue; const b = other.getBoundingClientRect(), w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 6 && h > 6) out.push(`${name(el)} pisa ${name(other)}`); }
  }
  return out;
});
