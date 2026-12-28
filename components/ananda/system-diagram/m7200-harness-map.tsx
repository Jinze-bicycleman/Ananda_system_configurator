"use client"

import { useState } from "react"
import { Download } from "lucide-react"
import { SHEET_WIDTH, useA03Sheet } from "@/lib/ananda-a03-sheet"
import { diagramPdfFileName } from "@/lib/ananda-a03-layout"
import { Button } from "@/components/ui/button"
import { A03Sheet } from "./a03-sheet"
import { ScaledSheet } from "./scaled-sheet"

/** Read-only A03 system diagram scaled to `fitWidthPx`. Editing happens in the Step 6 workspace. */
export function HarnessDrawing({ fitWidthPx, thumbnail = false }: { fitWidthPx?: number; thumbnail?: boolean }) {
  const { sheet } = useA03Sheet()
  return (
    <div className={thumbnail ? "pointer-events-none mx-auto w-fit select-none" : "mx-auto w-fit"} {...(thumbnail ? { "aria-hidden": true } : { role: "region", "aria-label": `${sheet.motorModel} system diagram` })}>
      <ScaledSheet scale={fitWidthPx ? fitWidthPx / SHEET_WIDTH : 1} width={SHEET_WIDTH} fallbackHeight={sheet.totalHeight}>
        <A03Sheet sheet={sheet} mode="static" />
      </ScaledSheet>
    </div>
  )
}

/** Generates the A03 PDF. Shared by the Step 6 toolbar and Step 7. */
export function useDiagramPdf() {
  const { sheet } = useA03Sheet()
  const [busy, setBusy] = useState(false)
  const download = async () => {
    setBusy(true)
    try {
      const { generateDiagramPdf } = await import("@/lib/ananda-diagram-pdf")
      await generateDiagramPdf({ fileName: diagramPdfFileName(sheet.diagramNumber, sheet.projectName), sheet })
    } finally {
      setBusy(false)
    }
  }
  return { busy, download }
}

export function DiagramPdfButton({ className }: { className?: string }) {
  const { busy, download } = useDiagramPdf()
  return (
    <Button type="button" variant="outline" size="lg" className={className} disabled={busy} onClick={download}>
      <Download className="size-5" aria-hidden="true" />
      {busy ? "Preparing system diagram PDF..." : "Download system diagram PDF"}
    </Button>
  )
}
