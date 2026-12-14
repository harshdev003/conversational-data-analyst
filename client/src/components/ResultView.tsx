import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AnswerPayload } from "../types";
import { formatValue } from "../format";

const COLORS = ["#2563eb", "#16a34a", "#d97706", "#9333ea"];

export function DataTable({ data }: { data: AnswerPayload }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{data.columns.map((c) => <th key={c}>{c.replace(/_/g, " ")}</th>)}</tr></thead>
        <tbody>
          {data.rows.map((r, i) => (
            <tr key={i}>{data.columns.map((c) => <td key={c}>{formatValue(r[c], c.includes("pct") ? "percent" : c.includes("value") ? "currency" : undefined)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Visualization({ data }: { data: AnswerPayload }) {
  const v = data.visualization;
  if (v.type === "kpi" && v.valueKey) {
    const row = data.rows[0];
    return (
      <div className="kpi">
        <div className="kpi-value">{formatValue(row?.[v.valueKey], v.unit)}</div>
        <div className="kpi-label">{v.valueKey.replace(/_/g, " ")}</div>
      </div>
    );
  }
  if ((v.type === "bar" || v.type === "line") && v.xKey && v.yKeys) {
    const Chart = v.type === "bar" ? BarChart : LineChart;
    return (
      <div className="chart">
        <ResponsiveContainer width="100%" height={280}>
          <Chart data={data.rows} margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey={v.xKey} tick={{ fontSize: 11 }} interval={0} angle={data.rows.length > 6 ? -20 : 0} textAnchor={data.rows.length > 6 ? "end" : "middle"} height={data.rows.length > 6 ? 60 : 30} />
            <YAxis tick={{ fontSize: 11 }} tickFormatter={(n: number) => (v.unit === "currency" ? `₹${(n / 1e5).toFixed(0)}L` : String(n))} />
            <Tooltip formatter={(n: number) => formatValue(n, v.unit)} />
            {v.yKeys.length > 1 && <Legend />}
            {v.yKeys.map((k, i) =>
              v.type === "bar"
                ? <Bar key={k} dataKey={k} fill={COLORS[i % COLORS.length]} radius={[4, 4, 0, 0]} />
                : <Line key={k} dataKey={k} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={false} />,
            )}
          </Chart>
        </ResponsiveContainer>
      </div>
    );
  }
  return null;
}
