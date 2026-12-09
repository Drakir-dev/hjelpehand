export type DropdownProps<T extends string | number> = {
  /** Lest opp av skjermleser. */
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
};
