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
  return {
    packs: packs.map(pack => pack.id),
    forms: [...new Set(packs.flatMap(pack => (pack.data.creatures || []).map(item => item.formID)))],
    creature: id => find('creatures', 'formID', id),
    /** Escenario del bioma si existe (`home_mistwood`); si no, el común (`home`). */
    world: (place, biome) => (biome && find('worlds', 'id', place + '_' + biome)) || find('worlds', 'id', place),
    /** Objeto suelto (por ahora, `egg`). */
    prop: id => find('props', 'id', id),
    hasBiome: biome => !!find('worlds', 'id', 'home_' + biome),
    urls() {
      const worlds = [...new Set(packs.flatMap(pack => (pack.data.worlds || []).map(item => item.id)))].map(id => find('worlds', 'id', id));
      return [...worlds, ...this.forms.map(id => find('creatures', 'formID', id))].map(item => item.url);
    },
  };
}
