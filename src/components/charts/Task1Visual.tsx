import { useRef, useState } from "react";
import { Download, ZoomIn } from "lucide-react";
import type { Task1VisualSpec } from "@shared/schemas/content";
import { DataChartSvg } from "./DataChartSvg";
import { MapDiagramSvg, ProcessDiagramSvg } from "./MapAndProcessSvg";
import { Button, Modal } from "../ui/Primitives";

export function Task1Visual({
  spec,
  allowPngExport = false,
  interactive = true,
  allowZoom = true,
}: {
  spec: Task1VisualSpec;
  allowPngExport?: boolean;
  interactive?: boolean;
  allowZoom?: boolean;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);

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

  function renderVisualContent(inModal = false) {
    if (spec.kind === "mixed") {
      return (
        <div className="space-y-4">
          <div className="text-sm font-semibold">{spec.title}</div>
          <Task1Visual spec={spec.primary} allowPngExport={false} allowZoom={false} interactive={interactive} />
          <Task1Visual spec={spec.secondary} allowPngExport={false} allowZoom={false} interactive={interactive} />
        </div>
      );
    }
    if (spec.kind === "map") {
      return <MapDiagramSvg spec={spec} svgRef={inModal ? undefined : svgRef} interactive={interactive} />;
    }
    if (spec.kind === "process") {
      return <ProcessDiagramSvg spec={spec} svgRef={inModal ? undefined : svgRef} interactive={interactive} />;
    }
    return <DataChartSvg spec={spec} svgRef={inModal ? undefined : svgRef} interactive={interactive} />;
  }

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto">{renderVisualContent(false)}</div>

      {(allowZoom || (allowPngExport && spec.kind !== "table" && spec.kind !== "mixed")) && (
        <div className="flex flex-wrap justify-end gap-2">
          {allowZoom && (
            <Button variant="secondary" size="sm" onClick={() => setZoomOpen(true)}>
              <ZoomIn className="w-3.5 h-3.5" />
              <span>Phóng to biểu đồ</span>
            </Button>
          )}
          {allowPngExport && spec.kind !== "table" && spec.kind !== "mixed" && (
            <Button variant="ghost" size="sm" onClick={exportPng}>
              <Download className="w-3.5 h-3.5" />
              <span>Tải ảnh PNG gửi kèm Gemini Ultra</span>
            </Button>
          )}
        </div>
      )}

      <Modal open={zoomOpen} onClose={() => setZoomOpen(false)} title="Xem biểu đồ phóng to" wide>
        <div className="overflow-x-auto min-w-0">
          <div className="min-w-[600px]">{renderVisualContent(true)}</div>
        </div>
      </Modal>
    </div>
  );
}
