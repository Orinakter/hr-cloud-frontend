import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { AreaTrendChart } from "@/components/charts/area-trend-chart";
import { BarTrendChart } from "@/components/charts/bar-trend-chart";
import { ChartLegend } from "@/components/charts/chart-legend";
import { FunnelChart } from "@/components/charts/funnel-chart";
import { HeatmapChart } from "@/components/charts/heatmap-chart";
import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import { LineTrendChart } from "@/components/charts/line-trend-chart";

describe("analytics chart primitives", () => {
  it("renders a reusable legend with series labels", () => {
    render(
      <ChartLegend
        items={[
          { key: "hires", label: "Hires", kind: "bar" },
          { key: "headcount", label: "Headcount", kind: "line" },
        ]}
      />,
    );

    expect(screen.getByText("Hires")).toBeInTheDocument();
    expect(screen.getByText("Headcount")).toBeInTheDocument();
  });

  it("renders area trend chart summary, table and empty state", () => {
    const { rerender } = render(
      <AreaTrendChart
        title="Payroll cost trend"
        description="Gross, deductions and net"
        data={[
          { period: "2026-01", gross: 5000, net: 4000 },
          { period: "2026-02", gross: 5200, net: 4100 },
        ]}
        xKey="period"
        series={[
          { key: "gross", label: "Gross" },
          { key: "net", label: "Net" },
        ]}
        locale="en"
        summary="Payroll totals 10200 gross and 8100 net."
        columns={["Month", "Gross", "Net"]}
        rows={[["Jan 2026", "5000", "4000"]]}
        tableCaption="Payroll trend data"
        emptyTitle="No payroll runs"
        emptyDescription="Choose another range"
      />,
    );

    expect(
      screen.getByRole("img", { name: "Payroll totals 10200 gross and 8100 net." }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Gross").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Net").length).toBeGreaterThan(0);
    expect(screen.getByRole("table", { hidden: true })).toHaveTextContent(
      "Jan 2026",
    );

    rerender(
      <AreaTrendChart
        title="Payroll cost trend"
        data={[]}
        xKey="period"
        series={[{ key: "gross", label: "Gross" }]}
        locale="en"
        emptyTitle="No payroll runs"
        emptyDescription="Choose another range"
      />,
    );
    expect(screen.getByText("No payroll runs")).toBeInTheDocument();
    expect(screen.getByText("Choose another range")).toBeInTheDocument();
  });

  it("renders line trend chart with right axis series and empty state", () => {
    const { rerender } = render(
      <LineTrendChart
        title="Daily attendance rates"
        data={[
          { date: "2026-01-01", attendanceRate: 95, punctualityRate: 90 },
          { date: "2026-01-02", attendanceRate: 92, punctualityRate: 88 },
        ]}
        xKey="date"
        series={[
          { key: "attendanceRate", label: "Attendance rate" },
          {
            key: "punctualityRate",
            label: "Punctuality rate",
            axis: "right",
          },
        ]}
        locale="en"
        summary="Attendance rate was 95%."
        columns={["Date", "Attendance rate"]}
        rows={[["Jan 1, 2026", "95%"]]}
        tableCaption="Attendance rates"
        emptyTitle="No daily rates"
        emptyDescription="Choose another range"
        leftAxisDomain={[0, 100]}
        rightAxisDomain={[0, 100]}
      />,
    );

    expect(
      screen.getByRole("img", { name: "Attendance rate was 95%." }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Attendance rate").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Punctuality rate").length).toBeGreaterThan(0);
    expect(screen.getByRole("table", { hidden: true })).toHaveTextContent(
      "Jan 1, 2026",
    );

    rerender(
      <LineTrendChart
        title="Daily attendance rates"
        data={[]}
        xKey="date"
        series={[{ key: "attendanceRate", label: "Attendance rate" }]}
        locale="en"
        emptyTitle="No daily rates"
        emptyDescription="Choose another range"
      />,
    );
    expect(screen.getByText("No daily rates")).toBeInTheDocument();
  });

  it("renders bar trend chart summary, table and empty state", () => {
    const { rerender } = render(
      <BarTrendChart
        title="Reviews by status"
        data={[
          { status: "DRAFT", count: 1 },
          { status: "COMPLETED", count: 3 },
        ]}
        xKey="status"
        series={[{ key: "count", label: "Reviews" }]}
        locale="en"
        summary="Four reviews: one draft and three completed."
        columns={["Status", "Count"]}
        rows={[["Draft", "1"]]}
        tableCaption="Reviews data"
        emptyTitle="No reviews"
        emptyDescription="Choose another range"
      />,
    );

    expect(
      screen.getByRole("img", {
        name: "Four reviews: one draft and three completed.",
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Reviews").length).toBeGreaterThan(0);
    expect(screen.getByRole("table", { hidden: true })).toHaveTextContent(
      "Draft",
    );

    rerender(
      <BarTrendChart
        title="Reviews by status"
        data={[]}
        xKey="status"
        series={[{ key: "count", label: "Reviews" }]}
        locale="en"
        emptyTitle="No reviews"
        emptyDescription="Choose another range"
      />,
    );
    expect(screen.getByText("No reviews")).toBeInTheDocument();
  });

  it("renders horizontal bar chart summary, table and empty state", () => {
    const { rerender } = render(
      <HorizontalBarChart
        title="Attendance by department"
        data={[
          { department: "Engineering", attendanceRate: 95 },
          { department: "Sales", attendanceRate: 88 },
        ]}
        categoryKey="department"
        series={[
          {
            key: "attendanceRate",
            label: "Attendance rate",
            formatValue: (value) => `${value}%`,
          },
        ]}
        locale="en"
        summary="Department rates range from 88% to 95%."
        columns={["Department", "Attendance rate"]}
        rows={[["Engineering", "95%"]]}
        tableCaption="Department attendance"
        emptyTitle="No departments"
        emptyDescription="Choose another range"
      />,
    );

    expect(
      screen.getByRole("img", {
        name: "Department rates range from 88% to 95%.",
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Attendance rate").length).toBeGreaterThan(0);
    expect(screen.getByRole("table", { hidden: true })).toHaveTextContent(
      "Engineering",
    );

    rerender(
      <HorizontalBarChart
        title="Attendance by department"
        data={[]}
        categoryKey="department"
        series={[{ key: "attendanceRate", label: "Attendance rate" }]}
        locale="en"
        emptyTitle="No departments"
        emptyDescription="Choose another range"
      />,
    );
    expect(screen.getByText("No departments")).toBeInTheDocument();
  });

  it("renders funnel stages, shares, table and empty state", () => {
    const { rerender } = render(
      <FunnelChart
        title="Applicant funnel"
        stages={[
          { key: "APPLIED", label: "Applied", value: 10 },
          { key: "HIRED", label: "Hired", value: 2 },
        ]}
        locale="en"
        summary="Ten applicants with two hires."
        columns={["Stage", "Applicants"]}
        rows={[["Applied", "10"]]}
        tableCaption="Applicant funnel data"
        emptyTitle="No applicants"
        emptyDescription="Choose another range"
      />,
    );

    expect(
      screen.getByRole("img", { name: "Ten applicants with two hires." }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Applied").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Hired").length).toBeGreaterThan(0);
    expect(screen.getByText("10 · 83%")).toBeInTheDocument();
    expect(screen.getByRole("table", { hidden: true })).toHaveTextContent(
      "Applied",
    );

    rerender(
      <FunnelChart
        title="Applicant funnel"
        stages={[{ key: "APPLIED", label: "Applied", value: 0 }]}
        locale="en"
        emptyTitle="No applicants"
        emptyDescription="Choose another range"
      />,
    );
    expect(screen.getByText("No applicants")).toBeInTheDocument();
  });

  it("renders heatmap cells, scale legend, table and empty state", () => {
    const { rerender } = render(
      <HeatmapChart
        title="Attendance calendar"
        rows={[{ key: "2026-01", label: "Jan 2026" }]}
        columns={[
          { key: "1", label: "1" },
          { key: "2", label: "2" },
        ]}
        cells={[
          {
            row: "2026-01",
            column: "1",
            value: 95,
            label: "Jan 1, 2026: 95%",
          },
        ]}
        minValue={0}
        maxValue={100}
        formatValue={(value) => `${value}%`}
        legendLowLabel="Lower rate"
        legendHighLabel="Higher rate"
        summary="Attendance calendar with 95% on Jan 1."
        tableColumns={["Date", "Attendance rate"]}
        tableRows={[["Jan 1, 2026", "95%"]]}
        tableCaption="Attendance calendar data"
        emptyTitle="No attendance data"
        emptyDescription="Choose another range"
      />,
    );

    expect(
      screen.getByRole("img", {
        name: "Attendance calendar with 95% on Jan 1.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Lower rate")).toBeInTheDocument();
    expect(screen.getByText("Higher rate")).toBeInTheDocument();
    expect(screen.getByRole("table", { hidden: true })).toHaveTextContent(
      "Jan 1, 2026",
    );

    rerender(
      <HeatmapChart
        title="Attendance calendar"
        rows={[]}
        columns={[]}
        cells={[]}
        formatValue={(value) => `${value}%`}
        legendLowLabel="Lower rate"
        legendHighLabel="Higher rate"
        emptyTitle="No attendance data"
        emptyDescription="Choose another range"
      />,
    );
    expect(screen.getByText("No attendance data")).toBeInTheDocument();
  });
});
