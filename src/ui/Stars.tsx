/** Estrellas ganadas sobre 3. */
export function Stars({ n, className = 'text-lg' }: { n: number; className?: string }) {
  return (
    <span className={`shrink-0 tabular-nums ${className}`} role="img" aria-label={`${n} de 3 estrellas`}>
      {'★'.repeat(n)}
      <span className="text-border">{'★'.repeat(3 - n)}</span>
    </span>
  )
}
