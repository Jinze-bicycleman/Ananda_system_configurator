"use client"

// Exports the system diagram as a single-page PDF: the approved artwork is
// rasterised once, then the live labels, cable lengths and specification
// panel are drawn as vector text at the same sheet coordinates the on-screen
// overlay uses (6468 x 7288 units).

const SHEET_W = 6468
const SHEET_H = 7288
const PAGE_W_PT = 1200
const K = PAGE_W_PT / SHEET_W

export interface DiagramPdfInput {
  title: string
  fileName: string
  slots: { x: number; y: number; width: number; model: string | null }[]
  sections: { x: number; y: number; label: string; lengthMm: number }[]
  specs: [string, string][]
  components: { label: string; value: string; detail: string }[]
}

const SECTION_HEADERS: [string, number][] = [
  ["P2 · HMI / brake / front light", 80],
  ["P4 · Rear light / turn signals", 1518],
  ["P5 · Speed sensor", 2728],
  ["P3 · Throttle / gear sensor / IoT", 4015],
  ["P1 · Battery", 5594],
]

function loadArtwork(): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => {
      const canvas = document.createElement("canvas")
      canvas.width = 3234
      canvas.height = Math.round(3234 * SHEET_H / SHEET_W)
      const ctx = canvas.getContext("2d")
      if (!ctx) return reject(new Error("Canvas unavailable"))
      ctx.fillStyle = "#ffffff"
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL("image/jpeg", 0.85))
    }
    img.onerror = () => reject(new Error("Could not load diagram artwork"))
    img.src = "/system-diagrams/m7200-harness-map.svg"
  })
}

export async function generateDiagramPdf(input: DiagramPdfInput) {
  const [{ jsPDF }, artwork] = await Promise.all([import("jspdf"), loadArtwork()])
  const pageH = SHEET_H * K
  const doc = new jsPDF({ unit: "pt", format: [PAGE_W_PT, pageH], orientation: "portrait" })
  doc.addImage(artwork, "JPEG", 0, 0, PAGE_W_PT, pageH)

  const fs = 0.0088 * PAGE_W_PT
  const box = (cx: number, cy: number, w: number, h: number, fill: [number, number, number]) => {
    doc.setFillColor(...fill)
    doc.rect(cx * K - (w * K) / 2, cy * K - h / 2, w * K, h, "F")
  }

  doc.setFont("helvetica", "bold")
  doc.setFontSize(fs)
  doc.setTextColor(15, 23, 42)
  for (const [label, y] of SECTION_HEADERS) {
    const x = y === 5594 ? 5510 : 4300
    const w = y === 5594 ? 1780 : 3900
    box(x, y, w, fs * 1.8, [189, 213, 188])
    doc.text(label, x * K, y * K + fs * 0.35, { align: "center" })
  }

  for (const slot of input.slots) {
    box(slot.x, slot.y, slot.width, fs * 2.2, [255, 255, 255])
    doc.setFont("helvetica", "bold")
    doc.setTextColor(15, 23, 42)
    doc.text(slot.model ?? "empty", slot.x * K, slot.y * K + fs * 0.35, { align: "center", maxWidth: slot.width * K - 8 })
  }

  for (const section of input.sections) {
    box(section.x, section.y, 630, fs * 2.2, [255, 255, 255])
    doc.setDrawColor(21, 128, 61)
    doc.rect(section.x * K - (630 * K) / 2, section.y * K - fs * 1.1, 630 * K, fs * 2.2, "S")
    doc.setTextColor(20, 83, 45)
    doc.text(`${section.label.slice(0, 2)} ${section.lengthMm} mm`, section.x * K, section.y * K + fs * 0.35, { align: "center" })
  }

  // Specification panel: second white panel of the artwork.
  const px = 150 * K
  const pw = 1650 * K
  let y = 2716 * K + fs * 1.6
  const bottom = (2716 + 4400) * K - fs
  doc.setFillColor(255, 255, 255)
  doc.rect(px, 2716 * K, pw, 4400 * K, "F")
  const labelW = pw * 0.4
  const line = (label: string, value: string, bold = false) => {
    if (y > bottom) return
    doc.setFont("helvetica", "bold")
    doc.setTextColor(15, 23, 42)
    doc.text(label, px + 8, y, { maxWidth: labelW - 8 })
    doc.setFont("helvetica", bold ? "bold" : "normal")
    const lines = doc.splitTextToSize(value || "Unspecified", pw - labelW - 16) as string[]
    doc.text(lines, px + labelW, y)
    y += Math.max(lines.length, 1) * fs * 1.25 + fs * 0.5
  }
  doc.setFontSize(fs * 1.1)
  doc.setFont("helvetica", "bold")
  doc.text("Project specification", px + 8, y)
  y += fs * 1.6
  doc.setFontSize(fs)
  for (const [label, value] of input.specs) line(label, value)
  y += fs * 0.6
  doc.setDrawColor(203, 213, 225)
  doc.line(px + 8, y - fs, px + pw - 8, y - fs)
  y += fs * 0.6
  doc.setFontSize(fs * 1.1)
  doc.setFont("helvetica", "bold")
  doc.text("Selected components", px + 8, y)
  y += fs * 1.6
  doc.setFontSize(fs)
  for (const item of input.components) {
    line(item.label, item.value)
    if (item.detail && y <= bottom) {
      doc.setFont("helvetica", "normal")
      doc.setTextColor(71, 85, 105)
      const lines = doc.splitTextToSize(item.detail, pw - 16) as string[]
      doc.text(lines, px + 8, y - fs * 0.3)
      y += lines.length * fs * 1.25 + fs * 0.4
    }
  }

  doc.save(input.fileName)
}
