export default function RequestsLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-label="Loading">
      <div className="h-8 w-48 rounded-xl bg-[var(--ap-hover)]" />
      <div className="h-12 w-80 rounded-xl bg-[var(--ap-hover)]" />
      <div className="h-80 rounded-2xl border border-[var(--ap-line)] bg-[var(--ap-panel)]" />
    </div>
  );
}
