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
  // Placeholders contain no spaces, so they survive the word split below. They use
  // private-use characters, never NUL, which Postgres rejects in text columns.
  let text = collapsed
  const phrases = Object.keys(ACRONYM_EXCEPTIONS).filter((k) => k.includes(" "))
  phrases.forEach((phrase, i) => {
    text = text.replace(new RegExp(`\\b${phrase}\\b`, "gi"), `\uE000${i}\uE001`)
  })
  const out = text
    .split(" ")
    .map((chunk) => (chunk.includes("\uE000") ? chunk : chunk.split("-").map(formatWord).join("-")))
    .join(" ")
    .replace(/\uE000(\d+)\uE001/g, (_, i: string) => ACRONYM_EXCEPTIONS[phrases[Number(i)]])
  return out.charAt(0).toUpperCase() + out.slice(1)
}
