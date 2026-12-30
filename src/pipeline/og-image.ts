import type { RankingDocument } from '../domain/repository'
import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH, escapeHtml, hongKongDateTime } from './site-pages'

// The 1200×630 social preview image: today's Top 5. Text is drawn with a subset of Noto Sans TC
// committed under assets/fonts (SIL Open Font License); the subset only holds the fixed Chinese
// text below, so any new Chinese wording must be added to FONT_CHARACTERS and the font rebuilt.
// Repository names are always ASCII.

/** Chinese characters in the subset fonts. Rebuild assets/fonts when this changes. */
export const FONT_CHARACTERS = '星勢今日上升最快的開源項目年月香港時間更新每三次排行榜第名中文介紹'

const BG = '#0d1117'
const SURFACE = '#161b22'
const TEXT = '#e6edf3'
const MUTED = '#9198a1'
const ACCENT = '#3fb950'

function fit(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`
}

export function ogImageSvg(document: RankingDocument): string {
  const rows = document.repositories.slice(0, 5).map((repository, index) => {
    const y = 270 + index * 68
    const growth = repository.signals.stars24h === null ? '' : `+${repository.signals.stars24h.toLocaleString('en-US')} / 24h`
    return [
      `<rect x="60" y="${y - 44}" width="1080" height="58" rx="10" fill="${SURFACE}"/>`,
      `<text x="88" y="${y}" font-size="30" font-weight="700" fill="${ACCENT}">${index + 1}</text>`,
      `<text x="134" y="${y}" font-size="30" font-weight="700" fill="${TEXT}">${escapeHtml(fit(repository.fullName, 46))}</text>`,
      `<text x="1112" y="${y}" font-size="26" font-weight="400" fill="${MUTED}" text-anchor="end">${escapeHtml(growth)}</text>`
    ].join('')
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" viewBox="0 0 ${OG_IMAGE_WIDTH} ${OG_IMAGE_HEIGHT}" font-family="Noto Sans TC">
<rect width="100%" height="100%" fill="${BG}"/>
<rect x="0" y="0" width="${OG_IMAGE_WIDTH}" height="8" fill="${ACCENT}"/>
<text x="60" y="84" font-size="34" font-weight="700" fill="${ACCENT}">星勢 StarMomentum</text>
<text x="1140" y="84" font-size="24" font-weight="400" fill="${MUTED}" text-anchor="end">${escapeHtml(hongKongDateTime(document.generatedAt))} 香港時間更新</text>
<text x="60" y="168" font-size="52" font-weight="700" fill="${TEXT}">今日上升最快的 GitHub 開源項目</text>
${rows}
<text x="60" y="${OG_IMAGE_HEIGHT - 28}" font-size="22" font-weight="400" fill="${MUTED}">0xkckc.github.io/star-momentum · 每日三次更新</text>
</svg>`
}

/** Renders the SVG to PNG with resvg, using only the committed subset fonts. */
export async function renderOgImage(svg: string, fontFiles: string[]): Promise<Buffer> {
  const { Resvg } = await import('@resvg/resvg-js')
  const resvg = new Resvg(svg, {
    font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Noto Sans TC' },
    fitTo: { mode: 'width', value: OG_IMAGE_WIDTH }
  })
  return resvg.render().asPng()
}
