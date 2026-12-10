export const MAX_DATASET_BYTES = 6_000_000

/** Reads a text data file as strict UTF-8 so mojibake is reported instead of silently imported. */
export async function readTextFile(file) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
  } catch {
    throw new Error('Text data files must use valid UTF-8 encoding. Re-save the file as UTF-8 and try again.')
  }
}

/** Base64-encodes a binary file in chunks (spreading a big array into fromCharCode overflows the stack). */
export async function fileToBase64(file) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  }
  return btoa(binary)
}

export function fileExtension(name) {
  return name.split('.').pop()?.toLowerCase() ?? ''
}
