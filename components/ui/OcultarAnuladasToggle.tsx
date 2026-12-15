'use client';

import { Icon } from '@/components/ui/Icon';

type Props = {
  active: boolean;
  onToggle: () => void;
  // Con un estado elegido en los chips el backend ignora el filtro, así que el toggle se apaga visualmente.
  disabled?: boolean;
  label?: string;
};

export function OcultarAnuladasToggle({ active, onToggle, disabled = false, label = 'Ocultar anuladas' }: Props) {
  const encendido = active && !disabled;
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={encendido}
      title={disabled ? 'No aplica mientras haya un estado seleccionado' : undefined}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border transition-colors ${
        encendido
          ? 'bg-accent text-navy border-accent font-medium'
          : 'text-tx-2 border-bd hover:bg-bg-sunken'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      <Icon name={encendido ? 'check' : 'eye'} size={11} />
      {label}
    </button>
  );
}
