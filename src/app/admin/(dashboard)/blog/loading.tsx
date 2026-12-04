export default function BlogLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-8 w-48 rounded-lg bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((key) => (
          <div key={key} className="h-28 rounded-xl border border-border bg-card" />
        ))}
      </div>
      <div className="h-20 rounded-xl border border-border bg-card" />
      <div className="h-96 rounded-xl border border-border bg-card" />
    </div>
  );
}
