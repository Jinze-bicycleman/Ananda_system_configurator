"use client"

import { useId, useState } from "react"
import { AlertTriangle } from "lucide-react"
import { useAnandaStore } from "@/lib/ananda-store"
import { cableValue } from "@/lib/cable-connections"
import { describeLengthLimits, formatLengthCm, validateCustomLengthMm } from "@/lib/bike-overview/templates"
import type { ResolvedCable } from "@/lib/bike-overview/use-bike-overview"
import type { HarnessCableSection } from "@/lib/m7200-harness"
import { ExtensionCableControl, useCableCatalog } from "../cable-spec-controls"
import { cn } from "@/lib/utils"

const CUSTOM_OPTION = "custom"
const FALLBACK_LENGTHS_MM = [1000]

/** Length picker shared by every harness cable. Options come from the content manager; cables without published lengths offer 1000 mm. */
export function HarnessSectionLengthEditor({ section, cable, presetsMm }: { section: HarnessCableSection; cable: ResolvedCable | null; presetsMm?: readonly number[] }) {
  const uid = useId()
  const setCableLength = useAnandaStore(state => state.setCableLength)
  const storedMode = useAnandaStore(state => cableValue(state.cableLengthModes, section.connection))
  const { extensionOptions } = useCableCatalog()

  const lengthMm = section.lengthMm ?? section.defaultLengthMm
  const contentManagerLengths = cable?.placement.standardLengthsMm
  const standardOptions = [...(contentManagerLengths?.length ? contentManagerLengths : presetsMm ?? FALLBACK_LENGTHS_MM)].sort((a, b) => a - b)
  const limits = { min: cable?.placement.minLengthMm ?? null, max: cable?.placement.maxLengthMm ?? null }
  const mode = storedMode ?? (standardOptions.includes(lengthMm) ? "standard" : "custom")
  const selectedIsListed = mode === "custom" || standardOptions.includes(lengthMm)

  const [draft, setDraft] = useState(String(lengthMm))
  const draftError = mode === "custom" ? (draft.trim() === "" ? "Enter a length in millimetres." : validateCustomLengthMm(Number(draft), limits)) : null

  const onSelect = (value: string) => {
    if (value === CUSTOM_OPTION) {
      if (mode === "custom") return
      setDraft(String(lengthMm))
      setCableLength(section.connection, lengthMm / 1000, "custom")
      return
    }
    setCableLength(section.connection, Number(value) / 1000, "standard")
  }

  const onDraftChange = (value: string) => {
    setDraft(value)
    const mm = Number(value)
    if (value.trim() !== "" && validateCustomLengthMm(mm, limits) === null) setCableLength(section.connection, mm / 1000, "custom")
  }

  return (
    <section aria-labelledby={`${uid}-title`} className="bg-card p-4 sm:p-5">
      <header className="mb-4 flex items-center gap-3 border-b border-border pb-3">
        <h3 id={`${uid}-title`} className="min-w-0 text-sm font-semibold text-graphite">{section.label}</h3>
        <p className="ml-auto tabular-nums text-lg font-semibold text-graphite">{formatLengthCm(lengthMm)}</p>
      </header>

      <div className="space-y-3">
        <div>
          <label htmlFor={`${uid}-length`} className="mb-1 block text-xs font-semibold text-muted-foreground">Cable length</label>
          <select id={`${uid}-length`} value={mode === "custom" ? CUSTOM_OPTION : String(lengthMm)} onChange={event => onSelect(event.target.value)}
            className="min-h-10 w-full border border-border bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none sm:max-w-xs">
            {!selectedIsListed && <option value={lengthMm}>{formatLengthCm(lengthMm)} ({lengthMm} mm)</option>}
            {standardOptions.map(mm => <option key={mm} value={mm}>{formatLengthCm(mm)} ({mm} mm)</option>)}
            <option value={CUSTOM_OPTION}>Custom length</option>
          </select>
        </div>

        {mode === "custom" && (
          <div>
            <label htmlFor={`${uid}-custom`} className="mb-1 block text-xs font-semibold text-muted-foreground">Custom length (mm)</label>
            <input id={`${uid}-custom`} type="number" inputMode="numeric" min={limits.min ?? 1} max={limits.max ?? undefined} step={1}
              value={draft} onChange={event => onDraftChange(event.target.value)} aria-invalid={draftError !== null} aria-describedby={`${uid}-custom-help`}
              className={cn("min-h-10 w-full border bg-background px-3 text-sm text-foreground focus:outline-none sm:max-w-xs", draftError ? "border-destructive focus:border-destructive" : "border-border focus:border-primary")} />
            <p id={`${uid}-custom-help`} className={cn("mt-1.5 text-xs", draftError ? "text-destructive" : "text-muted-foreground")}>{draftError ?? describeLengthLimits(limits) ?? ""}</p>
            <p className="mt-2 flex items-start gap-1.5 text-xs text-warning">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Custom lengths are outside the standard range. Confirm with the Ananda sales team before ordering.
            </p>
          </div>
        )}

        <div>
          <p className="mb-1 text-xs font-semibold text-muted-foreground">Extension cable (optional)</p>
          <ExtensionCableControl connection={section.connection} extensionOptions={extensionOptions} />
        </div>
      </div>
    </section>
  )
}
