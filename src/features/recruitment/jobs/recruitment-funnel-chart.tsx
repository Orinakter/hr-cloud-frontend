"use client";

import { Users } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/shared/empty-state";
import { ChartFrame } from "@/components/charts/chart-frame";
import { ChartTooltip } from "@/components/charts/chart-tooltip";
import { CHART_AXIS_COLOR, CHART_GRID_COLOR, CHART_PALETTE } from "@/components/charts/chart-theme";
import { useReducedMotion } from "@/lib/hooks/use-reduced-motion";
import { formatNumber } from "@/lib/utils/format";
import type { RecruitmentFunnel } from "@/types/api";
import { HIRING_STAGE_KEYS, HIRING_STAGE_VALUES } from "../recruitment-config";

interface RecruitmentFunnelChartProps {
  funnel: RecruitmentFunnel;
  locale: string;
  className?: string;
}

/** Horizontal funnel chart with accessible summary and hidden data table. */
export function RecruitmentFunnelChart({
  funnel,
  locale,
  className,
}: RecruitmentFunnelChartProps) {
  const t = useTranslations("recruitment");
  const reducedMotion = useReducedMotion();

  const rows = HIRING_STAGE_VALUES.map((stage) => ({
    key: stage,
    label: t(HIRING_STAGE_KEYS[stage]),
    value: funnel.stages[stage],
  }));

  if (funnel.totalApplicants === 0) {
    return (
      <ChartFrame
        title={t("detail.funnelTitle")}
        description={t("detail.funnelDescription")}
        className={className}
      >
        <EmptyState
          compact
          icon={Users}
          title={t("detail.funnelEmptyTitle")}
          description={t("detail.funnelEmptyDescription")}
        />
      </ChartFrame>
    );
  }

  const summary = t("detail.funnelSummary", {
    applicants: formatNumber(funnel.totalApplicants, locale),
    hired: formatNumber(funnel.hiredCount, locale),
    openVacancies: formatNumber(funnel.openVacancies, locale),
    vacancies: formatNumber(funnel.vacancies, locale),
  });
  const tableRows = rows.map(
    (row) => [row.label, formatNumber(row.value, locale)] as const,
  );
  const height = Math.max(240, rows.length * 40);

  return (
    <ChartFrame
      title={t("detail.funnelTitle")}
      description={t("detail.funnelDescription")}
      summary={summary}
      columns={[t("detail.funnelStageColumn"), t("detail.funnelApplicantsColumn")]}
      rows={tableRows}
      tableCaption={t("detail.funnelCaption")}
      className={className}
    >
      <div className="w-full min-w-0" style={{ height }}>
        <ResponsiveContainer
          width="100%"
          height={height}
          minWidth={0}
          initialDimension={{ width: 420, height }}
        >
          <BarChart
            data={rows}
            layout="vertical"
            margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_COLOR} horizontal={false} />
            <XAxis type="number" hide allowDecimals={false} />
            <YAxis
              type="category"
              dataKey="label"
              width={104}
              tickLine={false}
              axisLine={false}
              tick={{ fill: CHART_AXIS_COLOR, fontSize: 12 }}
            />
            <Bar
              dataKey="value"
              radius={[0, 4, 4, 0]}
              maxBarSize={24}
              isAnimationActive={!reducedMotion}
              animationDuration={600}
            >
              {rows.map((row, index) => (
                <Cell
                  key={row.key}
                  fill={CHART_PALETTE[index % CHART_PALETTE.length]}
                />
              ))}
            </Bar>
            <ChartTooltip
              cursor={{ fill: "transparent" }}
              formatLabel={(label) => label}
              formatValue={(value, name) => {
                if (typeof value !== "number") {
                  return `${String(value ?? "")} · ${name}`;
                }
                return `${formatNumber(value, locale)} · ${name}`;
              }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}
