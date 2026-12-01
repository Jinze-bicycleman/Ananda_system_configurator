"use client"

import { useEffect, useState } from "react"
import { ChevronLeft, ChevronRight, ZoomIn } from "lucide-react"
import { cn } from "@/lib/utils"
import { useT } from "@/lib/i18n/provider"

interface ProductImageCarouselProps {
  title: string
  images: string[]
  /** Tints the image well to match a selected card. */
  selected?: boolean
  /** Opens the enlarged view, starting from the image currently shown. */
  onEnlarge: (index: number) => void
}

/**
 * In-card image browser: previous/next arrows and pagination dots sit on the
 * image container itself so shoppers never leave the card. Both controls are
 * hidden when the product has a single image.
 */
export function ProductImageCarousel({ title, images, selected, onEnlarge }: ProductImageCarouselProps) {
  const t = useT()
  const [index, setIndex] = useState(0)
  const count = images.length
  const multiple = count > 1

  useEffect(() => {
    if (index >= count) setIndex(0)
  }, [count, index])

  const step = (delta: number) => (e: React.MouseEvent) => {
    e.stopPropagation()
    setIndex((current) => (current + delta + count) % count)
  }

  return (
    <div
      className={cn("group relative h-32 shrink-0 overflow-hidden", selected ? "bg-primary/10" : "bg-surface")}
      role={multiple ? "group" : undefined}
      aria-roledescription={multiple ? "carousel" : undefined}
      aria-label={multiple ? title : undefined}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onEnlarge(index)
        }}
        aria-label={t("Enlarge image of {title}", { title })}
        className="relative z-10 flex h-full w-full cursor-zoom-in items-center justify-center px-10 pb-5 pt-2"
      >
        <img
          src={images[index] || "/placeholder.svg"}
          alt={multiple ? `${title} — ${t("image {n} of {total}", { n: index + 1, total: count })}` : title}
          className="max-h-full object-contain"
          crossOrigin="anonymous"
        />
      </button>

      <span className="pointer-events-none absolute right-1.5 top-1.5 z-20 flex h-6 w-6 items-center justify-center rounded-md border border-border bg-background/90 text-muted-foreground">
        <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
      </span>

      {multiple && (
        <>
          <button
            type="button"
            onClick={step(-1)}
            aria-label={t("Previous image")}
            className="absolute left-1.5 top-1/2 z-20 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md border border-border bg-background/90 text-graphite transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={step(1)}
            aria-label={t("Next image")}
            className="absolute right-1.5 top-1/2 z-20 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md border border-border bg-background/90 text-graphite transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <div className="absolute inset-x-0 bottom-1.5 z-20 flex items-center justify-center gap-1">
            {images.map((src, i) => (
              <button
                key={src}
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setIndex(i)
                }}
                aria-label={t("Show image {n}", { n: i + 1 })}
                aria-current={i === index}
                className="flex h-4 w-4 items-center justify-center focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className={cn("block h-1.5 w-1.5 rounded-full transition-colors", i === index ? "bg-primary" : "bg-muted-foreground/40")} />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
