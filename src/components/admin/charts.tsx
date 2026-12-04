export interface ChartDatum {
  label: string;
  value: number;
}

/* SVG-only charts: the workspace needs three simple shapes and a charting
 * dependency would add weight without adding information. */

const SLICE_FILL = [
  "var(--ap-accent)",
  "color-mix(in srgb, var(--ap-accent) 62%, var(--ap-ink))",
  "color-mix(in srgb, var(--ap-accent) 38%, var(--ap-ink))",
  "var(--ap-info)",
  "var(--ap-line)",
];

export function BarChart({
  data,
  emptyLabel,
}: {
  data: ChartDatum[];
  emptyLabel: string;
}) {
  if (data.length === 0 || data.every((item) => item.value === 0)) {
    return <ChartEmpty label={emptyLabel} />;
  }

  const max = Math.max(...data.map((item) => item.value), 1);

  return (
    <ul className="flex flex-col gap-4">
      {data.map((item) => (
        <li key={item.label} className="ap-bar-row">
          <span className="ap-bar-label" title={item.label}>
            {item.label}
          </span>
          <span className="ap-bar-track">
            <span
              className="ap-bar-fill"
              style={{ width: `${Math.round((item.value / max) * 100)}%` }}
            />
          </span>
          <span className="ap-bar-value">{item.value}</span>
        </li>
      ))}
    </ul>
  );
}

export function LineChart({
  data,
  emptyLabel,
  valuesLabel,
}: {
  data: ChartDatum[];
  emptyLabel: string;
  valuesLabel: string;
}) {
  if (data.length === 0 || data.every((item) => item.value === 0)) {
    return <ChartEmpty label={emptyLabel} />;
  }

  const width = 640;
  const height = 210;
  const padding = { top: 18, right: 10, bottom: 28, left: 36 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const max = Math.max(...data.map((item) => item.value), 1);

  const points = data.map((item, index) => ({
    x:
      data.length === 1
        ? padding.left + innerWidth / 2
        : padding.left + (index / (data.length - 1)) * innerWidth,
    y: padding.top + innerHeight - (item.value / max) * innerHeight,
  }));

  const line = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`)
    .join(" ");
  const area = `${line} L${points[points.length - 1].x},${padding.top + innerHeight} L${points[0].x},${padding.top + innerHeight} Z`;
  const labelStep = Math.max(1, Math.ceil(data.length / 7));

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        role="img"
        aria-label={`Line chart with ${data.length} data points`}
      >
        <line
          x1={padding.left}
          y1={padding.top + innerHeight}
          x2={width - padding.right}
          y2={padding.top + innerHeight}
          stroke="var(--ap-line)"
          strokeWidth="1"
        />
        <line
          x1={padding.left}
          y1={padding.top}
          x2={padding.left}
          y2={padding.top + innerHeight}
          stroke="var(--ap-line)"
          strokeWidth="1"
        />
        <path d={area} fill="var(--ap-accent)" opacity="0.14" />
        <path
          d={line}
          fill="none"
          stroke="var(--ap-accent)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {points.map((point, index) => (
          <circle
            key={data[index].label}
            cx={point.x}
            cy={point.y}
            r="3.5"
            fill="var(--ap-accent)"
          />
        ))}
      </svg>
      <ul className="mt-2 flex justify-between text-[11px] text-[var(--ap-muted)]">
        {data.map((item, index) => (
          <li key={item.label}>
            {index % labelStep === 0 ? item.label : null}
          </li>
        ))}
      </ul>
      <table className="sr-only">
        <caption>{valuesLabel}</caption>
        <tbody>
          {data.map((item) => (
            <tr key={item.label}>
              <th scope="row">{item.label}</th>
              <td>{item.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PieChart({
  data,
  emptyLabel,
}: {
  data: ChartDatum[];
  emptyLabel: string;
}) {
  const total = data.reduce((sum, item) => sum + item.value, 0);

  if (data.length === 0 || total === 0) {
    return <ChartEmpty label={emptyLabel} />;
  }

  const radius = 70;
  const circumference = 2 * Math.PI * radius;

  const segments = data.reduce<
    { label: string; dash: number; offset: number; fill: string }[]
  >((acc, item, index) => {
    const dash = (item.value / total) * circumference;
    const previous = acc[acc.length - 1];
    const offset = previous ? previous.offset + previous.dash : 0;

    return [
      ...acc,
      {
        label: item.label,
        dash,
        offset,
        fill: SLICE_FILL[index % SLICE_FILL.length],
      },
    ];
  }, []);

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
      <svg
        viewBox="0 0 200 200"
        className="h-[180px] w-[180px] shrink-0"
        role="img"
        aria-label={`Pie chart with ${data.length} slices`}
      >
        <g transform="translate(100, 100) rotate(-90)">
          {segments.map((segment) => (
            <circle
              key={segment.label}
              r={radius}
              cx="0"
              cy="0"
              fill="none"
              stroke={segment.fill}
              strokeWidth="34"
              strokeDasharray={`${segment.dash} ${circumference - segment.dash}`}
              strokeDashoffset={-segment.offset}
            />
          ))}
        </g>
      </svg>

      <ul className="ap-legend w-full min-w-0 flex-1">
        {data.map((item, index) => (
          <li key={item.label} className="ap-legend-row">
            <span
              aria-hidden="true"
              className="ap-legend-dot"
              style={{ background: SLICE_FILL[index % SLICE_FILL.length] }}
            />
            <span className="ap-legend-label">{item.label}</span>
            <span className="ap-legend-value">
              {Math.round((item.value / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChartEmpty({ label }: { label: string }) {
  return <p className="ap-empty !py-8 !text-[12.5px]">{label}</p>;
}
