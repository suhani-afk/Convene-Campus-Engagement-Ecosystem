"use client";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
const colors = [
  "#6f2b46",
  "#ac7a8e",
  "#c9a66b",
  "#e2d4c2",
  "#8a9c8c",
  "#d7bec8",
];
export function RegistrationChart({
  data,
}: {
  data: {
    date: string;
    registrations: number;
  }[];
}) {
  if (!data.length)
    return (
      <div className="chart-empty">
        Registration trends will appear when students register.
      </div>
    );
  return (
    <div
      className="chart"
      role="img"
      aria-label={`Registrations by day: ${data.map((d) => `${d.date}: ${d.registrations}`).join(", ")}`}
    >
      <ResponsiveContainer width="100%" height={275}>
        <BarChart
          data={data}
          margin={{ top: 15, right: 10, bottom: 0, left: -24 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#eee7e3"
          />
          <XAxis
            dataKey="date"
            tickFormatter={(v) => String(v).slice(5)}
            tick={{ fontSize: 11, fill: "#857277" }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "#857277" }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            contentStyle={{ borderRadius: 12, border: "1px solid #e8e0da" }}
          />
          <Bar dataKey="registrations" fill="#6f2b46" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
export function CategoryChart({
  data,
}: {
  data: {
    name: string;
    value: number;
  }[];
}) {
  if (!data.length)
    return (
      <div className="chart-empty">
        Create events to see category distribution.
      </div>
    );
  return (
    <div className="category-chart">
      <ResponsiveContainer width="100%" height={225}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={62}
            outerRadius={92}
            paddingAngle={4}
          >
            {data.map((d, i) => (
              <Cell key={d.name} fill={colors[i % colors.length]} />
            ))}
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
      <div className="chart-legend">
        {data.map((d, i) => (
          <span key={d.name}>
            <i style={{ background: colors[i % colors.length] }} />
            {d.name}
            <strong>{d.value}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}
