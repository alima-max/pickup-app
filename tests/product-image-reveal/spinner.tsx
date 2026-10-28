export function ProgressIndicator({ label, className }: { label: string; className: string }) {
  return <span role="progressbar" aria-label={label} className={className} />;
}
