"use client"

// Exports the A03 system diagram as a single-page PDF. Layout, text and colours
// come from the same view model the on-screen sheet renders (`A03Sheet`), drawn
// at the Figma frame size (1320pt wide) so the PDF matches the screen 1:1.

import type { jsPDF } from "jspdf"
import {
  CONFIG_BOX, LEFT_COLUMN_WIDTH, MOTOR_IMAGE_BOX, SHEET_HEADER_HEIGHT, SHEET_WIDTH, SLOT_HEIGHT, SLOT_LEFT, SLOT_WIDTH,
  SOCKET_BADGES, SOCKET_IMAGE, SOCKET_LEADERS, SVG_LEFT, SVG_TOP, type A03Section, type A03Sheet, type A03Slot,
} from "@/lib/ananda-a03-sheet"

export interface DiagramPdfInput {
  fileName: string
  sheet: A03Sheet
}

type Rgb = [number, number, number]
const rgb = (hex: string): Rgb => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as Rgb

const INK = "#142e26"
const GREEN = "#007c43"
const MUTED = "#536c62"
const LINE = "#d6e4dc"
const WARNING_BG = "#fcece9"
const WARNING_TEXT = "#a33225"
const MARK_RED = "#bc3628"
const RASTER_SCALE = 2

interface RasterImage { dataUrl: string; width: number; height: number }

/** Rasterises a URL (PNG, JPEG, SVG or data URL) to a PNG; resolves null when it cannot be loaded. */
function loadImage(url: string | null, targetWidth?: number): Promise<RasterImage | null> {
  if (!url) return Promise.resolve(null)
  return new Promise(resolve => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => {
      try {
        const ratio = targetWidth ? (targetWidth * RASTER_SCALE) / img.naturalWidth : 1
        const canvas = document.createElement("canvas")
        canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio))
        canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio))
        canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve({ dataUrl: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height })
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = url
  })
}

function containedBox(image: RasterImage, box: { x: number; y: number; w: number; h: number }) {
  const scale = Math.min(box.w / image.width, box.h / image.height)
  const w = image.width * scale
  const h = image.height * scale
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h }
}

function drawArrowHead(doc: jsPDF, dir: string, x: number, y: number, length: number, color: string) {
  const head = 5
  doc.setFillColor(...rgb(color))
  const [x0, y0] = dir === "right" ? [x + length, y] : dir === "left" ? [x, y] : dir === "down" ? [x, y + length] : [x, y]
  const tip = { right: [x0 + head + 1, y0], left: [x0 - head - 1, y0], down: [x0, y0 + head + 1], up: [x0, y0 - head - 1] }[dir]!
  const wing = dir === "left" || dir === "right" ? [[x0, y0 - head], [x0, y0 + head]] : [[x0 - head, y0], [x0 + head, y0]]
  doc.triangle(tip[0], tip[1], wing[0][0], wing[0][1], wing[1][0], wing[1][1], "F")
}

function drawSlot(doc: jsPDF, slot: A03Slot, sectionLeft: number, top: number, image: RasterImage | null) {
  const filled = slot.model !== null
  const x = sectionLeft + SLOT_LEFT
  const y = top + slot.y - SLOT_HEIGHT / 2
  doc.setFillColor(...rgb(filled ? "#eff9f2" : "#f8faf9"))
  doc.setDrawColor(...rgb(filled ? "#bde0c9" : LINE))
  doc.setLineWidth(1)
  doc.roundedRect(x, y, SLOT_WIDTH, SLOT_HEIGHT, 6, 6, "FD")
  doc.setFontSize(15)
  doc.setFont("helvetica", "normal")
  doc.setTextColor(...rgb(INK))
  doc.text(slot.label, x + 16, y + SLOT_HEIGHT / 2, { baseline: "middle" })
  if (image) {
    const labelWidth = doc.getTextWidth(slot.label)
    const free = { x: x + 16 + labelWidth + 12, y: y + 4, w: SLOT_WIDTH - 32 - labelWidth - 140, h: SLOT_HEIGHT - 8 }
    if (free.w > 20) {
      const box = containedBox(image, free)
      doc.addImage(image.dataUrl, "PNG", box.x, box.y, box.w, box.h)
    }
  }
  doc.setFont("helvetica", filled ? "bold" : "normal")
  doc.setTextColor(...rgb(filled ? GREEN : WARNING_TEXT))
  doc.text(slot.model ?? slot.emptyText, x + SLOT_WIDTH - 16, y + SLOT_HEIGHT / 2, { align: "right", baseline: "middle", maxWidth: 220 })
}

function drawSection(doc: jsPDF, section: A03Section, top: number, last: boolean, drawing: RasterImage | null, slotImages: Map<string, RasterImage>) {
  const left = LEFT_COLUMN_WIDTH
  if (!last) {
    doc.setDrawColor(...rgb(LINE))
    doc.setLineWidth(1)
    doc.line(left, top + section.height, SHEET_WIDTH, top + section.height)
  }

  doc.setFillColor(...rgb(section.color))
  doc.roundedRect(left + 24, top + 18, 42, 30, 6, 6, "F")
  doc.setFont("helvetica", "bold")
  doc.setFontSize(15)
  doc.setTextColor(255, 255, 255)
  doc.text(section.port, left + 45, top + 33, { align: "center", baseline: "middle" })

  doc.setTextColor(...rgb(INK))
  doc.setFontSize(20)
  doc.text(section.title, left + 78, top + 33, { baseline: "middle" })

  if (section.cableNotIncluded) {
    doc.setFontSize(14)
    const w = doc.getTextWidth("Cable not included") + 28
    doc.setFillColor(...rgb(WARNING_BG))
    doc.roundedRect(left + 454 - w, top + 18, w, 30, 6, 6, "F")
    doc.setTextColor(...rgb(WARNING_TEXT))
    doc.text("Cable not included", left + 454 - w / 2, top + 33, { align: "center", baseline: "middle" })
  }
  doc.setFontSize(14)
  doc.setTextColor(...rgb(MUTED))
  doc.text(`${section.pin} PIN`, left + 535, top + 33, { align: "right", baseline: "middle", charSpace: 1 })

  if (drawing) doc.addImage(drawing.dataUrl, "PNG", left + SVG_LEFT, top + SVG_TOP, section.svgWidth, section.svgHeight)

  for (const slot of section.slots) {
    if (!slot.mark) continue
    const cx = left + slot.mark.x
    const cy = top + slot.mark.y
    doc.setFillColor(255, 255, 255)
    doc.circle(cx, cy, 12, "F")
    doc.setFillColor(...rgb(MARK_RED))
    doc.circle(cx, cy, 10, "F")
    doc.setDrawColor(255, 255, 255)
    doc.setLineWidth(2.4)
    doc.line(cx - 4, cy - 4, cx + 4, cy + 4)
    doc.line(cx + 4, cy - 4, cx - 4, cy + 4)
  }

  const label = `${section.cable.lengthMm ?? section.cable.defaultLengthMm} mm`
  doc.setFontSize(16)
  doc.setFont("helvetica", "bold")
  const pillWidth = doc.getTextWidth(label) + 28 + 18
  const pillX = left + section.pill.x - pillWidth / 2
  doc.setFillColor(...rgb(GREEN))
  doc.roundedRect(pillX, top + section.pill.y - 15, pillWidth, 30, 6, 6, "F")
  doc.setTextColor(255, 255, 255)
  doc.text(label, pillX + 14, top + section.pill.y, { baseline: "middle" })
  const caretX = pillX + pillWidth - 20
  doc.setFillColor(255, 255, 255)
  doc.triangle(caretX, top + section.pill.y - 2, caretX + 8, top + section.pill.y - 2, caretX + 4, top + section.pill.y + 3, "F")

  for (const slot of section.slots) drawSlot(doc, slot, left, top, slotImages.get(slot.id) ?? null)
}

export async function generateDiagramPdf({ fileName, sheet }: DiagramPdfInput) {
  const slotUrls = sheet.sections.flatMap(section => section.slots.map(slot => [slot.id, slot.imageUrl] as const))
  const [{ jsPDF }, logo, motor, sockets, drawings, slotImageList] = await Promise.all([
    import("jspdf"),
    loadImage("/system-diagrams/a03/logo.png", 198),
    loadImage(sheet.motorImageUrl, MOTOR_IMAGE_BOX.width),
    loadImage(SOCKET_IMAGE.src, SOCKET_IMAGE.width),
    Promise.all(sheet.sections.map(section => loadImage(section.svgDataUrl, section.svgWidth))),
    Promise.all(slotUrls.map(async ([id, url]) => [id, await loadImage(url, 80)] as const)),
  ])
  const slotImages = new Map(slotImageList.filter((entry): entry is readonly [string, RasterImage] => entry[1] !== null))

  const doc = new jsPDF({ unit: "pt", format: [SHEET_WIDTH, sheet.totalHeight], orientation: "portrait" })
  doc.setLineCap("round")

  // Header
  if (logo) doc.addImage(logo.dataUrl, "PNG", 28, 20, 198, 51)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(30)
  doc.setTextColor(...rgb(INK))
  doc.text("System diagram", SHEET_WIDTH / 2, 50, { align: "center", baseline: "middle" })
  doc.setFillColor(...rgb(GREEN))
  doc.rect(0, SHEET_HEADER_HEIGHT - 3, SHEET_WIDTH, 3, "F")

  // Left column, drawn in column coordinates offset by the header.
  const top = SHEET_HEADER_HEIGHT
  doc.setDrawColor(...rgb(LINE))
  doc.setLineWidth(1)
  doc.line(LEFT_COLUMN_WIDTH, top, LEFT_COLUMN_WIDTH, sheet.totalHeight)
  doc.setFontSize(21)
  doc.text(sheet.motorModel, 30, top + 24, { baseline: "middle" })
  if (motor) {
    const box = containedBox(motor, { x: MOTOR_IMAGE_BOX.left, y: top + MOTOR_IMAGE_BOX.top, w: MOTOR_IMAGE_BOX.width, h: MOTOR_IMAGE_BOX.height })
    doc.addImage(motor.dataUrl, "PNG", box.x, box.y, box.w, box.h)
  }
  doc.setFontSize(17)
  doc.text("Motor sockets", 30, top + 254, { baseline: "middle" })
  if (sockets) doc.addImage(sockets.dataUrl, "PNG", SOCKET_IMAGE.left, top + SOCKET_IMAGE.top, SOCKET_IMAGE.width, SOCKET_IMAGE.height)
  for (const leader of SOCKET_LEADERS) {
    doc.setDrawColor(...rgb(leader.color))
    doc.setLineWidth(3)
    const horizontal = leader.direction === "left" || leader.direction === "right"
    doc.line(leader.x, top + leader.y, horizontal ? leader.x + leader.length : leader.x, top + leader.y + (horizontal ? 0 : leader.length))
    drawArrowHead(doc, leader.direction, leader.x, top + leader.y, leader.length, leader.color)
  }
  for (const badge of SOCKET_BADGES) {
    doc.setFillColor(...rgb(badge.color))
    doc.roundedRect(badge.left, top + badge.top, 36, 26, 4, 4, "F")
    doc.setFontSize(13)
    doc.setFont("helvetica", "bold")
    doc.setTextColor(255, 255, 255)
    doc.text(badge.port, badge.left + 18, top + badge.top + 13, { align: "center", baseline: "middle" })
  }

  let y = top + CONFIG_BOX.top
  doc.setFontSize(12)
  doc.setTextColor(...rgb(GREEN))
  doc.text("CONFIGURATION", CONFIG_BOX.left, y + 8, { baseline: "middle", charSpace: 0.6 })
  doc.setFontSize(26)
  doc.setTextColor(...rgb(INK))
  doc.text(sheet.projectName, CONFIG_BOX.left, y + 42, { baseline: "middle", maxWidth: CONFIG_BOX.width })
  y += 80
  for (const spec of sheet.specs) {
    doc.setFontSize(15)
    doc.setFont("helvetica", "normal")
    doc.setTextColor(...rgb(MUTED))
    doc.text(spec.label, CONFIG_BOX.left, y + 18, { baseline: "middle" })
    doc.setFont("helvetica", "bold")
    doc.setTextColor(...rgb(INK))
    doc.text(spec.value, CONFIG_BOX.left + CONFIG_BOX.width, y + 18, { align: "right", baseline: "middle", maxWidth: 150 })
    doc.setDrawColor(...rgb(LINE))
    doc.setLineWidth(0.75)
    doc.line(CONFIG_BOX.left, y + 39, CONFIG_BOX.left + CONFIG_BOX.width, y + 39)
    y += 39
  }

  // Harness sections
  let sectionTop = top
  sheet.sections.forEach((section, index) => {
    drawSection(doc, section, sectionTop, index === sheet.sections.length - 1, drawings[index], slotImages)
    sectionTop += section.height
  })

  doc.save(fileName)
}
