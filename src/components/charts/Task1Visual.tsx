import { useRef } from "react";
import { Download } from "lucide-react";
import type { Task1VisualSpec } from "@shared/schemas/content";
import { DataChartSvg } from "./DataChartSvg";
import { MapDiagramSvg, ProcessDiagramSvg } from "./MapAndProcessSvg";
import { Button } from "../ui/Primitives";

export function Task1Visual({
  spec,
  allowPngExport = false,
  interactive = true,
}: {
  spec: Task1VisualSpec;
  allowPngExport?: boolean;
  interactive?: boolean;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  function exportPng() {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgEl);
    const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1280;
      canvas.height = 680;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL("image/png");
        const a = document.createElement("a");
        a.href = pngUrl;
        a.download = "task1-chart.png";
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  return (
    <div className="space-y-2">
      {spec.kind === "mixed" ? (
        <div className="space-y-4">
          <div className="text-sm font-semibold">{spec.title}</div>
          <Task1Visual spec={spec.primary} allowPngExport={false} interactive={interactive} />
          <Task1Visual spec={spec.secondary} allowPngExport={false} interactive={interactive} />
        </div>
      ) : spec.kind === "map" ? (
        <MapDiagramSvg spec={spec} svgRef={svgRef} interactive={interactive} />
      ) : spec.kind === "process" ? (
        <ProcessDiagramSvg spec={spec} svgRef={svgRef} interactive={interactive} />
      ) : (
        <DataChartSvg spec={spec} svgRef={svgRef} interactive={interactive} />
      )}

      {allowPngExport && spec.kind !== "table" && spec.kind !== "mixed" && (
        <div className="flex justify-end">
          <Button variant="ghost" size="sm" onClick={exportPng}>
            <Download className="w-3.5 h-3.5" />
            <span>Tải ảnh PNG gửi kèm Gemini Ultra</span>
          </Button>
        </div>
      )}
    </div>
  );
}
