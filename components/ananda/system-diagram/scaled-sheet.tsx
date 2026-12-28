"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"

/**
 * Scales fixed-width content with a transform and reserves its scaled footprint, so the scroll area follows the
 * rendered bounds instead of the unscaled size. The content height is measured (transforms do not change
 * offsetHeight), so late-loading images and fonts that change the layout still produce the right wrapper size.
 */
export function ScaledSheet({ scale, width, fallbackHeight, onHeightChange, children }: {
  scale: number
  width: number
  fallbackHeight: number
  onHeightChange?: (height: number) => void
  children: ReactNode
}) {
  const contentRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(fallbackHeight)

  useEffect(() => {
    const element = contentRef.current
    if (!element) return
    const measure = () => {
      const next = element.offsetHeight
      if (next > 0) setHeight(next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    // Fonts and images can settle after the first paint.
    void document.fonts?.ready.then(measure)
    return () => observer.disconnect()
  }, [])

  useEffect(() => { onHeightChange?.(height) }, [height, onHeightChange])

  return (
    <div className="relative shrink-0" style={{ width: width * scale, height: height * scale }}>
      <div ref={contentRef} className="absolute left-0 top-0 origin-top-left" style={{ width, transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  )
}
