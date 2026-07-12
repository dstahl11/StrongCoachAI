"use client";

import { useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import type { TonnagePoint, TrendPoint } from "@/lib/queries";

const PALETTE = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
  "var(--chart-7)",
];

// round the auto domain outward to clean 25 lb steps so axis ticks land on
// round numbers instead of dataMin/dataMax offsets
const niceDomain: [(min: number) => number, (max: number) => number] = [
  (min) => Math.max(0, Math.floor((min - 10) / 25) * 25),
  (max) => Math.ceil((max + 10) / 25) * 25,
];

const shortDate = (iso: string) => format(parseISO(iso + "T00:00:00"), "MMM d");

export function TonnageChart({
  points,
  exercises,
}: {
  points: TonnagePoint[];
  exercises: string[];
}) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  // recharts 3.9 renders the tooltip on mount for stacked bars with sparse
  // keys; gate it on real pointer presence so it can't appear at rest
  const [hovering, setHovering] = useState(false);
  const data = points.map((p) => ({ ...p, label: shortDate(p.date as string) }));
  return (
    <div>
      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
            accessibilityLayer={false}
            onMouseMove={() => setHovering(true)}
            onMouseLeave={() => setHovering(false)}
          >
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              minTickGap={28}
            />
            <YAxis
              tick={{ fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={44}
              tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : `${v}`)}
            />
            <Tooltip
              active={hovering ? undefined : false}
              cursor={{ fill: "var(--color-line)", fillOpacity: 0.35 }}
              contentStyle={{ borderRadius: 12, borderColor: "var(--color-line)", backgroundColor: "var(--color-card)", color: "var(--color-ink)", fontSize: 12 }}
            />
            {exercises.map((ex, i) => (
              <Bar
                key={ex}
                dataKey={ex}
                stackId="t"
                isAnimationActive={false}
                fill={PALETTE[i % PALETTE.length]}
                hide={hidden.has(ex)}
                radius={i === exercises.length - 1 ? [3, 3, 0, 0] : undefined}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <Legend2 items={exercises} hidden={hidden} setHidden={setHidden} />
    </div>
  );
}

export function StrengthTrendChart({
  points,
  exercises,
}: {
  points: TrendPoint[];
  exercises: string[];
}) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const data = points.map((p) => ({ ...p, label: shortDate(p.date as string) }));
  return (
    <div>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              minTickGap={28}
            />
            <YAxis
              tick={{ fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={40}
              domain={niceDomain}
            />
            <Tooltip
              cursor={{ stroke: "var(--color-line)" }}
              contentStyle={{ borderRadius: 12, borderColor: "var(--color-line)", backgroundColor: "var(--color-card)", color: "var(--color-ink)", fontSize: 12 }}
              formatter={(v) => [`${Number(v)} lb e1RM`, ""]}
            />
            {exercises.map((ex, i) => (
              <Line
                key={ex}
                type="monotone"
                isAnimationActive={false}
                dataKey={ex}
                stroke={PALETTE[i % PALETTE.length]}
                strokeWidth={2}
                dot={false}
                connectNulls
                hide={hidden.has(ex)}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <Legend2 items={exercises} hidden={hidden} setHidden={setHidden} />
    </div>
  );
}

function Legend2({
  items,
  hidden,
  setHidden,
}: {
  items: string[];
  hidden: Set<string>;
  setHidden: (s: Set<string>) => void;
}) {
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
      {items.map((ex, i) => (
        <button
          key={ex}
          onClick={() => {
            const next = new Set(hidden);
            if (next.has(ex)) next.delete(ex);
            else next.add(ex);
            setHidden(next);
          }}
          className={cn(
            "flex items-center gap-1.5 text-xs font-medium",
            hidden.has(ex) ? "text-muted opacity-50" : "text-ink",
          )}
        >
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: PALETTE[i % PALETTE.length] }}
          />
          {ex}
        </button>
      ))}
    </div>
  );
}
