export default function AdminLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-label="Loading">
      <div className="h-8 w-56 rounded-xl bg-[var(--ap-hover)]" />
      <div className="h-3 w-80 rounded-lg bg-[var(--ap-hover)]" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((key) => (
          <div
            key={key}
            className="h-28 rounded-2xl border border-[var(--ap-line)] bg-[var(--ap-panel)]"
          />
        ))}
      </div>
      <div className="h-72 rounded-2xl border border-[var(--ap-line)] bg-[var(--ap-panel)]" />
    </div>
  );
}
