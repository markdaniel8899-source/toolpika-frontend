export default function RequestsLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-8 w-48 rounded-lg bg-muted" />
      <div className="h-12 rounded-xl border border-border bg-card" />
      <div className="h-80 rounded-xl border border-border bg-card" />
    </div>
  );
}
