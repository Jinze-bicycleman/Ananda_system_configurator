"use client"

import type { CSSProperties } from "react"
import { ChevronDown, X } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useBikeOverview } from "@/lib/bike-overview/use-bike-overview"
import { CONFIG_BOX, LEFT_COLUMN_WIDTH, MOTOR_IMAGE_BOX, SECTION_WIDTH, SHEET_HEADER_HEIGHT, SHEET_WIDTH, SLOT_HEIGHT, SLOT_LEFT, SLOT_WIDTH, SOCKET_BADGES, SOCKET_IMAGE, SOCKET_LEADERS, SVG_LEFT, SVG_TOP, type A03Section, type A03Sheet, type A03Slot, type LeaderDirection } from "@/lib/ananda-a03-sheet"
import { HarnessSectionLengthEditor } from "./harness-section-length-editor"

// Exact Figma values for frame "Step 06 / M7000 system diagram · A03".
const INK = "#142e26"
const GREEN = "#007c43"
const MUTED = "#536c62"
const LINE = "#d6e4dc"
const WARNING_BG = "#fcece9"
const WARNING_TEXT = "#a33225"
const MARK_RED = "#bc3628"

const PROFILE_KEYS: Record<string, string> = { hmi: "hmi", speedSensor: "sensor", power: "power" }

/** A 3px leader line ending in a small arrowhead, as drawn under "Motor sockets". */
function Leader({ color, direction, x, y, length }: { color: string; direction: LeaderDirection; x: number; y: number; length: number }) {
  const horizontal = direction === "left" || direction === "right"
  const head = 5
  const line: CSSProperties = horizontal
    ? { left: x, top: y - 1.5, width: length, height: 3 }
    : { left: x - 1.5, top: y, width: 3, height: length }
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

function MotorColumn({ sheet }: { sheet: A03Sheet }) {
  return (
    <div className="relative shrink-0 border-r" style={{ width: LEFT_COLUMN_WIDTH, borderColor: LINE }}>
      <p className="absolute text-[21px] font-bold leading-6" style={{ left: 30, top: 11, color: INK }}>{sheet.motorModel}</p>
      {sheet.motorImageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={sheet.motorImageUrl} alt={`${sheet.motorModel} motor drawing`} crossOrigin="anonymous" className="absolute object-contain" style={MOTOR_IMAGE_BOX} />
      )}
      <p className="absolute text-[17px] font-semibold leading-5" style={{ left: 30, top: 244, color: INK }}>Motor sockets</p>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={SOCKET_IMAGE.src} alt="Motor sockets P1 to P5" className="absolute" style={{ left: SOCKET_IMAGE.left, top: SOCKET_IMAGE.top, width: SOCKET_IMAGE.width, height: SOCKET_IMAGE.height }} />
      {SOCKET_LEADERS.map(leader => <Leader key={`${leader.x}-${leader.y}`} {...leader} />)}
      {SOCKET_BADGES.map(badge => (
        <span key={badge.port} className="absolute flex h-[26px] w-9 items-center justify-center rounded text-[13px] font-bold text-white" style={{ left: badge.left, top: badge.top, backgroundColor: badge.color }}>{badge.port}</span>
      ))}

      <div className="absolute" style={CONFIG_BOX}>
        <p className="text-xs font-bold uppercase leading-4 tracking-wide" style={{ color: GREEN }}>Configuration</p>
        <h2 className="mt-1 text-[26px] font-bold leading-8" style={{ color: INK }}>{sheet.projectName}</h2>
        <dl className="mt-[22px] flex flex-col gap-[3px]">
          {sheet.specs.map(spec => (
            <div key={spec.label} className="flex h-9 items-center justify-between gap-3 text-[15px]">
              <dt style={{ color: MUTED }}>{spec.label}</dt>
              <dd className="min-w-0 truncate text-right font-semibold" style={{ color: INK }}>{spec.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}

function SlotRow({ slot }: { slot: A03Slot }) {
  const filled = slot.model !== null
  return (
    <div data-harness-component-for={slot.id} aria-label={`${slot.label}: ${slot.model ?? "empty"}`} tabIndex={0}
      className="absolute flex items-center justify-between gap-3 rounded-md border px-4 text-[15px] outline-offset-2 focus-visible:outline-2 focus-visible:outline-green-800"
      style={{ left: SLOT_LEFT, top: slot.y - SLOT_HEIGHT / 2, width: SLOT_WIDTH, height: SLOT_HEIGHT, backgroundColor: filled ? "#eff9f2" : "#f8faf9", borderColor: filled ? "#bde0c9" : LINE }}>
      <span className="shrink-0 whitespace-nowrap" style={{ color: INK }}>{slot.label}</span>
      {slot.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={slot.imageUrl} alt="" crossOrigin="anonymous" className="h-10 min-w-0 flex-1 object-contain" />
      )}
      <span className={`min-w-0 truncate text-right ${filled ? "font-bold" : ""}`} style={{ color: filled ? GREEN : WARNING_TEXT }}>{slot.model ?? slot.emptyText}</span>
    </div>
  )
}

function LengthPill({ section, thumbnail, cable }: { section: A03Section; thumbnail: boolean; cable: ReturnType<typeof useBikeOverview>["cables"][number] | null }) {
  const label = `${section.cable.lengthMm ?? section.cable.defaultLengthMm} mm`
  const className = "inline-flex h-[30px] items-center gap-2 whitespace-nowrap rounded-md px-3.5 text-base font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-800"
  const style = { backgroundColor: GREEN }
  return (
    <div data-harness-length-for={section.cable.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: section.pill.x, top: section.pill.y }}>
      {thumbnail ? (
        <span className={className} style={style}>{label}<ChevronDown className="size-3.5" aria-hidden="true" /></span>
      ) : (
        <Popover>
          <PopoverTrigger asChild>
            <button type="button" aria-label={`Edit ${section.cable.label} length: ${label}`} className={className} style={style}>
              {label}
              <ChevronDown className="size-3.5" aria-hidden="true" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="center" collisionPadding={16} className="max-h-[80vh] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto p-0">
            <HarnessSectionLengthEditor section={section.cable} cable={cable} presetsMm={section.presetsMm} />
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}

function HarnessSection({ section, thumbnail, last, cable }: { section: A03Section; thumbnail: boolean; last: boolean; cable: Parameters<typeof LengthPill>[0]["cable"] }) {
  return (
    <section aria-label={`${section.port} ${section.title}`} className="relative" style={{ width: SECTION_WIDTH, height: section.height, borderBottom: last ? undefined : `1px solid ${LINE}` }}>
      <span className="absolute flex h-[30px] w-[42px] items-center justify-center rounded-md text-[15px] font-bold text-white" style={{ left: 24, top: 18, backgroundColor: section.color }}>{section.port}</span>
      <h3 className="absolute text-xl font-semibold leading-[30px]" style={{ left: 78, top: 18, color: INK }}>{section.title}</h3>
      {section.cableNotIncluded && (
        <span className="absolute flex h-[30px] items-center rounded-md px-3.5 text-sm font-bold" style={{ right: SECTION_WIDTH - 454, top: 18, backgroundColor: WARNING_BG, color: WARNING_TEXT }}>Cable not included</span>
      )}
      <span className="absolute text-sm font-bold uppercase leading-[30px] tracking-wider" style={{ right: SECTION_WIDTH - 535, top: 18, color: MUTED }}>{section.pin} PIN</span>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={section.svgDataUrl} alt={`${section.title} harness drawing, ${section.pin} pin`} className="absolute" style={{ left: SVG_LEFT, top: SVG_TOP, width: section.svgWidth, height: section.svgHeight }} />
      {section.slots.map(slot => slot.mark && (
        <span key={slot.id} aria-hidden="true" className="absolute flex size-[22px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-white ring-2 ring-white" style={{ left: slot.mark.x, top: slot.mark.y, backgroundColor: MARK_RED }}>
          <X className="size-3.5" strokeWidth={3.5} />
        </span>
      ))}
      <LengthPill section={section} thumbnail={thumbnail} cable={cable} />
      {section.slots.map(slot => <SlotRow key={slot.id} slot={slot} />)}
    </section>
  )
}

/** The A03 system diagram laid out at the Figma frame width (1320px) and scaled to `widthPx`. */
export function A03Sheet({ sheet, widthPx = SHEET_WIDTH, thumbnail = false }: { sheet: A03Sheet; widthPx?: number; thumbnail?: boolean }) {
  const { cables } = useBikeOverview()
  const profileCable = (sectionId: string) => cables.find(cable => cable.key === PROFILE_KEYS[sectionId]) ?? null
  return (
    <div style={{ width: widthPx }} className="overflow-hidden bg-white">
      <div className="font-sans" style={{ width: SHEET_WIDTH, zoom: widthPx / SHEET_WIDTH }}>
        <header className="relative" style={{ height: SHEET_HEADER_HEIGHT, borderBottom: `3px solid ${GREEN}` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/system-diagrams/a03/logo.png" alt="Ananda eDrive ALL" className="absolute" style={{ left: 28, top: 20, width: 198, height: 51 }} />
          <h1 className="absolute inset-x-0 top-8 text-center text-[30px] font-bold leading-9" style={{ color: INK }}>System diagram</h1>
        </header>
        <div className="flex" style={{ minHeight: sheet.totalHeight - SHEET_HEADER_HEIGHT }}>
          <MotorColumn sheet={sheet} />
          <div className="flex flex-col">
            {sheet.sections.map((section, index) => (
              <HarnessSection key={section.port} section={section} thumbnail={thumbnail} last={index === sheet.sections.length - 1} cable={profileCable(section.cable.id)} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
