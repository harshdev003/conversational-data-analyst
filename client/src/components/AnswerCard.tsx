import { useRef, useState } from "react";
import type { AnswerPayload } from "../types";
import { svgToPngBlob, toCsv } from "../format";
import { DataTable, Visualization } from "./ResultView";

export function AnswerCard({ data }: { data: AnswerPayload }) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<"visual" | "table">(data.visualization.type === "table" ? "table" : "visual");
  const [status, setStatus] = useState<string | null>(null);
  const [showSql, setShowSql] = useState(false);
  const hasVisual = data.visualization.type !== "table" && data.visualization.type !== "text";

  const flash = (msg: string) => { setStatus(msg); setTimeout(() => setStatus(null), 1800); };

  async function copy(kind: "answer" | "data" | "chart") {
    try {
      if (kind === "answer") await navigator.clipboard.writeText(data.answer);
      if (kind === "data") await navigator.clipboard.writeText(toCsv(data.columns, data.rows));
      if (kind === "chart") {
        const svg = chartRef.current?.querySelector("svg.recharts-surface") as SVGSVGElement | null;
        if (!svg) return flash("Switch to the chart view first");
        await navigator.clipboard.write([new ClipboardItem({ "image/png": await svgToPngBlob(svg) })]);
      }
      flash(kind === "data" ? "Data copied as CSV" : kind === "chart" ? "Chart copied as image" : "Answer copied");
    } catch {
      flash("Copy failed - your browser blocked clipboard access");
    }
  }

  return (
    <div className="answer">
      <p className="answer-text">{data.answer}</p>
      {data.rows.length > 0 && (
        <>
          {hasVisual && (
            <div className="tabs">
              <button className={view === "visual" ? "active" : ""} onClick={() => setView("visual")}>Chart</button>
              <button className={view === "table" ? "active" : ""} onClick={() => setView("table")}>Table</button>
            </div>
          )}
          <div ref={chartRef}>{view === "visual" ? <Visualization data={data} /> : <DataTable data={data} />}</div>
        </>
      )}
      <div className="actions">
        <button onClick={() => copy("answer")}>Copy answer</button>
        {data.rows.length > 0 && <button onClick={() => copy("data")}>Copy data (CSV)</button>}
        {hasVisual && data.visualization.type !== "kpi" && <button onClick={() => copy("chart")}>Copy chart</button>}
        <button className="link" onClick={() => setShowSql((s) => !s)}>{showSql ? "Hide" : "Show"} query</button>
        {status && <span className="status">{status}</span>}
      </div>
      {showSql && (
        <div className="meta">
          <div>Datasets: {data.dataset.join(", ")} · Template: {data.intent} · Planner: {data.planner}</div>
          <pre>{data.sql}</pre>
          <div>Params: <code>{JSON.stringify(data.params)}</code></div>
        </div>
      )}
    </div>
  );
}
