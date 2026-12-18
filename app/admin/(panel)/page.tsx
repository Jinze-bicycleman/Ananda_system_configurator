import { createAdminClient } from "@/lib/admin/supabase-admin"
import { PRODUCT_TABLES, type ProductRecord } from "@/lib/admin/product-schema"
import type { ModelRecord } from "@/lib/admin/catalog-layers"
import { AdminTabs } from "@/components/admin/admin-tabs"
import type { CableRouteRow } from "@/components/admin/cable-lengths-manager"
import type { CompatibilityPair } from "@/components/admin/motor-compatibility-manager"
import type { ContentRow } from "@/components/admin/content-editor"
import type { TranslationRow } from "@/components/admin/translation-editor"

export const dynamic = "force-dynamic"

export default async function AdminPage() {
  const supabase = createAdminClient()

  const [cableRoutes, content, translations, settings, compatibility, motorModels, controllerModels, ...products] = await Promise.all([
    supabase
      .from("cable_routes")
      .select("id, cable_key, title, from_label, to_label, default_length_mm, min_length_mm, max_length_mm, is_active, sort_order, cable_route_length_options(length_mm, is_active)")
      .order("sort_order"),
    supabase.from("site_content").select("key, label, section, kind, value, sort_order").order("sort_order"),
    supabase.from("site_translations").select("locale, source, value"),
    supabase.from("app_settings").select("value").eq("key", "signup_invite_code").maybeSingle(),
    supabase.from("motor_controller_compatibility").select("motor_id, controller_id"),
    supabase.from("motor_models").select("*").order("sort_order").order("name"),
    supabase.from("controller_models").select("*").order("sort_order").order("name"),
    ...PRODUCT_TABLES.map((t) => supabase.from(t.table).select("*").order("sort_order").order("model")),
  ])

  const productData = Object.fromEntries(
    PRODUCT_TABLES.map((t, i) => [t.table, (products[i].data ?? []) as unknown as ProductRecord[]]),
  )
  const cables: CableRouteRow[] = ((cableRoutes.data ?? []) as unknown as (Omit<CableRouteRow, "lengths"> & {
    cable_route_length_options: { length_mm: number; is_active: boolean }[]
  })[]).map(({ cable_route_length_options, ...route }) => ({
    ...route,
    lengths: cable_route_length_options
      .filter((o) => o.is_active)
      .map((o) => o.length_mm)
      .sort((a, b) => a - b),
  }))
  const loadError = [cableRoutes, content, translations, settings, compatibility, motorModels, controllerModels, ...products].find((r) => r.error)?.error?.message
  const inviteCode = String((settings.data as { value?: string } | null)?.value ?? "")

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-graphite">Content manager</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Changes are saved to the database and appear in the configurator straight away.
        </p>
      </div>
      {loadError && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          Some data could not be loaded: {loadError}
        </p>
      )}
      <AdminTabs
        content={(content.data ?? []) as ContentRow[]}
        products={productData}
        translations={(translations.data ?? []) as TranslationRow[]}
        inviteCode={inviteCode}
        cables={cables}
        compatibility={(compatibility.data ?? []) as CompatibilityPair[]}
        motorModels={(motorModels.data ?? []) as unknown as ModelRecord[]}
        controllerModels={(controllerModels.data ?? []) as unknown as ModelRecord[]}
      />
    </div>
  )
}
