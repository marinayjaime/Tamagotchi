// Catálogo de arte: une los paquetes de `data/art.json`. El primero que tenga un recurso gana,
// así que un modelo nuevo sustituye al anterior con solo aparecer en su manifiesto.
export async function loadArt(url) {
  const config = await (await fetch(url)).json();
  const packs = [];
  for (const pack of config.packs) {
    try {
      const response = await fetch(pack.base + pack.manifest);
      if (!response.ok) throw new Error(String(response.status));
      packs.push({ ...pack, data: await response.json() });
    } catch (error) {
      if (!pack.optional) throw new Error('falta el paquete de arte ' + pack.id);
    }
  }
  const find = (list, key, id) => {
    for (const pack of packs) {
      const item = (pack.data[list] || []).find(entry => entry[key] === id);
      if (item) return { ...item, id, pack: pack.id, url: pack.base + item.file + (item.sha256 ? '?v=' + item.sha256.slice(0, 12) : '') };
    }
    return null;
  };
  /** Piezas de interfaz que trae el paquete principal: hoja de estilo, tinte de pelaje y partículas. */
  const lead = packs[0], ui = Object.fromEntries(Object.entries(lead?.ui || {}).map(([name, file]) => [name, new URL(lead.base + file, document.baseURI).href]));
  return {
    lead: lead?.id, ui,
    packs: packs.map(pack => pack.id),
    forms: [...new Set(packs.flatMap(pack => (pack.data.creatures || []).map(item => item.formID)))],
    creature: id => find('creatures', 'formID', id),
    /** Escenario del bioma si existe (`home_mistwood`); si no, el común (`home`). */
    world: (place, biome) => (biome && find('worlds', 'id', place + '_' + biome)) || find('worlds', 'id', place),
    /** Objeto suelto (por ahora, `egg`). */
    prop: id => find('props', 'id', id),
    hasBiome: biome => !!find('worlds', 'id', 'home_' + biome),
    hasCare: biome => !!find('worlds', 'id', 'care_' + biome),
    /** Lo que hace falta para seguir jugando sin conexión: su hogar, su forma, las siguientes y el huevo. */
    nearby(biome, form) {
      const next = packs.flatMap(pack => (pack.data.creatures || []).filter(item => (item.from || []).includes(form)).map(item => item.formID));
      return [this.world('home', biome), this.world('garden', biome), this.hasCare(biome) && this.world('care', biome), ...[...new Set([form, ...next])].map(id => id && this.creature(id)), this.prop('egg')].filter(Boolean);
    },
    /** Todos los modelos que puede llegar a usar la app, sin repetir archivos. */
    all() {
      const worlds = [...new Set(packs.flatMap(pack => (pack.data.worlds || []).map(item => item.id)))].map(id => find('worlds', 'id', id));
      return [...worlds, ...this.forms.map(id => find('creatures', 'formID', id))].concat(this.prop('egg') || []).filter((item, index, list) => list.findIndex(other => other.url === item.url) === index);
    },
  };
}
