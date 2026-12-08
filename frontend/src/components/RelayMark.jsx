export function RelayMark({ className = "" }) {
  return (
    <svg className={`relay-mark ${className}`} viewBox="0 0 64 64" role="img" aria-label="Relay">
      <path d="M29 6h6v8h-6zM18 15h28v6h7v27h-7v7H18v-7h-7V21h7z" fill="var(--surface-raised)" stroke="var(--accent)" strokeWidth="3" />
      <path d="M20 26h24v16H20z" fill="var(--surface-deep)" />
      <g className="relay-eyes" fill="var(--accent)"><path d="M24 30h6v7h-6zM36 30h6v7h-6z" /></g>
      <path d="M26 45h12" stroke="var(--gold)" strokeWidth="3" strokeLinecap="square" />
    </svg>
  );
}
