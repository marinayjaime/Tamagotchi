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
  /** Piezas de interfaz: por ahora, la hoja de estilo. */
  const lead = packs[0], ui = Object.fromEntries(Object.entries(config.ui || {}).map(([name, file]) => [name, new URL(file, document.baseURI).href]));
  return {
    lead: lead?.id, ui,
    packs: packs.map(pack => pack.id),
    forms: [...new Set(packs.flatMap(pack => (pack.data.creatures || []).map(item => item.formID)))],
    creature: id => find('creatures', 'formID', id),
    /** Parcela del bioma (`lot_mistwood`). Antes de elegir hogar vale la primera. */
    lot: biome => (biome && find('worlds', 'id', 'lot_' + biome)) || find('worlds', 'id', packs[0]?.data.worlds[0].id),
    /** Piezas de la casa en el estilo del bioma. */
    home: biome => (biome && find('homes', 'id', 'home_' + biome)) || find('homes', 'id', packs[0]?.data.homes?.[0].id),
    /** Objeto suelto (por ahora, `egg`). */
    prop: id => find('props', 'id', id),
    /** Lámina con cada comida, material, herramienta, obra y signo. */
    pictures() { const item = lead?.data.icons; return item ? { ...item, url: lead.base + item.file + '?v=' + item.sha256.slice(0, 12) } : null; },
    hasBiome: biome => !!find('worlds', 'id', 'lot_' + biome),
    /** Lo que hace falta para seguir jugando sin conexión: su hogar, su forma, las siguientes y el huevo. */
    nearby(biome, form) {
      const next = packs.flatMap(pack => (pack.data.creatures || []).filter(item => (item.from || []).includes(form)).map(item => item.formID));
      return [this.lot(biome), this.home(biome), ...[...new Set([form, ...next])].map(id => id && this.creature(id)), this.prop('egg'), this.prop('life'), this.prop('food'), this.prop('play'), this.prop('pond_' + biome), this.prop('cook_' + biome), this.pictures()].filter(Boolean);
    },
    /** Todos los modelos que puede llegar a usar la app, sin repetir archivos. */
    all() {
      const worlds = [...new Set(packs.flatMap(pack => (pack.data.worlds || []).map(item => item.id)))].map(id => find('worlds', 'id', id));
      const homes = [...new Set(packs.flatMap(pack => (pack.data.homes || []).map(item => item.id)))].map(id => find('homes', 'id', id));
      return [...worlds, ...homes, ...this.forms.map(id => find('creatures', 'formID', id))].concat(this.prop('egg') || [], this.prop('life') || [], this.prop('food') || [], this.prop('play') || [], worlds.flatMap(({ id }) => ['pond_', 'cook_'].map(kind => this.prop(kind + id.slice(4)) || []).flat()), this.pictures() || []).filter((item, index, list) => list.findIndex(other => other.url === item.url) === index);
    },
  };
}
