/** Page geometry at 96 dpi (CSS pixels). */
export const PAGE_SIZES = {
  a4: { label: 'A4', width: 794, height: 1123 },
  letter: { label: 'Letter', width: 816, height: 1056 },
  legal: { label: 'Legal', width: 816, height: 1344 },
  a3: { label: 'A3', width: 1123, height: 1587 },
  a5: { label: 'A5', width: 559, height: 794 },
}

export const MARGINS = { normal: 96, narrow: 48 }

export function pageGeometry({ pageSize, orientation, margins }) {
  const base = PAGE_SIZES[pageSize] ?? PAGE_SIZES.a4
  const landscape = orientation === 'landscape'
  return {
    label: base.label,
    width: landscape ? base.height : base.width,
    height: landscape ? base.width : base.height,
    margin: MARGINS[margins] ?? MARGINS.normal,
    marginInches: margins === 'narrow' ? '0.5in' : '1in',
    landscape,
  }
}
