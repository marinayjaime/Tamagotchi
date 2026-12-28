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
    creature: id => find('creatures', 'formID', id) || find('neighbours', 'formID', id),
    /** Parcela del bioma (`lot_mistwood`). Antes de elegir hogar vale la primera. */
    lot: biome => (biome && find('worlds', 'id', 'lot_' + biome)) || find('worlds', 'id', packs[0]?.data.worlds[0].id),
    /** Relieve de un minijuego o de una salida. */
    prop: id => find('props', 'id', id),
    /** Lámina con el icono de cada cosa. */
    pictures() { const item = lead?.data.icons; return item ? { ...item, url: lead.base + item.file + '?v=' + item.sha256.slice(0, 12) } : null; },
    hasBiome: biome => !!find('worlds', 'id', 'lot_' + biome),
    /** Láminas de papel. Se piden por su nombre, sin versión, así que se guardan igual. */
    paper: () => (lead?.data.paper || []).map(item => ({ ...item, url: lead.base + item.file })),
    /** Lo que hace falta para seguir jugando sin conexión: su hogar, su forma y las siguientes, los muebles y los minijuegos de su estanque y su cocina. */
    nearby(biome, form) {
      const forms = new Set([form, ...packs.flatMap(pack => (pack.data.creatures || []).filter(item => (item.from || []).includes(form)).map(item => item.formID))]);
      const mine = ({ id }) => { const [, kind, name] = id.match(/^(home|field|garden|prado|scene_pond|scene_cook)_(.+)$/) || []; return kind ? name === biome : !/^scene_out|_(beach|forest|market|valle)$/.test(id); };
      return [this.lot(biome), ...[...forms].map(id => id && this.creature(id)), this.prop('pond_' + biome), this.prop('cook_' + biome), this.pictures(), ...this.paper().filter(mine)].filter(Boolean);
    },
    /** Todo lo que puede llegar a usar la app, sin repetir archivos. */
    all() {
      const list = name => packs.flatMap(pack => pack.data[name] || []);
      return [...list('worlds').map(item => find('worlds', 'id', item.id)), ...this.forms.map(id => find('creatures', 'formID', id)), ...list('props').map(item => this.prop(item.id)), this.pictures(), ...this.paper()].filter((item, index, all) => item && all.findIndex(other => other.url === item.url) === index);
    },
  };
}
