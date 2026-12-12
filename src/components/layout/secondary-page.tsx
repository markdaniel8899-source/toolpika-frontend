export function SecondaryPage({
  children,
  wide = false,
  className,
}: {
  children: React.ReactNode;
  wide?: boolean;
  className?: string;
}) {
  return (
    <div className={className ? `tp-atlas-page ${className}` : "tp-atlas-page"}>
      <div className="tp-atlas-glow" aria-hidden="true">
        <span className="glow-one" />
        <span className="glow-two" />
        <span className="glow-three" />
      </div>
      <main className={`tp-container tp-atlas-main${wide ? " is-wide" : ""}`}>
        {children}
      </main>
    </div>
  );
}
