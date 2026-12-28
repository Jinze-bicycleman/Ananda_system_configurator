"use client"

import type { CSSProperties } from "react"
import { X } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useBikeOverview } from "@/lib/bike-overview/use-bike-overview"
import { useT } from "@/lib/i18n/provider"
import { CONFIG_BOX, LEFT_COLUMN_WIDTH, MOTOR_IMAGE_BOX, PILL_HEIGHT, SECTION_WIDTH, SHEET_HEADER_HEIGHT, SHEET_WIDTH, SLOT_LEFT, SLOT_WIDTH, SOCKET_BADGES, SOCKET_IMAGE, SOCKET_LEADERS, SVG_LEFT, SVG_TOP, type A03Section, type A03Sheet, type A03Slot, type LeaderDirection } from "@/lib/ananda-a03-sheet"
import { HarnessSectionLengthEditor } from "./harness-section-length-editor"

// Exact Figma values for the approved A03 frame.
const INK = "#142e26"
const GREEN = "#007c43"
const GREEN_HOVER = "#005f33"
const MUTED = "#536c62"
const LINE = "#d6e4dc"
const WARNING_BG = "#fcece9"
const WARNING_TEXT = "#a33225"
const MARK_RED = "#bc3628"

const PROFILE_KEYS: Record<string, string> = { hmi: "hmi", speedSensor: "sensor", power: "power" }

type ResolvedCableOrNull = ReturnType<typeof useBikeOverview>["cables"][number] | null

/** How the length selectors behave: editable, a non-interactive overview, or static (thumbnail / print). */
export type SheetMode = "interactive" | "overview" | "static"

export function useSectionCable() {
  const { cables } = useBikeOverview()
  return (sectionId: string): ResolvedCableOrNull => cables.find(cable => cable.key === PROFILE_KEYS[sectionId]) ?? null
}

/** A thin leader line ending in a small arrowhead, as drawn under "Motor sockets". */
function Leader({ color, direction, x, y, length }: { color: string; direction: LeaderDirection; x: number; y: number; length: number }) {
  const horizontal = direction === "left" || direction === "right"
  const head = 5
  const line: CSSProperties = horizontal
    ? { left: x, top: y - 1, width: length, height: 2 }
    : { left: x - 1, top: y, width: 2, height: length }
  const tip: CSSProperties = {
    right: { left: x + length - 1, top: y - head, borderLeft: `${head + 2}px solid ${color}`, borderTop: `${head}px solid transparent`, borderBottom: `${head}px solid transparent` },
    left: { left: x - head - 1, top: y - head, borderRight: `${head + 2}px solid ${color}`, borderTop: `${head}px solid transparent`, borderBottom: `${head}px solid transparent` },
    down: { left: x - head, top: y + length - 1, borderTop: `${head + 2}px solid ${color}`, borderLeft: `${head}px solid transparent`, borderRight: `${head}px solid transparent` },
    up: { left: x - head, top: y - head - 1, borderBottom: `${head + 2}px solid ${color}`, borderLeft: `${head}px solid transparent`, borderRight: `${head}px solid transparent` },
  }[direction]
  return (
    <>
      <span aria-hidden="true" className="absolute" style={{ ...line, backgroundColor: color }} />
      <span aria-hidden="true" className="absolute h-0 w-0" style={tip} />
    </>
  )
}

export function SpecList({ sheet, className }: { sheet: A03Sheet; className?: string }) {
  const t = useT()
  return (
    <dl className={className}>
      {sheet.specs.map(spec => (
        <div key={spec.label} className="flex h-10 items-center justify-between gap-3 border-b text-[15px]" style={{ borderColor: LINE }}>
          <dt style={{ color: MUTED }}>{t(spec.label)}</dt>
          <dd className="min-w-0 truncate text-right font-semibold" style={{ color: INK }}>{spec.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function MotorColumn({ sheet }: { sheet: A03Sheet }) {
  const t = useT()
  return (
    <div className="relative shrink-0 border-r" style={{ width: LEFT_COLUMN_WIDTH, borderColor: LINE }}>
      <p className="absolute text-[21px] font-bold leading-6" style={{ left: 30, top: 11, color: INK }}>{sheet.motorModel}</p>
      {sheet.motorImageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={sheet.motorImageUrl} alt={`${sheet.motorModel} motor drawing`} crossOrigin="anonymous" className="absolute object-contain" style={MOTOR_IMAGE_BOX} />
      )}
      <p className="absolute text-[17px] font-semibold leading-5" style={{ left: 30, top: 244, color: INK }}>{t("Motor sockets")}</p>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={SOCKET_IMAGE.src} alt="Motor sockets P1 to P5" className="absolute" style={{ left: SOCKET_IMAGE.left, top: SOCKET_IMAGE.top, width: SOCKET_IMAGE.width, height: SOCKET_IMAGE.height }} />
      {SOCKET_LEADERS.map(leader => <Leader key={`${leader.x}-${leader.y}`} {...leader} />)}
      {SOCKET_BADGES.map(badge => (
        <span key={badge.port} className="absolute flex h-[26px] w-9 items-center justify-center rounded text-[13px] font-bold" style={{ left: badge.left, top: badge.top, backgroundColor: badge.background, color: badge.color }}>{badge.port}</span>
      ))}

      <div className="absolute" style={CONFIG_BOX}>
        <h2 className="text-[26px] font-bold leading-8" style={{ color: GREEN }}>{sheet.projectName}</h2>
        <SpecList sheet={sheet} className="mt-3" />
      </div>
    </div>
  )
}

function SlotRow({ slot, style }: { slot: A03Slot; style?: CSSProperties }) {
  const t = useT()
  const filled = slot.model !== null
  return (
    <div data-harness-component-for={slot.id} role="group" aria-label={`${slot.label}: ${slot.model ?? "empty"}`}
      className="flex items-center justify-between gap-3 rounded-md border px-4 text-[15px]"
      style={{ minHeight: slot.height, backgroundColor: filled ? "#eff9f2" : "#f8faf9", borderColor: filled ? "#bde0c9" : LINE, ...style }}>
      <span className="shrink-0 whitespace-nowrap" style={{ color: INK }}>{t(slot.label)}</span>
      {slot.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={slot.imageUrl} alt="" crossOrigin="anonymous" className="min-w-0 flex-1 object-contain" style={{ height: Math.min(40, slot.height - 8) }} />
      )}
      <span className={`min-w-0 truncate text-right ${filled ? "font-bold" : ""}`} style={{ color: filled ? GREEN : WARNING_TEXT }}>{slot.model ?? t(slot.emptyText)}</span>
    </div>
  )
}

const selectorClass = "inline-flex items-center justify-center whitespace-nowrap rounded-lg bg-[#007c43] text-[17px] font-bold text-white shadow-none transition-colors hover:bg-[#005f33] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#142e26]"

function LengthSelectorFace({ label }: { label: string }) {
  return (
    <>
      <span className="px-1 tabular-nums">{label}</span>
      <span aria-hidden="true" className="mx-3 h-5 w-px bg-white/50 print:hidden" />
      <svg aria-hidden="true" viewBox="0 0 16 10" className="h-3 w-4 print:hidden" fill="#fff"><path d="M0 0h16L8 10z" /></svg>
    </>
  )
}

/** Flat green length selector. Opens the existing cable editor in a popover when the sheet is interactive. */
export function LengthSelector({ section, cable, mode }: { section: A03Section; cable: ResolvedCableOrNull; mode: SheetMode }) {
  const t = useT()
  const label = `${section.cable.lengthMm ?? section.cable.defaultLengthMm} mm`
  const style = { height: PILL_HEIGHT, minWidth: 148, paddingInline: 16, backgroundColor: undefined }
  if (mode !== "interactive") return <span className={selectorClass} style={{ ...style, backgroundColor: GREEN }}><LengthSelectorFace label={label} /></span>
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label={`${t("Edit")} ${section.cable.label} ${t("length")}: ${label}`} className={`${selectorClass} print:pointer-events-none`} style={style}>
          <LengthSelectorFace label={label} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="center" collisionPadding={16} className="max-h-[80dvh] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto p-0 print:hidden">
        <HarnessSectionLengthEditor section={section.cable} cable={cable} presetsMm={section.presetsMm} />
      </PopoverContent>
    </Popover>
  )
}

function RedMark({ style }: { style: CSSProperties }) {
  return (
    <span aria-hidden="true" className="absolute flex size-[26px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-white ring-2 ring-white" style={{ ...style, backgroundColor: MARK_RED }}>
      <X className="size-4" strokeWidth={3.5} />
    </span>
  )
}

function SectionHeading({ section, className }: { section: A03Section; className?: string }) {
  const t = useT()
  return (
    <div className={`flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 ${className ?? ""}`}>
      <span className="flex h-[30px] w-[42px] shrink-0 items-center justify-center rounded-md text-[15px] font-bold" style={{ backgroundColor: section.labelBackground, color: section.color }}>{section.port}</span>
      <h3 className="min-w-0 text-xl font-semibold leading-[30px]" style={{ color: INK }}>{t(section.title)}</h3>
      <span className="text-sm font-bold uppercase leading-[30px] tracking-wider" style={{ color: MUTED }}>{section.pin} {t("PIN")}</span>
      {section.cableNotIncluded && (
        <span className="flex h-[30px] items-center rounded-md px-3.5 text-sm font-bold" style={{ backgroundColor: WARNING_BG, color: WARNING_TEXT }}>{t("Cable not included")}</span>
      )}
    </div>
  )
}

function HarnessSection({ section, mode, last, cable, onOpen }: { section: A03Section; mode: SheetMode; last: boolean; cable: ResolvedCableOrNull; onOpen?: (port: string) => void }) {
  const t = useT()
  return (
    <section data-a03-port={section.port} aria-label={`${section.port} ${section.title}`} className="relative" style={{ width: SECTION_WIDTH, height: section.height, borderBottom: last ? undefined : `1px solid ${LINE}` }}>
      <SectionHeading section={section} className="absolute" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={section.svgDataUrl} alt={`${section.title} harness drawing, ${section.pin} pin`} className="absolute" style={{ left: SVG_LEFT, top: SVG_TOP, width: section.svgWidth, height: section.svgHeight }} />
      {section.slots.map(slot => slot.mark && <RedMark key={slot.id} style={{ left: slot.mark.x, top: slot.mark.y }} />)}
      <div data-harness-length-for={section.cable.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: section.pill.x, top: section.pill.y }}>
        <LengthSelector section={section} cable={cable} mode={mode} />
      </div>
      {section.slots.map(slot => <SlotRow key={slot.id} slot={slot} style={{ position: "absolute", left: SLOT_LEFT, top: slot.y - slot.height / 2, width: SLOT_WIDTH, height: slot.height }} />)}
      {mode === "overview" && (
        <button type="button" aria-label={`${t("Open")} ${section.port} ${t(section.title)}`} onClick={() => onOpen?.(section.port)}
          className="absolute inset-0 cursor-zoom-in bg-transparent transition-colors hover:bg-[#007c43]/5 focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-[#142e26]" />
      )}
    </section>
  )
}

function SheetHeader({ sheet }: { sheet: A03Sheet }) {
  const t = useT()
  return (
    <header className="relative" style={{ height: SHEET_HEADER_HEIGHT, borderBottom: `3px solid ${GREEN}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/system-diagrams/a03/logo.png" alt="Ananda eDrive ALL" className="absolute" style={{ left: 28, top: 20, width: 198, height: 51 }} />
      <h1 className="absolute inset-x-0 top-8 text-center text-[30px] font-bold leading-9" style={{ color: INK }}>{t("System diagram")}</h1>
      <div className="absolute text-right" style={{ right: 28, top: 22 }}>
        <p className="text-xs font-bold uppercase leading-4 tracking-wider" style={{ color: MUTED }}>{t("Diagram no.")}</p>
        <p className="mt-0.5 text-xl font-bold leading-6 tabular-nums" style={{ color: INK }}>{sheet.diagramNumber === "Draft" ? t("Draft") : sheet.diagramNumber}</p>
      </div>
    </header>
  )
}

/** The A03 sheet at its natural Figma width (1320px). Scale it with a wrapper; it never sizes itself. */
export function A03Sheet({ sheet, mode = "interactive", onOpenSection }: { sheet: A03Sheet; mode?: SheetMode; onOpenSection?: (port: string) => void }) {
  const cableFor = useSectionCable()
  return (
    <div data-a03-sheet className="bg-white font-sans" style={{ width: SHEET_WIDTH }}>
      <SheetHeader sheet={sheet} />
      <div className="flex" style={{ minHeight: sheet.totalHeight - SHEET_HEADER_HEIGHT }}>
        <MotorColumn sheet={sheet} />
        <div className="flex flex-col">
          {sheet.sections.map((section, index) => (
            <HarnessSection key={section.port} section={section} mode={mode} last={index === sheet.sections.length - 1} cable={cableFor(section.cable.id)} onOpen={onOpenSection} />
          ))}
        </div>
      </div>
    </div>
  )
}

/** Narrow-screen reflow: one readable harness at a time, drawing proportions preserved, motor specs collapsible. */
export function A03Stack({ sheet }: { sheet: A03Sheet }) {
  const t = useT()
  const cableFor = useSectionCable()
  return (
    <div data-a03-stack className="w-full bg-white font-sans">
      <header className="flex flex-col gap-3 border-b-[3px] px-4 py-4" style={{ borderColor: GREEN }}>
        <div className="flex items-start justify-between gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/system-diagrams/a03/logo.png" alt="Ananda eDrive ALL" className="h-10 w-auto" />
          <div className="text-right">
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: MUTED }}>{t("Diagram no.")}</p>
            <p className="text-base font-bold tabular-nums" style={{ color: INK }}>{sheet.diagramNumber === "Draft" ? t("Draft") : sheet.diagramNumber}</p>
          </div>
        </div>
        <h1 className="text-center text-2xl font-bold" style={{ color: INK }}>{t("System diagram")}</h1>
      </header>

      <details className="group border-b px-4 py-3" style={{ borderColor: LINE }}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#142e26]">
          <span className="flex min-w-0 flex-col">
            <span className="text-lg font-bold" style={{ color: INK }}>{sheet.motorModel}</span>
            <span className="truncate text-sm font-semibold" style={{ color: GREEN }}>{sheet.projectName}</span>
          </span>
          <span className="text-sm font-semibold underline" style={{ color: MUTED }}>
            <span className="group-open:hidden">{t("Show specifications")}</span>
            <span className="hidden group-open:inline">{t("Hide specifications")}</span>
          </span>
        </summary>
        <div className="mt-3 flex flex-col gap-4">
          {sheet.motorImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={sheet.motorImageUrl} alt={`${sheet.motorModel} motor drawing`} crossOrigin="anonymous" className="mx-auto h-40 w-auto max-w-full object-contain" />
          )}
          <SpecList sheet={sheet} />
        </div>
      </details>

      {sheet.sections.map(section => {
        const percentX = (value: number) => `${((value - SVG_LEFT) / section.svgWidth) * 100}%`
        const percentY = (value: number) => `${((value - SVG_TOP) / section.svgHeight) * 100}%`
        return (
          <section key={section.port} data-a03-port={section.port} aria-label={`${section.port} ${section.title}`} className="flex flex-col gap-4 border-b px-4 py-5" style={{ borderColor: LINE }}>
            <SectionHeading section={section} />
            <div className="relative w-full" style={{ aspectRatio: `${section.svgWidth} / ${section.svgHeight}` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={section.svgDataUrl} alt={`${section.title} harness drawing, ${section.pin} pin`} className="absolute inset-0 h-full w-full" />
              {section.slots.map(slot => slot.mark && <RedMark key={slot.id} style={{ left: percentX(slot.mark.x), top: percentY(slot.mark.y) }} />)}
              <div data-harness-length-for={section.cable.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: percentX(section.pill.x), top: percentY(section.pill.y) }}>
                <LengthSelector section={section} cable={cableFor(section.cable.id)} mode="interactive" />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {section.slots.map(slot => <SlotRow key={slot.id} slot={{ ...slot, height: 44 }} />)}
            </div>
          </section>
        )
      })}
    </div>
  )
}

export { LEFT_COLUMN_WIDTH, GREEN, GREEN_HOVER, INK, LINE, MUTED }
