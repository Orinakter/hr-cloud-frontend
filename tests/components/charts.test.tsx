import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { CategoryDonutChart } from "@/components/charts/category-donut-chart";
import { ChartFrame } from "@/components/charts/chart-frame";
import { TrendChart } from "@/components/charts/trend-chart";

describe("chart primitives", () => {
  it("exposes an accessible summary and hidden data table in ChartFrame", () => {
    render(
      <ChartFrame
        title="Monthly hires"
        description="Hires during the period"
        summary="Three hires in January"
        columns={["Month", "Hires"]}
        rows={[["January", "3"]]}
        tableCaption="Monthly hires data"
      >
        <div>chart canvas</div>
      </ChartFrame>,
    );

    expect(screen.getByText("Monthly hires")).toBeInTheDocument();
    expect(screen.getByText("Hires during the period")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Three hires in January" })).toBeInTheDocument();
    const table = screen.getByRole("table", { hidden: true });
    expect(table).toHaveTextContent("Monthly hires data");
    expect(table).toHaveTextContent("January");
    expect(table).toHaveTextContent("3");
  });

  it("renders donut chart legend, summary and empty state", () => {
    const items = [
      { key: "active", label: "Active", value: 3 },
      { key: "inactive", label: "Inactive", value: 1 },
    ];
    const { rerender } = render(
      <CategoryDonutChart
        title="Workforce status"
        items={items}
        totalValue="4"
        totalLabel="employees"
        summary="4 employees: Active 3, Inactive 1."
        emptyTitle="No employees"
        emptyDescription="No employee records yet"
        labelHeader="Status"
        valueHeader="Count"
        locale="en"
      />,
    );

    expect(screen.getByRole("img", { name: "4 employees: Active 3, Inactive 1." })).toBeInTheDocument();
    expect(screen.getAllByText("Active").length).toBeGreaterThan(0);
    expect(screen.getByText("(75%)")).toBeInTheDocument();

    rerender(
      <CategoryDonutChart
        title="Workforce status"
        items={[]}
        totalValue="0"
        totalLabel="employees"
        summary="0 employees"
        emptyTitle="No employees"
        emptyDescription="No employee records yet"
        labelHeader="Status"
        valueHeader="Count"
        locale="en"
      />,
    );
    expect(screen.getByText("No employees")).toBeInTheDocument();
    expect(screen.getByText("No employee records yet")).toBeInTheDocument();
  });

  it("renders trend chart series legend and hidden data rows", () => {
    const { rerender } = render(
      <TrendChart
        title="Headcount growth"
        data={[
          { period: "2026-01", hires: 2, exits: 1 },
          { period: "2026-02", hires: 1, exits: 0 },
        ]}
        xKey="period"
        series={[
          { key: "hires", label: "Hires", kind: "bar" },
          { key: "exits", label: "Exits", kind: "line" },
        ]}
        locale="en"
        summary="Two hires in January."
        columns={["Month", "Hires"]}
        rows={[["Jan 2026", "2"]]}
        tableCaption="Headcount growth data"
        emptyTitle="No headcount data"
        emptyDescription="Choose another range"
      />,
    );

    expect(screen.getByRole("img", { name: "Two hires in January." })).toBeInTheDocument();
    expect(screen.getAllByText("Hires").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Exits").length).toBeGreaterThan(0);
    expect(screen.getByRole("table", { hidden: true })).toHaveTextContent("Jan 2026");

    rerender(
      <TrendChart
        title="Headcount growth"
        data={[]}
        xKey="period"
        series={[{ key: "hires", label: "Hires", kind: "bar" }]}
        locale="en"
        emptyTitle="No headcount data"
        emptyDescription="Choose another range"
      />,
    );
    expect(screen.getByText("No headcount data")).toBeInTheDocument();
    expect(screen.getByText("Choose another range")).toBeInTheDocument();
  });
});
