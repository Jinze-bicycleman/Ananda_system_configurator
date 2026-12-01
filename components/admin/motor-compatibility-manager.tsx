"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2, Save } from "lucide-react"
import { saveMotorControllerCompatibilityAction } from "@/app/admin/actions"
import { Button } from "@/components/ui/button"
import type { ProductRecord } from "@/lib/admin/product-schema"

export type CompatibilityPair = { motor_id: string; controller_id: string }

const pairKey = (motorId: string, controllerId: string) => `${motorId}:${controllerId}`

const POSITION_LABEL: Record<string, string> = { front: "Front Drive", rear: "Rear Drive" }

function motorLabel(motor: ProductRecord) {
  const position = POSITION_LABEL[String(motor.drive_position ?? "")] ?? "No drive position"
  return { title: `${motor.model} (${motor.voltage_v}V)`, detail: position }
}

export function MotorCompatibilityManager({
  motors,
  controllers,
  pairs,
}: {
  motors: ProductRecord[]
  controllers: ProductRecord[]
  pairs: CompatibilityPair[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const hubMotors = motors.filter((m) => m.motor_type === "hub")
  const hubControllers = controllers.filter((c) => c.compatible_motor_type === "hub")

  const initial = pairs.map((p) => pairKey(p.motor_id, p.controller_id)).sort()
  const [selected, setSelected] = useState<Set<string>>(new Set(initial))
  const [saved, setSaved] = useState<string[]>(initial)
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null)

  const current = [...selected].sort()
  const dirty = JSON.stringify(current) !== JSON.stringify(saved)

  function toggle(motorId: string, controllerId: string, checked: boolean) {
    setStatus(null)
    setSelected((prev) => {
      const next = new Set(prev)
      const key = pairKey(motorId, controllerId)
      if (checked) next.add(key)
      else next.delete(key)
      return next
    })
  }

  function save() {
    startTransition(async () => {
      const result = await saveMotorControllerCompatibilityAction(
        current.map((key) => {
          const [motorId, controllerId] = key.split(":")
          return { motorId, controllerId }
        }),
      )
      if (result.ok) {
        setSaved(current)
        setStatus({ tone: "ok", text: "Saved. The configurator uses these pairings straight away." })
        router.refresh()
      } else {
        setStatus({ tone: "error", text: result.error })
      }
    })
  }

  if (hubMotors.length === 0 || hubControllers.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Add at least one hub motor and one hub controller first, then come back to link them.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
        Tick the controllers each hub motor can be used with. A motor can work with several controllers and a
        controller with several motors. Nothing is assumed: a motor with no ticked controller shows an empty state in
        the configurator.
      </p>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-sm">
          <caption className="sr-only">Hub motor and controller compatibility matrix</caption>
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="px-4 py-3 text-left font-semibold text-graphite">
                Motor
              </th>
              {hubControllers.map((controller) => (
                <th key={String(controller.id)} scope="col" className="px-3 py-3 text-center font-semibold text-graphite">
                  <span className="block">{String(controller.model)}</span>
                  <span className="block text-xs font-normal text-muted-foreground">{String(controller.voltage_v)}V</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {hubMotors.map((motor) => {
              const label = motorLabel(motor)
              return (
                <tr key={String(motor.id)} className="border-b border-border last:border-b-0">
                  <th scope="row" className="px-4 py-3 text-left font-medium text-graphite">
                    <span className="block">{label.title}</span>
                    <span className="block text-xs font-normal text-muted-foreground">{label.detail}</span>
                  </th>
                  {hubControllers.map((controller) => {
                    const motorId = String(motor.id)
                    const controllerId = String(controller.id)
                    return (
                      <td key={controllerId} className="px-3 py-3 text-center">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-primary"
                          aria-label={`${label.title} works with ${String(controller.model)} ${String(controller.voltage_v)}V`}
                          checked={selected.has(pairKey(motorId, controllerId))}
                          onChange={(e) => toggle(motorId, controllerId, e.target.checked)}
                        />
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between gap-3">
        <p role="status" className={status?.tone === "error" ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {status?.text ?? (dirty ? "Unsaved changes" : "All changes saved")}
        </p>
        <Button onClick={save} disabled={pending || !dirty}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
          Save compatibility
        </Button>
      </div>
    </div>
  )
}
