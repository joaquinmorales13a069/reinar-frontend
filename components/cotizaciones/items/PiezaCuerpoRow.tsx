type Props = {
  nombre: string;
  cantidad: number;
  // Celdas vacías antes de la descripción, entre descripción y cantidad, y después de la cantidad.
  antes?: number;
  entre?: number;
  despues: number;
  padding?: string;
};

export function PiezaCuerpoRow({ nombre, cantidad, antes = 0, entre = 0, despues, padding = 'px-3' }: Props) {
  return (
    <tr className="text-xs text-tx-2">
      {antes > 0 && <td colSpan={antes} />}
      <td className={`${padding} py-1 pl-8`}>
        <span className="text-tx-3 mr-1.5">↳</span>
        {nombre}
      </td>
      {entre > 0 && <td colSpan={entre} />}
      <td className={`${padding} py-1 text-right font-mono`}>{cantidad}</td>
      {despues > 0 && <td colSpan={despues} />}
    </tr>
  );
}
