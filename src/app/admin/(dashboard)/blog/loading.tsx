export default function BlogLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-label="Loading">
      <div className="h-8 w-48 rounded-xl bg-[var(--ap-hover)]" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((key) => (
          <div
            key={key}
            className="h-28 rounded-2xl border border-[var(--ap-line)] bg-[var(--ap-panel)]"
          />
        ))}
      </div>
      <div className="h-20 rounded-2xl border border-[var(--ap-line)] bg-[var(--ap-panel)]" />
      <div className="h-96 rounded-2xl border border-[var(--ap-line)] bg-[var(--ap-panel)]" />
    </div>
  );
}
