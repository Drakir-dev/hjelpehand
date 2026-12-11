export type StatusGlowProps = {
  /** Fargen på lyset (den lyse kantfargen til statusen). */
  color: string;
  /** Størrelsen på statusringen lyset går rundt, i px. */
  size: number;
  /** Sekunder per runde. */
  seconds?: number;
};

// Lysstripa går i full bredde nederst i toppen og trenger ingen innstillinger.
export type ScannerProps = Record<string, never>;
