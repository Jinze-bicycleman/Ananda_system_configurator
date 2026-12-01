"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2, Save } from "lucide-react"
import { saveCableRouteAction } from "@/app/admin/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export type CableRouteRow = {
  id: string
  cable_key: string
  title: string
  from_label: string
  to_label: string
  default_length_mm: number
  min_length_mm: number | null
  max_length_mm: number | null
  is_active: boolean
  lengths: number[]
}

function parseLengths(text: string): number[] {
  return text
    .split(/[\s,;]+/)
    .filter((part) => part !== "")
    .map(Number)
}

function parseOptional(text: string): number | null {
  return text.trim() === "" ? null : Number(text)
}

function CableRouteCard({ route }: { route: CableRouteRow }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const initial = {
    lengths: route.lengths.join(", "),
    nominal: String(route.default_length_mm),
    min: route.min_length_mm == null ? "" : String(route.min_length_mm),
    max: route.max_length_mm == null ? "" : String(route.max_length_mm),
    active: route.is_active,
  }
  const [lengths, setLengths] = useState(initial.lengths)
  const [nominal, setNominal] = useState(initial.nominal)
  const [min, setMin] = useState(initial.min)
  const [max, setMax] = useState(initial.max)
  const [active, setActive] = useState(initial.active)
  const [saved, setSaved] = useState(initial)
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null)

  const current = { lengths, nominal, min, max, active }
  const dirty = JSON.stringify(current) !== JSON.stringify(saved)
  const id = `cable-${route.id}`

  function touch<T>(setter: (value: T) => void) {
    return (value: T) => {
      setStatus(null)
      setter(value)
    }
  }

  function save() {
    startTransition(async () => {
      const parsed = parseLengths(lengths)
      const result = await saveCableRouteAction(route.id, {
        defaultLengthMm: Number(nominal),
        minLengthMm: parseOptional(min),
        maxLengthMm: parseOptional(max),
        standardLengthsMm: parsed,
        isActive: active,
      })
      if (result.ok) {
        const normalised = { ...current, lengths: Array.from(new Set(parsed)).sort((a, b) => a - b).join(", ") }
        setLengths(normalised.lengths)
        setSaved(normalised)
        setStatus({ tone: "ok", text: "Saved. The configurator uses these lengths straight away." })
        router.refresh()
      } else {
        setStatus({ tone: "error", text: result.error })
      }
    })
  }

  return (
    <section className="rounded-xl border border-border bg-card">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-5 py-3">
        <h2 className="text-sm font-semibold text-graphite">{route.title}</h2>
        <p className="text-xs text-muted-foreground">
          {route.from_label} to {route.to_label}
        </p>
      </header>
      <div className="grid gap-4 p-5 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor={`${id}-lengths`}>Standard lengths (mm)</Label>
          <Input
            id={`${id}-lengths`}
            value={lengths}
            inputMode="numeric"
            autoComplete="off"
            onChange={(e) => touch(setLengths)(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Separate lengths with commas, for example 500, 800, 1000, 1500. Only add lengths that are actually available.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-nominal`}>Nominal length (mm)</Label>
          <Input
            id={`${id}-nominal`}
            type="number"
            inputMode="numeric"
            min={1}
            value={nominal}
            onChange={(e) => touch(setNominal)(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">The commonly used length. It is preselected and must be one of the standard lengths.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor={`${id}-min`}>Shortest custom (mm)</Label>
            <Input
              id={`${id}-min`}
              type="number"
              inputMode="numeric"
              min={1}
              placeholder="Not set"
              value={min}
              onChange={(e) => touch(setMin)(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-max`}>Longest custom (mm)</Label>
            <Input
              id={`${id}-max`}
              type="number"
              inputMode="numeric"
              min={1}
              placeholder="Not set"
              value={max}
              onChange={(e) => touch(setMax)(e.target.value)}
            />
          </div>
          <p className="col-span-2 text-xs text-muted-foreground">
            Leave a limit empty when the manufacturing limit is not confirmed. Custom lengths are then not limited on that side.
          </p>
        </div>
        <div className="flex items-center gap-2 sm:col-span-2">
          <input
            id={`${id}-active`}
            type="checkbox"
            checked={active}
            onChange={(e) => touch(setActive)(e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          <Label htmlFor={`${id}-active`}>Visible in configurator</Label>
        </div>
        <div className="flex items-center justify-between gap-3 sm:col-span-2">
          <p role="status" className={status?.tone === "error" ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
            {status?.text ?? (dirty ? "Unsaved changes" : "All changes saved")}
          </p>
          <Button onClick={save} disabled={pending || !dirty}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
            Save cable
          </Button>
        </div>
      </div>
    </section>
  )
}

export function CableLengthsManager({ routes }: { routes: CableRouteRow[] }) {
  if (routes.length === 0) {
    return <p className="text-sm text-muted-foreground">No cable types were found.</p>
  }
  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
        Maintain the standard lengths, the nominal length and the custom length range for each cable type. These values
        come straight from the database; nothing is hardcoded in the configurator.
      </p>
      <div className="grid gap-4 xl:grid-cols-2">
        {routes.map((route) => (
          <CableRouteCard key={route.id} route={route} />
        ))}
      </div>
    </div>
  )
}
