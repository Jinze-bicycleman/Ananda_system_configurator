"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PRODUCT_TABLES, type ProductRecord } from "@/lib/admin/product-schema"
import { CableLengthsManager, type CableRouteRow } from "./cable-lengths-manager"
import { ContentEditor, type ContentRow } from "./content-editor"
import { MotorCompatibilityManager, type CompatibilityPair } from "./motor-compatibility-manager"
import { ProductManager } from "./product-manager"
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
}

export function AdminTabs({ content, products, translations, inviteCode, cables, compatibility }: Props) {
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
            <span className="ml-1.5 text-xs text-muted-foreground">{products[t.table]?.length ?? 0}</span>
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
      <TabsContent value="motor-compat">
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
          <ProductManager config={t} records={products[t.table] ?? []} />
        </TabsContent>
      ))}
    </Tabs>
  )
}
