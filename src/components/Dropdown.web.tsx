// Nedtrekk på nett (Rikard 9. des: skjemaet i «Min plan» hadde for mange knapper).
// Et vanlig <select> åpner telefonens egen liste eller hjul, som i Google og Apple Kalender.
import type { DropdownProps } from './Dropdown.types';
import { colors, radius } from './ui';
import { font } from '@/config/typography';

export function Dropdown<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: DropdownProps<T>) {
  return (
    <select
      aria-label={label}
      value={String(value)}
      onChange={(e) => {
        const hit = options.find((o) => String(o.value) === e.target.value);
        if (hit) onChange(hit.value);
      }}
      style={{
        width: '100%',
        minWidth: 0,
        minHeight: 52,
        fontSize: font.body.fontSize,
        fontWeight: 600,
        fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, Roboto, sans-serif",
        color: colors.text,
        backgroundColor: colors.card,
        border: `2px solid ${colors.borderStrong}`,
        borderRadius: radius.sm,
        padding: '0 10px',
      }}>
      {options.map((o) => (
        <option key={String(o.value)} value={String(o.value)}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
