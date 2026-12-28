// Pure layout helpers for the A03 system diagram. No React or store imports so they can be unit tested directly.

export interface SlotRowPlacement {
  /** Vertical centre of the row, relative to the section top. */
  y: number
  height: number
}

interface PlaceOptions {
  /** Preferred (maximum) row height. */
  maxHeight: number
  /** Smallest row height that still reads clearly. */
  minHeight: number
  /** Minimum gap between neighbouring rows. */
  gap: number
}

/**
 * Aligns right-hand component rows to the endpoint of each harness lead.
 * Rows that share one lead are centred on it as a pair. Rows whose leads are close together shrink
 * (never below `minHeight`) so the gap between neighbours stays at least `gap` where possible.
 */
export function placeSlotRows(endpointYs: readonly number[], { maxHeight, minHeight, gap }: PlaceOptions): SlotRowPlacement[] {
  const count = endpointYs.length
  if (count === 0) return []

  const centres = endpointYs.slice()
  // Slots that share one lead sit side by side, centred on it.
  let start = 0
  while (start < count) {
    let end = start
    while (end + 1 < count && Math.abs(endpointYs[end + 1] - endpointYs[start]) < 0.5) end += 1
    const groupSize = end - start + 1
    if (groupSize > 1) {
      const pitch = maxHeight + gap
      for (let i = 0; i < groupSize; i += 1) centres[start + i] = endpointYs[start] + (i - (groupSize - 1) / 2) * pitch
    }
    start = end + 1
  }

  const heights = centres.map((centre, index) => {
    const before = index > 0 ? centre - centres[index - 1] - gap : Infinity
    const after = index < count - 1 ? centres[index + 1] - centre - gap : Infinity
    return Math.max(minHeight, Math.min(maxHeight, before, after))
  })

  // Final pass: push rows down if a minimum height still leaves them closer than the gap.
  const placed: SlotRowPlacement[] = []
  centres.forEach((centre, index) => {
    const height = heights[index]
    const previous = placed[index - 1]
    const minCentre = previous ? previous.y + previous.height / 2 + gap + height / 2 : -Infinity
    placed.push({ y: Math.max(centre, minCentre), height })
  })
  return placed
}

const alphanumeric = (value: string) => value.replace(/[^A-Za-z0-9]/g, "").toUpperCase()

/**
 * Diagram number for the A03 sheet.
 * Reuses a saved number when one exists. Otherwise it is derived from the real motor model, the project's
 * unique reference and the drawing revision, so it never changes between renders. Unsaved projects show Draft.
 */
export function buildDiagramNumber(input: { motorModel: string | null | undefined; referenceNumber: string | null | undefined; savedNumber?: string | null; revision?: string }): string {
  const saved = input.savedNumber?.trim()
  if (saved) return saved
  const reference = input.referenceNumber ? alphanumeric(input.referenceNumber.replace(/^ANA-?/i, "")) : ""
  if (!reference) return "Draft"
  const motor = alphanumeric(input.motorModel ?? "") || "MOTOR"
  return `AN-${motor}-${reference}-${input.revision ?? "A03"}`
}

export const MIN_SCALE = 0.2
export const MAX_SCALE = 3

export const clampScale = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale))

/** Scale at which the sheet spans the available width after padding on both sides. */
export function fitWidthScale(availableWidth: number, sheetWidth: number, padding: number) {
  const usable = availableWidth - padding * 2
  return usable > 0 && sheetWidth > 0 ? usable / sheetWidth : 1
}

/** Scale at which the whole sheet (header through the last harness) fits the available box after padding. */
export function wholeSheetScale(availableWidth: number, availableHeight: number, sheetWidth: number, sheetHeight: number, padding: number) {
  const usableWidth = availableWidth - padding * 2
  const usableHeight = availableHeight - padding * 2
  if (usableWidth <= 0 || usableHeight <= 0 || sheetWidth <= 0 || sheetHeight <= 0) return 1
  return Math.min(usableWidth / sheetWidth, usableHeight / sheetHeight)
}

/** Stable filename for the diagram PDF; the diagram number doubles as the identifier. */
export function diagramPdfFileName(diagramNumber: string, projectName: string) {
  if (diagramNumber && diagramNumber !== "Draft") return `${diagramNumber}.pdf`
  const slug = projectName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
  return slug ? `ananda-${slug}-system-diagram-draft.pdf` : "ananda-system-diagram-draft.pdf"
}
