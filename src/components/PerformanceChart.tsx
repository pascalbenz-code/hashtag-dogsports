import {
  Area,
  ComposedChart,
  CartesianGrid,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PERFORMANCE_CHART_THEME } from "./performanceChartTheme";

interface PerformanceChartProps {
  data: { date: string; name: string; value: number | null }[];
  mean: number | null;
  forecast?: number | null;
}

const formatValue = (value: number) =>
  value.toLocaleString("de-DE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function PerformanceChart({
  data,
  mean,
  forecast = null,
}: PerformanceChartProps) {
  const prediction = data.length >= 2 ? forecast : null;
  const series = prediction === null ? data : [
    ...data.map((point, index) => ({
      ...point, forecast: index === data.length - 1 ? point.value : null,
    })),
    { date: "Prognose", name: "Statistische Schätzung", value: null, forecast: prediction },
  ];
  return (
    <figure className="performance-chart">
      {mean !== null && <figcaption>Mittelwert {formatValue(mean)}</figcaption>}
      <div className="mt-2 h-60" role="img" aria-label="Leistungsdiagramm">
      <ResponsiveContainer>
        <ComposedChart data={series}>
          <CartesianGrid
            vertical={false}
            stroke={PERFORMANCE_CHART_THEME.grid}
            strokeDasharray="3 3"
          />
          <XAxis
            dataKey="date"
            axisLine={{ stroke: PERFORMANCE_CHART_THEME.grid }}
            tickLine={{ stroke: PERFORMANCE_CHART_THEME.grid }}
            tick={{ fill: PERFORMANCE_CHART_THEME.mutedText }}
          />
          <YAxis
            width={60}
            tickFormatter={formatValue}
            domain={["auto", "auto"]}
            axisLine={{ stroke: PERFORMANCE_CHART_THEME.grid }}
            tickLine={{ stroke: PERFORMANCE_CHART_THEME.grid }}
            tick={{ fill: PERFORMANCE_CHART_THEME.mutedText }}
          />
          <Tooltip
            formatter={(value, name) => [formatValue(Number(value)), name]}
            labelFormatter={(_, payload) => payload[0]?.payload?.name ?? ""}
            contentStyle={{
              border: `1px solid ${PERFORMANCE_CHART_THEME.grid}`,
              borderRadius: "12px",
              background: PERFORMANCE_CHART_THEME.surface,
              boxShadow: PERFORMANCE_CHART_THEME.shadow,
              color: PERFORMANCE_CHART_THEME.text,
            }}
            labelStyle={{ color: PERFORMANCE_CHART_THEME.text }}
            itemStyle={{ color: PERFORMANCE_CHART_THEME.accent }}
            cursor={{ stroke: PERFORMANCE_CHART_THEME.accent, strokeOpacity: 0.35 }}
          />
          {mean !== null ? (
            <ReferenceLine
              y={mean}
              stroke={PERFORMANCE_CHART_THEME.mutedText}
              strokeDasharray="1 4"
            />
          ) : null}
          <Area
            isAnimationActive={false}
            dataKey="value"
            name="Messwert"
            stroke={PERFORMANCE_CHART_THEME.accent}
            strokeWidth={3}
            fill={PERFORMANCE_CHART_THEME.accentFill}
            fillOpacity={0.65}
            dot={{
              r: 4,
              fill: PERFORMANCE_CHART_THEME.surface,
              stroke: PERFORMANCE_CHART_THEME.accent,
              strokeWidth: 2,
            }}
            activeDot={{
              r: 6,
              fill: PERFORMANCE_CHART_THEME.accent,
              stroke: PERFORMANCE_CHART_THEME.surface,
              strokeWidth: 2,
            }}
          />
          {prediction !== null && (
            <Line
              isAnimationActive={false}
              dataKey="forecast"
              name="Prognose"
              stroke={PERFORMANCE_CHART_THEME.text}
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={false}
              activeDot={false}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
      </div>
      {prediction !== null && (
        <ul className="chart-key" aria-label="Diagrammlegende">
          <li>Messwerte</li><li className="chart-key-forecast">Prognose</li>
        </ul>
      )}
      <details>
        <summary>Werte anzeigen</summary>
        <dl>
          {data.map(({ date, name, value }, i) => (
            <div key={i}>
              <dt>{date} · {name}</dt>
              <dd>{value === null ? "–" : formatValue(value)}</dd>
            </div>
          ))}
          {prediction !== null && (
            <div><dt>Prognose · Statistische Schätzung</dt><dd>{formatValue(prediction)}</dd></div>
          )}
        </dl>
      </details>
    </figure>
  );
}
