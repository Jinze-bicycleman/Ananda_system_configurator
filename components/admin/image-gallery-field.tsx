"use client"

import { useRef, useState } from "react"
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Star, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type Props = {
  id: string
  /** URL of the cover picture (stored in `image_url`). */
  cover: string
  /** JSON-encoded list of every picture (stored in `image_urls`). */
  imagesJson: string
  onChange: (next: { cover: string; imagesJson: string }) => void
}

export function parseImageList(json: string): string[] {
  try {
    const parsed: unknown = JSON.parse(json || "[]")
    return Array.isArray(parsed) ? parsed.filter((u): u is string => typeof u === "string" && u.length > 0) : []
  } catch {
    return []
  }
}

/** Every picture in order, with a legacy single `image_url` folded in when the list is empty. */
function currentList(cover: string, imagesJson: string) {
  const list = parseImageList(imagesJson)
  return cover && !list.includes(cover) ? [cover, ...list] : list
}

export function ImageGalleryField({ id, cover, imagesJson, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [link, setLink] = useState("")

  const list = currentList(cover, imagesJson)
  const activeCover = list.includes(cover) ? cover : (list[0] ?? "")

  function commit(nextList: string[], nextCover: string) {
    const safeCover = nextList.includes(nextCover) ? nextCover : (nextList[0] ?? "")
    onChange({ cover: safeCover, imagesJson: JSON.stringify(nextList) })
  }

  async function uploadAll(files: File[]) {
    setUploading(true)
    setError(null)
    const added: string[] = []
    try {
      for (const file of files) {
        const body = new FormData()
        body.append("file", file)
        const res = await fetch("/api/admin/upload", { method: "POST", body })
        const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string }
        if (!res.ok || !json.url) throw new Error(json.error ?? "Upload failed.")
        added.push(json.url)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.")
    } finally {
      if (added.length > 0) commit([...list, ...added.filter((u) => !list.includes(u))], activeCover || added[0])
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  function addLink() {
    const url = link.trim()
    if (!/^https?:\/\//i.test(url)) {
      setError("Paste a full image link starting with http:// or https://")
      return
    }
    setError(null)
    if (!list.includes(url)) commit([...list, url], activeCover || url)
    setLink("")
  }

  function move(index: number, delta: number) {
    const target = index + delta
    if (target < 0 || target >= list.length) return
    const next = [...list]
    ;[next[index], next[target]] = [next[target], next[index]]
    commit(next, activeCover)
  }

  return (
    <div className="space-y-3">
      {list.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border bg-secondary px-3 py-6 text-center text-xs text-muted-foreground">No pictures yet.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {list.map((url, index) => {
            const isCover = url === activeCover
            return (
              <li key={url} className={cn("flex flex-col overflow-hidden rounded-lg border bg-card", isCover ? "border-primary ring-1 ring-primary" : "border-border")}>
                <div className="relative flex h-24 items-center justify-center bg-secondary">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`Picture ${index + 1}${isCover ? " (cover)" : ""}`} className="h-full w-full object-contain" />
                  {isCover && (
                    <span className="absolute left-1.5 top-1.5 rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">Cover</span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-1 border-t border-border p-1">
                  <div className="flex items-center">
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move picture ${index + 1} earlier`}>
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={index === list.length - 1} onClick={() => move(index, 1)} aria-label={`Move picture ${index + 1} later`}>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                  <div className="flex items-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className={cn("h-7 w-7", isCover && "text-primary")}
                      disabled={isCover}
                      onClick={() => commit(list, url)}
                      aria-label={isCover ? `Picture ${index + 1} is the cover` : `Use picture ${index + 1} as the cover`}
                      title="Use as cover"
                    >
                      <Star className={cn("h-3.5 w-3.5", isCover && "fill-current")} aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground"
                      onClick={() => commit(list.filter((u) => u !== url), activeCover)}
                      aria-label={`Remove picture ${index + 1}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => inputRef.current?.click()}>
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-4 w-4" aria-hidden="true" />}
          Upload pictures
        </Button>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Input
            id={id}
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                addLink()
              }
            }}
            placeholder="Or paste an image link"
            aria-label="Image link"
            className="h-9 min-w-40 flex-1 text-xs"
          />
          <Button type="button" variant="outline" size="sm" onClick={addLink} disabled={!link.trim()}>
            Add link
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">The cover picture is shown first in the configurator, diagram and report. Use the arrows to change the browsing order.</p>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          if (files.length > 0) void uploadAll(files)
        }}
      />
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
