"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Copy, Loader2, Pencil, Plus, Search, Sparkles, Trash2, X } from "lucide-react"
import {
  deleteModelAction,
  deleteVariantAction,
  generateVariantsAction,
  saveModelAction,
  saveVariantAction,
} from "@/app/admin/catalog-actions"
import {
  FRAME_OPENING_PRESETS,
  LAYERS,
  VARIANT_FIELDS,
  type LayerKind,
  type ModelRecord,
  type VariantField,
  type VariantRecord,
} from "@/lib/admin/catalog-layers"
import { PEDAL_SENSING_OPTIONS, PROTOCOL_OPTIONS, VOLTAGE_OPTIONS } from "@/lib/admin/product-schema"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { ImageField } from "./image-field"
import { ImageGalleryField } from "./image-gallery-field"

/** Free-form tags: Enter or comma adds one, Backspace on empty removes the last. */
function TagInput({
  id,
  value,
  onChange,
  placeholder,
  numeric,
}: {
  id?: string
  value: string[]
  onChange: (v: string[]) => void
  placeholder?: string
  numeric?: boolean
}) {
  const [draft, setDraft] = useState("")
  function commit() {
    const parts = draft.split(/[,\s]+/).map((p) => p.trim()).filter(Boolean)
    const clean = numeric ? parts.filter((p) => /^\d+$/.test(p)) : parts
    if (clean.length) onChange(Array.from(new Set([...value, ...clean])))
    setDraft("")
  }
  return (
    <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-input bg-background px-2 py-1.5">
      {value.map((tag) => (
        <Badge key={tag} variant="secondary" className="gap-1">
          {tag}
          <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(value.filter((t) => t !== tag))}>
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </Badge>
      ))}
      <input
        id={id}
        value={draft}
        inputMode={numeric ? "numeric" : undefined}
        placeholder={value.length ? "" : placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault()
            commit()
          } else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1))
        }}
        className="min-w-24 flex-1 bg-transparent text-sm outline-none"
      />
    </div>
  )
}

/** Toggle chips for a fixed list of choices. */
function ChipPicker({ options, value, onChange }: { options: { value: string; label: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.value)
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
            className={`rounded-md border px-3 py-1.5 text-sm transition-colors ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

type VForm = Record<string, string | boolean | string[]>

function toVariantForm(kind: LayerKind, v: VariantRecord | null): VForm {
  const form: VForm = {}
  for (const f of VARIANT_FIELDS[kind]) {
    const raw = v?.[f.name]
    if (f.type === "boolean") form[f.name] = v ? Boolean(raw) : f.name === "is_active"
    else if (f.type === "tags") form[f.name] = Array.isArray(raw) ? raw.map(String) : []
    else if (f.name === "communication_protocol" && /^can$/i.test(String(raw ?? ""))) form[f.name] = "CAN bus"
  else form[f.name] = raw == null ? (f.name === "sort_order" && !v ? "100" : "") : String(raw)
  }
  return form
}

function VariantFieldInput({ field, value, onChange, frameChoices, onAddFrame }: {
  field: VariantField
  value: string | boolean | string[]
  onChange: (v: string | boolean | string[]) => void
  frameChoices: number[]
  onAddFrame: (mm: number) => void
}) {
  const id = `vf-${field.name}`
  const [custom, setCustom] = useState("")
  switch (field.type) {
    case "boolean":
      return <Switch id={id} checked={Boolean(value)} onCheckedChange={onChange} />
    case "tags":
      return <TagInput id={id} numeric value={value as string[]} onChange={onChange} placeholder="e.g. 25, 32, 45 then Enter" />
    case "select":
      return (
        <Select value={String(value) || undefined} onValueChange={onChange}>
          <SelectTrigger id={id} className="w-full">
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            {field.options?.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )
    case "frame":
      return (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {frameChoices.map((mm) => (
              <button
                key={mm}
                type="button"
                aria-pressed={String(value) === String(mm)}
                onClick={() => onChange(String(value) === String(mm) ? "" : String(mm))}
                className={`rounded-md border px-3 py-1.5 text-sm ${String(value) === String(mm) ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}
              >
                {mm} mm
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              id={id}
              type="number"
              inputMode="numeric"
              value={custom}
              placeholder="Custom width (mm)"
              onChange={(e) => setCustom(e.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              disabled={!/^\d+$/.test(custom)}
              onClick={() => {
                onAddFrame(Number(custom))
                onChange(custom)
                setCustom("")
              }}
            >
              Add width
            </Button>
          </div>
        </div>
      )
    case "number":
    case "integer":
      return <Input id={id} type="number" inputMode="decimal" step={field.type === "integer" ? 1 : "any"} value={String(value)} onChange={(e) => onChange(e.target.value)} />
    default:
      return <Input id={id} value={String(value)} onChange={(e) => onChange(e.target.value)} />
  }
}

type Props = {
  kind: LayerKind
  models: ModelRecord[]
  variants: VariantRecord[]
}

export function LayeredCatalogManager({ kind, models, variants }: Props) {
  const layer = LAYERS[kind]
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [query, setQuery] = useState("")
  const [openId, setOpenId] = useState<string | "new" | null>(null)

  const grouped = useMemo(() => {
    const map = new Map<string, VariantRecord[]>()
    for (const v of variants) if (v.model_id) map.set(v.model_id, [...(map.get(v.model_id) ?? []), v])
    return map
  }, [variants])

  const q = query.trim().toLowerCase()
  const visible = models.filter((m) => !q || m.name.toLowerCase().includes(q))
  const current = openId && openId !== "new" ? models.find((m) => m.id === openId) ?? null : null

  if (openId) {
    return (
      <ModelDetail
        key={openId}
        kind={kind}
        model={current}
        variants={current ? grouped.get(current.id) ?? [] : []}
        onBack={() => setOpenId(null)}
        onCreated={(id) => {
          setOpenId(id)
          router.refresh()
        }}
        onDeleted={() => {
          setOpenId(null)
          router.refresh()
        }}
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${layer.label.toLowerCase()}`} aria-label={`Search ${layer.label.toLowerCase()}`} className="pl-9" />
        </div>
        <Button onClick={() => setOpenId("new")} disabled={pending}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add {layer.singular} model
        </Button>
      </div>
      {visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">No models found.</p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {visible.map((m) => {
            const vs = grouped.get(m.id) ?? []
            const volts = Array.from(new Set(vs.map((v) => Number(v.voltage_v)))).sort((a, b) => a - b)
            return (
              <li key={m.id}>
                <button type="button" onClick={() => setOpenId(m.id)} className="flex w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-secondary">
                  <span className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-secondary">
                    {m.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={String(m.image_url)} alt="" className="h-full w-full object-contain" />
                    ) : (
                      <span className="text-[10px] text-muted-foreground">No picture</span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-graphite">{m.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {vs.length} {vs.length === 1 ? "variant" : "variants"}
                      {volts.length ? `  ·  ${volts.join(" / ")} V` : ""}
                    </span>
                  </span>
                  {!m.is_active && <Badge variant="secondary">Hidden</Badge>}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function ModelDetail({ kind, model, variants, onBack, onCreated, onDeleted }: {
  kind: LayerKind
  model: ModelRecord | null
  variants: VariantRecord[]
  onBack: () => void
  onCreated: (id: string) => void
  onDeleted: () => void
}) {
  const layer = LAYERS[kind]
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [mf, setMf] = useState({
    name: model?.name ?? "",
    type: String(model?.[layer.typeColumn] ?? ""),
    image_url: String(model?.image_url ?? ""),
    image_urls: Array.isArray(model?.image_urls) ? (model?.image_urls as string[]) : [],
    short_description: String(model?.short_description ?? ""),
    datasheet_url: String(model?.datasheet_url ?? ""),
    is_recommended: Boolean(model?.is_recommended),
    is_active: model ? Boolean(model.is_active) : true,
    sort_order: String(model?.sort_order ?? "100"),
  })

  function saveModel() {
    setError(null)
    startTransition(async () => {
      const r = await saveModelAction(kind, model?.id ?? null, mf)
      if (!r.ok) return setError(r.error)
      setSaved(true)
      if (!model && r.id) onCreated(r.id)
      else router.refresh()
    })
  }

  function removeModel() {
    if (!model || !window.confirm(`Delete ${model.name}? This cannot be undone.`)) return
    startTransition(async () => {
      const r = await deleteModelAction(kind, model.id)
      if (!r.ok) return setError(r.error)
      onDeleted()
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All {layer.label.toLowerCase()}
        </Button>
        {model && (
          <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={removeModel} disabled={pending}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete model
          </Button>
        )}
      </div>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <h2 className="text-lg font-semibold text-graphite">{model ? model.name : `New ${layer.singular} model`}</h2>
        <p className="text-sm text-muted-foreground">Shared details for every variant of this model.</p>
        <div className="space-y-2">
          <Label>Pictures</Label>
          <ImageGalleryField
            id="model-images"
            cover={mf.image_url}
            imagesJson={JSON.stringify(mf.image_urls)}
            onChange={({ cover, imagesJson }) => setMf((f) => ({ ...f, image_url: cover, image_urls: JSON.parse(imagesJson || "[]") }))}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="model-name">Model name <span className="text-destructive">*</span></Label>
            <Input id="model-name" value={mf.name} onChange={(e) => setMf({ ...mf, name: e.target.value })} />
            <p className="text-xs text-muted-foreground">Capital letters and spaces do not matter; it is stored and shown with a leading capital.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="model-type">{kind === "motors" ? "Motor type" : "Compatible motor"} <span className="text-destructive">*</span></Label>
            <Select value={mf.type || undefined} onValueChange={(v) => setMf({ ...mf, type: v })}>
              <SelectTrigger id="model-type" className="w-full">
                <SelectValue placeholder="Select" />
              </SelectTrigger>
              <SelectContent>
                {layer.typeOptions.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="model-desc">Description</Label>
            <Textarea id="model-desc" rows={3} value={mf.short_description} onChange={(e) => setMf({ ...mf, short_description: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="model-sheet">Datasheet link</Label>
            <Input id="model-sheet" type="url" value={mf.datasheet_url} onChange={(e) => setMf({ ...mf, datasheet_url: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="model-order">Display order</Label>
            <Input id="model-order" type="number" value={mf.sort_order} onChange={(e) => setMf({ ...mf, sort_order: e.target.value })} />
          </div>
          <div className="flex items-center gap-3">
            <Switch id="model-active" checked={mf.is_active} onCheckedChange={(v) => setMf({ ...mf, is_active: v })} />
            <Label htmlFor="model-active">Visible in configurator</Label>
          </div>
          {kind === "motors" && (
            <div className="flex items-center gap-3">
              <Switch id="model-rec" checked={mf.is_recommended} onCheckedChange={(v) => setMf({ ...mf, is_recommended: v })} />
              <Label htmlFor="model-rec">Recommended</Label>
            </div>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex items-center gap-3">
          <Button onClick={saveModel} disabled={pending}>
            {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {model ? "Save model" : "Create model"}
          </Button>
          {saved && model && <span className="text-sm text-muted-foreground">Saved.</span>}
        </div>
      </section>

      {model ? (
        <VariantsTable kind={kind} model={model} variants={variants} />
      ) : (
        <p className="text-sm text-muted-foreground">Create the model first, then add its variants.</p>
      )}
    </div>
  )
}

function VariantsTable({ kind, model, variants }: { kind: LayerKind; model: ModelRecord; variants: VariantRecord[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [editing, setEditing] = useState<{ record: VariantRecord | null; copy: boolean } | null>(null)
  const [form, setForm] = useState<VForm>({})
  const [error, setError] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [gen, setGen] = useState({ voltages: [] as string[], ratedPowers: [] as string[], protocols: [] as string[], driveWhich: [] as string[], frameOpenings: [] as string[], pedalSensing: [] as string[] })
  const [genResult, setGenResult] = useState<string | null>(null)
  const [extraFrames, setExtraFrames] = useState<number[]>([])

  const isHub = kind === "motors" && model[LAYERS[kind].typeColumn] === "hub"
  const fields = VARIANT_FIELDS[kind].filter((f) => !f.hubOnly || isHub)
  const frameChoices = useMemo(() => {
    const used = variants.map((v) => Number(v.frame_opening_mm)).filter((n) => n > 0)
    return Array.from(new Set([...FRAME_OPENING_PRESETS, ...used, ...extraFrames])).sort((a, b) => a - b)
  }, [variants, extraFrames])

  function open(record: VariantRecord | null, copy = false) {
    const f = toVariantForm(kind, record)
    if (copy) f.variant_label = ""
    setForm(f)
    setEditing({ record, copy })
    setError(null)
  }

  function save() {
    startTransition(async () => {
      const r = await saveVariantAction(kind, model.id, editing && !editing.copy ? editing.record?.id ?? null : null, form)
      if (!r.ok) return setError(r.error)
      setEditing(null)
      router.refresh()
    })
  }

  function remove(v: VariantRecord) {
    if (!window.confirm("Delete this variant? Compatibility links to it are removed too if the database cascades them.")) return
    startTransition(async () => {
      const r = await deleteVariantAction(kind, v.id)
      if (!r.ok) window.alert(r.error)
      else router.refresh()
    })
  }

  function generate() {
    setGenResult(null)
    startTransition(async () => {
      const r = await generateVariantsAction(kind, model.id, gen)
      if (!r.ok) return setGenResult(r.error)
      setGenResult(`Created ${r.count} new ${r.count === 1 ? "variant" : "variants"}. Existing combinations were skipped.`)
      router.refresh()
    })
  }

  const columns = kind === "motors"
    ? ["Variant", "Voltage", "Rated W", "Torque Nm", "Protocol", "Pedal", ...(isHub ? ["Drive", "Frame"] : []), "Speed limits"]
    : ["Variant", "Voltage", "Rated W", "Peak A", "Protocol"]

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-graphite">Variants</h3>
          <p className="text-sm text-muted-foreground">One row per exact configuration of {model.name}.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setGenerating(true)}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Generate variants
          </Button>
          <Button onClick={() => open(null)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add variant
          </Button>
        </div>
      </div>

      {variants.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No variants yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                {columns.map((c) => (
                  <th key={c} className="px-3 py-2 font-medium">{c}</th>
                ))}
                <th className="px-3 py-2 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {variants.map((v) => (
                <tr key={v.id} className="border-b border-border last:border-0">
                  <td className="px-3 py-2">
                    <span className="font-medium text-graphite">{String(v.variant_label ?? "—")}</span>
                    {!v.is_active && <Badge variant="secondary" className="ml-2">Hidden</Badge>}
                  </td>
                  <td className="px-3 py-2">{String(v.voltage_v)} V</td>
                  <td className="px-3 py-2">{String(v.rated_power_w ?? "—")}</td>
                  {kind === "motors" ? (
                    <>
                      <td className="px-3 py-2">{String(v.torque_nm ?? "—")}</td>
                      <td className="px-3 py-2">{String(v.communication_protocol ?? "—")}</td>
                      <td className="px-3 py-2">{String(v.pedal_sensing ?? "—")}</td>
                      {isHub && (
                        <>
                          <td className="px-3 py-2">{v.drive_position === "front" ? "Front" : v.drive_position === "rear" ? "Rear" : "—"}</td>
                          <td className="px-3 py-2">{v.frame_opening_mm ? `${v.frame_opening_mm} mm` : "—"}</td>
                        </>
                      )}
                      <td className="px-3 py-2">{Array.isArray(v.speed_limits_kmh) && v.speed_limits_kmh.length ? v.speed_limits_kmh.join(", ") : "—"}</td>
                    </>
                  ) : (
                    <>
                      <td className="px-3 py-2">{String(v.peak_current_a ?? "—")}</td>
                      <td className="px-3 py-2">{String(v.communication_protocol ?? "—")}</td>
                    </>
                  )}
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" aria-label="Edit variant" onClick={() => open(v)}>
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button variant="ghost" size="icon" aria-label="Duplicate variant" onClick={() => open(v, true)}>
                        <Copy className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive" aria-label="Delete variant" disabled={pending} onClick={() => remove(v)}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && !pending && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing?.copy ? "Duplicate variant" : editing?.record ? "Edit variant" : "Add variant"}</DialogTitle>
            <DialogDescription>
              {editing?.copy
                ? "Change at least one of voltage, power, protocol, drive position, pedal sensing or frame opening so the copy is a different combination."
                : `Variant of ${model.name}. Leave the name empty to build it from the settings.`}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((f) => (
              <div key={f.name} className={f.type === "tags" || f.type === "frame" ? "space-y-2 sm:col-span-2" : "space-y-2"}>
                <Label htmlFor={`vf-${f.name}`}>
                  {f.label}
                  {f.required && <span className="text-destructive"> *</span>}
                </Label>
                <VariantFieldInput
                  field={f}
                  value={form[f.name] ?? ""}
                  onChange={(v) => setForm((s) => ({ ...s, [f.name]: v }))}
                  frameChoices={frameChoices}
                  onAddFrame={(mm) => setExtraFrames((s) => [...s, mm])}
                />
              </div>
            ))}
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={pending} onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button disabled={pending} onClick={save}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Save variant
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={generating} onOpenChange={(o) => !o && !pending && setGenerating(false)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Generate variants</DialogTitle>
            <DialogDescription>
              Creates one row for every combination of the tags below. Then edit each row to fill in torque and other numbers, and delete combinations that do not exist.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Voltages</Label>
              <ChipPicker options={VOLTAGE_OPTIONS} value={gen.voltages} onChange={(v) => setGen({ ...gen, voltages: v })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gen-power">Rated powers (W)</Label>
              <TagInput id="gen-power" numeric value={gen.ratedPowers} onChange={(v) => setGen({ ...gen, ratedPowers: v })} placeholder="e.g. 250, 500 then Enter" />
            </div>
            <div className="space-y-2">
              <Label>Communication protocols</Label>
              <ChipPicker options={PROTOCOL_OPTIONS} value={gen.protocols} onChange={(v) => setGen({ ...gen, protocols: v })} />
            </div>
            {kind === "motors" && (
              <div className="space-y-2">
                <Label>Pedal sensing</Label>
                <ChipPicker options={PEDAL_SENSING_OPTIONS} value={gen.pedalSensing} onChange={(v) => setGen({ ...gen, pedalSensing: v })} />
              </div>
            )}
            {isHub && (
              <>
                <div className="space-y-2">
                  <Label>Drive positions</Label>
                  <ChipPicker
                    options={[
                      { value: "front", label: "Front drive" },
                      { value: "rear", label: "Rear drive" },
                    ]}
                    value={gen.driveWhich}
                    onChange={(v) => setGen({ ...gen, driveWhich: v })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gen-frame">Frame opening widths (mm)</Label>
                  <ChipPicker options={frameChoices.map((mm) => ({ value: String(mm), label: `${mm} mm` }))} value={gen.frameOpenings} onChange={(v) => setGen({ ...gen, frameOpenings: v })} />
                  <TagInput id="gen-frame" numeric value={[]} onChange={(v) => { setExtraFrames((s) => [...s, ...v.map(Number)]); setGen((g) => ({ ...g, frameOpenings: [...g.frameOpenings, ...v] })) }} placeholder="Custom width, then Enter" />
                </div>
              </>
            )}
            {genResult && (
              <p role="status" className="text-sm text-muted-foreground">
                {genResult}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={pending} onClick={() => setGenerating(false)}>
              Close
            </Button>
            <Button disabled={pending} onClick={generate}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Generate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
