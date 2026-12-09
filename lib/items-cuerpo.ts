type ItemAgrupable = { id: string; cuerpoItemPadreId?: string | null };

// Las piezas de un cuerpo de andamio llegan como ítems hijos a $0; las tablas las muestran debajo de su cuerpo, no como líneas propias.
export function agruparItemsCuerpo<T extends ItemAgrupable>(items: T[]): { item: T; piezas: T[] }[] {
  const piezasPorCuerpo = new Map<string, T[]>();
  for (const it of items) {
    if (!it.cuerpoItemPadreId) continue;
    const lista = piezasPorCuerpo.get(it.cuerpoItemPadreId) ?? [];
    lista.push(it);
    piezasPorCuerpo.set(it.cuerpoItemPadreId, lista);
  }
  return items
    .filter((it) => !it.cuerpoItemPadreId)
    .map((item) => ({ item, piezas: piezasPorCuerpo.get(item.id) ?? [] }));
}
