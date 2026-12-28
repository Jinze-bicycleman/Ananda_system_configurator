"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { AlertTriangle, ArrowRight, ChevronLeft, Download, Minus, Plus } from "lucide-react"
import { LanguageSwitch } from "@/components/language-switch"
import { SHEET_WIDTH, useA03Sheet } from "@/lib/ananda-a03-sheet"
import { clampScale, fitWidthScale, wholeSheetScale } from "@/lib/ananda-a03-layout"
import { useT } from "@/lib/i18n/provider"
import { A03Sheet, A03Stack } from "./a03-sheet"
import { ScaledSheet } from "./scaled-sheet"
import { useDiagramPdf } from "./m7200-harness-map"

type View = "fit" | "whole" | "custom"

const VIEW_PADDING = 16
const ZOOM_STEP = 1.25
/** Below this viewport width the diagram reflows into a readable stack instead of a shrunken sheet. */
const STACK_BREAKPOINT = 768

const toolButton = "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-semibold text-graphite transition-colors hover:border-primary/50 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"

export interface A03WorkspaceProps {
  onBack: () => void
  onContinue: () => void
  /** Messages shown above the diagram when the step cannot continue yet. */
  errors?: string[]
}

/**
 * Step 6 workspace for 7000-series motors: one compact toolbar and a scrolling diagram that owns the rest of the
 * viewport. Fit width, whole diagram and zoom only change the view; edits never reset scale or scroll position.
 */
export function A03Workspace({ onBack, onContinue, errors = [] }: A03WorkspaceProps) {
  const t = useT()
  const { sheet } = useA03Sheet()
  const pdf = useDiagramPdf()

  const [viewport, setViewport] = useState<HTMLDivElement | null>(null)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const [sheetHeight, setSheetHeight] = useState(sheet.totalHeight)
  const [view, setView] = useState<View>("fit")
  const [customScale, setCustomScale] = useState(1)
  const pendingPort = useRef<string | null>(null)

  useEffect(() => {
    if (!viewport) return
    const measure = () => setBox({ width: viewport.clientWidth, height: viewport.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [viewport])

  const narrow = box.width > 0 && box.width < STACK_BREAKPOINT
  const stacked = narrow && view === "fit"
  const fitScale = clampScale(fitWidthScale(box.width, SHEET_WIDTH, VIEW_PADDING))
  const wholeScale = clampScale(wholeSheetScale(box.width, box.height, SHEET_WIDTH, sheetHeight, VIEW_PADDING))
  const scale = view === "fit" ? fitScale : view === "whole" ? wholeScale : customScale

  const zoomBy = (factor: number) => {
    if (stacked) {
      // The stacked layout has no scale; zooming out shows the whole sheet, zooming in shows it at actual size.
      if (factor < 1) setView("whole")
      else { setCustomScale(1); setView("custom") }
      return
    }
    setCustomScale(clampScale(scale * factor))
    setView("custom")
  }

  const openSection = useCallback((port: string) => {
    pendingPort.current = port
    setView("fit")
  }, [])

  // After leaving the overview, bring the chosen harness to the top of the readable view.
  useEffect(() => {
    const port = pendingPort.current
    if (!port || view !== "fit" || !viewport) return
    pendingPort.current = null
    const frame = requestAnimationFrame(() => {
      const target = viewport.querySelector<HTMLElement>(`[data-a03-port="${port}"]`)
      if (!target) return
      const offset = target.getBoundingClientRect().top - viewport.getBoundingClientRect().top
      viewport.scrollTo({ top: viewport.scrollTop + offset - VIEW_PADDING, behavior: "smooth" })
    })
    return () => cancelAnimationFrame(frame)
  }, [view, scale, stacked, viewport])

  const percent = stacked ? 100 : Math.round(scale * 100)

  return (
    <div className="flex h-dvh min-h-0 flex-col bg-[#eaefec] print:block print:h-auto print:bg-white" data-a03-workspace>
      <div role="toolbar" aria-label={t("System diagram controls")} className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-card px-4 py-2.5 print:hidden">
        <div className="order-1 flex min-w-0 items-center gap-4">
          <button type="button" onClick={onBack} className={toolButton}>
            <ChevronLeft className="size-4" aria-hidden="true" />
            {t("Accessories")}
          </button>
          <span className="hidden h-8 w-px bg-border sm:block" aria-hidden="true" />
          <div className="min-w-0 leading-tight">
            <p className="text-xs text-muted-foreground">{t("Step {current} of {total}", { current: 6, total: 7 })}</p>
            <p className="max-w-48 truncate text-base font-semibold text-foreground">{sheet.projectName}</p>
          </div>
        </div>

        <div className="order-3 flex w-full flex-wrap items-center justify-center gap-2 lg:order-2 lg:w-auto lg:flex-1">
          <div role="group" aria-label={t("Diagram view")} className="inline-flex rounded-lg bg-secondary p-1">
            {([["fit", "Fit width"], ["whole", "Whole diagram"]] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)}
                className={`h-9 rounded-md px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${view === value ? "bg-card text-primary shadow-sm" : "text-graphite hover:text-primary"}`}>
                {t(label)}
              </button>
            ))}
          </div>
          <button type="button" aria-label={t("Zoom out")} disabled={!stacked && scale <= 0.2} onClick={() => zoomBy(1 / ZOOM_STEP)} className={`${toolButton} w-11 px-0`}>
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <span className="w-14 text-center text-sm font-semibold tabular-nums text-foreground" aria-live="polite">{percent}%</span>
          <button type="button" aria-label={t("Zoom in")} disabled={!stacked && scale >= 3} onClick={() => zoomBy(ZOOM_STEP)} className={`${toolButton} w-11 px-0`}>
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="order-2 ml-auto flex items-center gap-2 lg:order-3">
          <LanguageSwitch className="hidden xl:inline-flex" />
          <button type="button" onClick={pdf.download} disabled={pdf.busy} className={toolButton}>
            <span>{pdf.busy ? t("Preparing…") : t("PDF")}</span>
            <Download className="size-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={onContinue}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            {t("Report")}
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {errors.length > 0 && (
        <div role="alert" className="flex shrink-0 items-start gap-3 border-b border-destructive/40 bg-destructive/5 px-4 py-3 print:hidden">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-destructive">{t("Complete the following before moving to the next stage")}</p>
            <ul className="mt-1 list-disc pl-5 text-sm text-foreground">{errors.map(message => <li key={message}>{t(message)}</li>)}</ul>
          </div>
        </div>
      )}

      <div ref={setViewport} className="min-h-0 flex-1 overflow-auto print:overflow-visible" role="region" aria-label={t("System diagram")} tabIndex={0}>
        <div className="flex min-h-full min-w-full p-4 print:p-0">
          <div className={`m-auto bg-white shadow-sm ${stacked ? "w-full max-w-2xl" : ""}`}>
            {stacked ? (
              <A03Stack sheet={sheet} />
            ) : (
              <ScaledSheet scale={scale} width={SHEET_WIDTH} fallbackHeight={sheet.totalHeight} onHeightChange={setSheetHeight}>
                <A03Sheet sheet={sheet} mode={view === "whole" ? "overview" : "interactive"} onOpenSection={openSection} />
              </ScaledSheet>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
