export default function IdeasLoading() {
  return (
    <div className="animate-pulse space-y-5" aria-label="Loading">
      <div className="h-8 w-40 rounded-xl bg-[var(--ap-hover)]" />
      <div className="h-12 w-72 rounded-xl bg-[var(--ap-hover)]" />
      <div className="h-80 rounded-2xl border border-[var(--ap-line)] bg-[var(--ap-panel)]" />
    </div>
  );
}
