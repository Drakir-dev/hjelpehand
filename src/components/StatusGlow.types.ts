export type StatusGlowProps = {
  /** Fargen på lyset (den lyse kantfargen til statusen). */
  color: string;
  /** Størrelsen på statusringen lyset går rundt, i px. */
  size: number;
  /** Sekunder per runde. */
  seconds?: number;
};

export type ScannerProps = {
  /** Størrelsen på statusringen, i px. */
  size: number;
};
