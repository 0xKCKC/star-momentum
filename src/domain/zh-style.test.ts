import { describe, expect, it } from 'vitest'
import { polishChinese } from './zh-style'

describe('polishChinese', () => {
  it('uses Hong Kong written terms', () => {
    expect(polishChinese('無需服務器，支援緩存與源代碼搜索；無須登錄')).toBe('毋須伺服器，支援快取與原始碼搜尋；毋須登入')
  })

  it('puts one half-width space between Chinese and Latin letters or digits', () => {
    expect(polishChinese('PaperDraw是由Claude Code、Qwen-SVG以純代碼生成')).toBe('PaperDraw 是由 Claude Code、Qwen-SVG 以純程式碼生成')
    expect(polishChinese('Opensky 是開源的，支援36國')).toBe('Opensky 是開源的，支援 36 國')
    expect(polishChinese('速度提升50%以上')).toBe('速度提升 50% 以上')
  })

  it('keeps full-width punctuation tight', () => {
    expect(polishChinese('支援 iOS （需 26 或以上） ，並提供「 GUI 」')).toBe('支援 iOS（需 26 或以上），並提供「GUI」')
  })
})
