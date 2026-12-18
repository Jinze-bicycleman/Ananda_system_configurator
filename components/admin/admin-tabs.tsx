"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PRODUCT_TABLES, type ProductRecord } from "@/lib/admin/product-schema"
import { CableLengthsManager, type CableRouteRow } from "./cable-lengths-manager"
import { ContentEditor, type ContentRow } from "./content-editor"
import { MotorCompatibilityManager, type CompatibilityPair } from "./motor-compatibility-manager"
import { ProductManager } from "./product-manager"
import { LayeredCatalogManager } from "./layered-catalog-manager"
import type { LayerKind, ModelRecord, VariantRecord } from "@/lib/admin/catalog-layers"
import { SignupSettings } from "./signup-settings"
import { TranslationEditor, type TranslationRow } from "./translation-editor"
import { CATALOG_SECTIONS, ZH_DEFAULTS } from "@/lib/i18n/catalog"

type Props = {
  content: ContentRow[]
  products: Record<string, ProductRecord[]>
  translations: TranslationRow[]
  inviteCode: string
  cables: CableRouteRow[]
  compatibility: CompatibilityPair[]
  motorModels: ModelRecord[]
  controllerModels: ModelRecord[]
}

export function AdminTabs({ content, products, translations, inviteCode, cables, compatibility, motorModels, controllerModels }: Props) {
  const layered: Record<string, { kind: LayerKind; models: ModelRecord[] }> = {
    motors: { kind: "motors", models: motorModels },
    controllers: { kind: "controllers", models: controllerModels },
  }
  const motorById = new Map((products.motors ?? []).map((m) => [String(m.id), m]))
  const controllerById = new Map((products.controllers ?? []).map((c) => [String(c.id), c]))
  const mismatches = compatibility.flatMap((p) => {
    const m = motorById.get(String(p.motor_id))
    const c = controllerById.get(String(p.controller_id))
    if (!m || !c || Number(m.voltage_v) === Number(c.voltage_v)) return []
    return [`${m.model} (${m.voltage_v} V) with ${c.model} (${c.voltage_v} V)`]
  })

  return (
    <Tabs defaultValue="content" className="gap-6">
      <TabsList className="h-auto flex-wrap justify-start">
        <TabsTrigger value="content">Pictures and text</TabsTrigger>
        <TabsTrigger value="translations">Translations</TabsTrigger>
        <TabsTrigger value="cables">
          Cable lengths
          <span className="ml-1.5 text-xs text-muted-foreground">{cables.length}</span>
        </TabsTrigger>
        <TabsTrigger value="motor-compat">Hub motor compatibility</TabsTrigger>
        <TabsTrigger value="signup">Sign-up</TabsTrigger>
        {PRODUCT_TABLES.map((t) => (
          <TabsTrigger key={t.table} value={t.table}>
            {t.label}
            <span className="ml-1.5 text-xs text-muted-foreground">{layered[t.table] ? layered[t.table].models.length : products[t.table]?.length ?? 0}</span>
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="content">
        <ContentEditor rows={content} />
      </TabsContent>
      <TabsContent value="translations">
        <TranslationEditor sections={CATALOG_SECTIONS} zhDefaults={ZH_DEFAULTS} rows={translations} />
      </TabsContent>
      <TabsContent value="cables">
        <CableLengthsManager routes={cables} />
      </TabsContent>
      <TabsContent value="motor-compat" className="space-y-4">
        {mismatches.length > 0 && (
          <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
            <p className="font-medium text-destructive">{mismatches.length} link(s) pair a motor and controller with different voltages</p>
            <ul className="mt-2 list-disc space-y-0.5 pl-5 text-muted-foreground">
              {mismatches.slice(0, 20).map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        )}
        <MotorCompatibilityManager
          motors={products.motors ?? []}
          controllers={products.controllers ?? []}
          pairs={compatibility}
        />
      </TabsContent>
      <TabsContent value="signup">
        <SignupSettings inviteCode={inviteCode} />
      </TabsContent>
      {PRODUCT_TABLES.map((t) => (
        <TabsContent key={t.table} value={t.table}>
          {layered[t.table] ? (
            <LayeredCatalogManager
              kind={layered[t.table].kind}
              models={layered[t.table].models}
              variants={(products[t.table] ?? []) as unknown as VariantRecord[]}
            />
          ) : (
            <ProductManager config={t} records={products[t.table] ?? []} />
          )}
        </TabsContent>
      ))}
    </Tabs>
  )
}
