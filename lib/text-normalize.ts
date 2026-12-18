/**
 * Text handling for catalog names.
 *  - `normalizeKey` is the single comparison form: case-, whitespace- and "space around hyphen"-insensitive.
 *  - `formatDisplay` is how a name is stored and shown: first letter capital, the rest lower case,
 *    except acronyms from the exception list and model codes (any word containing a digit).
 */

export const ACRONYM_EXCEPTIONS: Record<string, string> = {
  uart: "UART",
  can: "CAN",
  "can bus": "CAN bus",
  ip65: "IP65",
  ip66: "IP66",
  ip67: "IP67",
  ip68: "IP68",
  lcd: "LCD",
  led: "LED",
  tft: "TFT",
  gps: "GPS",
  usb: "USB",
  hmi: "HMI",
  isis: "ISIS",
  jis: "JIS",
  rpm: "RPM",
  oem: "OEM",
  iot: "IoT",
  "4g": "4G",
  bluetooth: "Bluetooth",
  ananda: "Ananda",
}

export function normalizeKey(input: string | null | undefined): string {
  return String(input ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+/g, " ")
    .trim()
}

function formatWord(word: string): string {
  const lower = word.toLowerCase()
  if (ACRONYM_EXCEPTIONS[lower]) return ACRONYM_EXCEPTIONS[lower]
  if (/\d/.test(word)) return word.toUpperCase()
  return lower
}

export function formatDisplay(input: string | null | undefined): string {
  const collapsed = String(input ?? "").normalize("NFKC").replace(/\s*-\s*/g, "-").replace(/\s+/g, " ").trim()
  if (!collapsed) return ""
  // Multi-word exceptions such as "CAN bus" are matched before word-by-word formatting.
  let text = collapsed
  const phrases = Object.keys(ACRONYM_EXCEPTIONS).filter((k) => k.includes(" "))
  for (const phrase of phrases) {
    text = text.replace(new RegExp(`\\b${phrase}\\b`, "gi"), (m) => `\u0000${m.toLowerCase()}\u0000`)
  }
  const out = text
    .split(" ")
    .map((chunk) => {
      if (chunk.includes("\u0000")) {
        return chunk.replace(/\u0000([^\u0000]+)\u0000/g, (_, p: string) => ACRONYM_EXCEPTIONS[p] ?? p)
      }
      return chunk.split("-").map(formatWord).join("-")
    })
    .join(" ")
  return out.charAt(0).toUpperCase() + out.slice(1)
}
