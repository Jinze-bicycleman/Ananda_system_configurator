"use client"

import { useEffect, useState } from "react"
import { Check, Download, Maximize2, MoveHorizontal, Scan, ZoomIn, ZoomOut } from "lucide-react"
import { useReportData } from "@/lib/ananda-report"
import { SHEET_WIDTH, useA03Sheet } from "@/lib/ananda-a03-sheet"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { A03Sheet } from "./a03-sheet"

/** The A03 system diagram. `fitWidthPx` renders it at that pixel width; `thumbnail` makes it a non-interactive preview. */
export function HarnessDrawing({ fitWidthPx, thumbnail = false }: { fitWidthPx?: number; thumbnail?: boolean }) {
  const { sheet } = useA03Sheet()
  const fit = fitWidthPx !== undefined
  return (
    <div className={thumbnail ? "pointer-events-none mx-auto w-fit select-none" : fit ? "mx-auto w-fit" : "overflow-x-auto border border-border"}
      {...(thumbnail ? { "aria-hidden": true } : { tabIndex: fit ? undefined : 0, role: "region", "aria-label": `${fit ? "Full size" : "Scrollable"} ${sheet.motorModel} system diagram` })}>
      <A03Sheet sheet={sheet} widthPx={fitWidthPx ?? SHEET_WIDTH} thumbnail={thumbnail} />
    </div>
  )
}

export function DiagramPdfButton({ className }: { className?: string }) {
  const { sheet } = useA03Sheet()
  const [busy, setBusy] = useState(false)

  const download = async () => {
    setBusy(true)
    try {
      const { generateDiagramPdf } = await import("@/lib/ananda-diagram-pdf")
      const safeName = sheet.projectName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
      await generateDiagramPdf({
        fileName: safeName ? `ananda-${safeName}-system-diagram.pdf` : "ananda-system-diagram.pdf",
        sheet,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button type="button" variant="outline" size="lg" className={className} disabled={busy} onClick={download}>
      <Download className="size-5" aria-hidden="true" />
      {busy ? "Preparing system diagram PDF..." : "Download system diagram PDF"}
    </Button>
  )
}

const MIN_SCALE = 0.25
const MAX_SCALE = 3
const ZOOM_STEP = 1.25
const VIEW_PADDING = 32

/** Zoomable full size view. Scale 1 means the sheet spans the full viewer width; `null` fits the whole sheet on screen. */
function FullSizeViewer() {
  const { sheet } = useA03Sheet()
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [scale, setScale] = useState<number | null>(1)

  useEffect(() => {
    if (!viewport) return
    const measure = () => setSize({ width: viewport.clientWidth, height: viewport.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [viewport])

  const sheetRatio = SHEET_WIDTH / sheet.totalHeight
  const fitWidth = Math.max(size.width - VIEW_PADDING, 0)
  const fitPage = Math.min(fitWidth, Math.max(size.height - VIEW_PADDING, 0) * sheetRatio)
  const effectiveScale = scale ?? (fitWidth > 0 ? fitPage / fitWidth : 1)
  const zoomBy = (factor: number) => setScale(Math.min(MAX_SCALE, Math.max(MIN_SCALE, effectiveScale * factor)))

  return (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-2" role="toolbar" aria-label="Zoom controls">
        <Button type="button" variant="outline" size="icon" aria-label="Zoom out" disabled={effectiveScale <= MIN_SCALE} onClick={() => zoomBy(1 / ZOOM_STEP)}>
          <ZoomOut className="size-4" aria-hidden="true" />
        </Button>
        <span className="min-w-14 text-center text-sm tabular-nums" aria-live="polite">{Math.round(effectiveScale * 100)}%</span>
        <Button type="button" variant="outline" size="icon" aria-label="Zoom in" disabled={effectiveScale >= MAX_SCALE} onClick={() => zoomBy(ZOOM_STEP)}>
          <ZoomIn className="size-4" aria-hidden="true" />
        </Button>
        <Button type="button" variant="outline" size="sm" className="ml-2 gap-2" onClick={() => setScale(null)}>
          <Scan className="size-4" aria-hidden="true" />
          Fit to screen
        </Button>
        <Button type="button" variant="ghost" size="sm" className="gap-2" onClick={() => setScale(1)}>
          <MoveHorizontal className="size-4" aria-hidden="true" />
          Fit to width
        </Button>
      </div>
      <div ref={setViewport} className="min-h-0 flex-1 overflow-auto bg-muted/40 p-4">
        {fitWidth > 0 && <HarnessDrawing fitWidthPx={Math.round(fitWidth * effectiveScale)} />}
      </div>
    </>
  )
}

const THUMBNAIL_WIDTH_PX = 360

export function Series7000HarnessMap() {
  const [fullOpen, setFullOpen] = useState(false)
  const { motor } = useReportData()
  const diagramTitle = `${motor?.model ?? "7000 series"} system diagram`
  return (
    <section aria-label={diagramTitle} className="space-y-3">
      <div className="flex flex-col items-center gap-4">
        <div className="space-y-1 text-center">
          <h3 className="text-base font-semibold">{diagramTitle}</h3>
          <p className="text-sm text-muted-foreground">Click the preview to open the full diagram, then select a length above any cable section to edit it. Cable specifications are saved separately from component selections.</p>
        </div>
        <Dialog open={fullOpen} onOpenChange={setFullOpen}>
          <DialogTrigger asChild>
            <button type="button" aria-label={`Open ${diagramTitle}`}
              className="group relative mx-auto shrink-0 cursor-zoom-in overflow-hidden border border-border bg-white shadow-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-green-800">
              <HarnessDrawing fitWidthPx={THUMBNAIL_WIDTH_PX} thumbnail />
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-green-900/75 p-4 text-center text-base font-bold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <Maximize2 className="size-6" aria-hidden="true" />
                Click to check in full size
              </span>
            </button>
          </DialogTrigger>
          <DialogContent showCloseButton={false} className="top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 sm:max-w-none">
            <div className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border px-4 pr-16">
              <DialogTitle className="text-base font-semibold">{diagramTitle}</DialogTitle>
              <DiagramPdfButton className="ml-auto h-11 gap-2 px-5 text-base font-semibold" />
              <DialogClose asChild>
                <Button type="button" size="lg" className="h-11 gap-2 bg-green-700 px-6 text-base font-bold text-white hover:bg-green-800">
                  <Check className="size-5" aria-hidden="true" />
                  Complete and close
                </Button>
              </DialogClose>
              <DialogDescription className="sr-only">Full size view of the system diagram. Select a cable length to edit it.</DialogDescription>
            </div>
            <FullSizeViewer />
          </DialogContent>
        </Dialog>
        <DiagramPdfButton className="gap-2" />
      </div>
    </section>
  )
}
