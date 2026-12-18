// House style for generated Chinese text. Introductions are written by a model one at a time,
// so wording and spacing drift between them; this makes them read as one publication:
// Hong Kong written terms, and a half-width space between Chinese and Latin letters or digits.

/** Mainland or Taiwan terms and their Hong Kong written equivalents. Longer terms first. */
const TERMS: Array<[string, string]> = [
  ['應用程序', '應用程式'],
  ['源代碼', '原始碼'],
  ['數據庫', '資料庫'],
  ['文件夾', '資料夾'],
  ['服務器', '伺服器'],
  ['源碼', '原始碼'],
  ['代碼', '程式碼'],
  ['緩存', '快取'],
  ['無需', '毋須'],
  ['無須', '毋須'],
  ['視頻', '影片'],
  ['默認', '預設'],
  ['鏈接', '連結'],
  ['登錄', '登入'],
  ['屏幕', '螢幕'],
  ['內存', '記憶體'],
  ['搜索', '搜尋'],
  ['信息', '資訊'],
  ['實時', '即時'],
  ['界面', '介面'],
  ['軟體', '軟件'],
  ['硬體', '硬件']
]

const CJK = '\\u3400-\\u4dbf\\u4e00-\\u9fff\\uf900-\\ufaff'
const LATIN = 'A-Za-z0-9'

export function polishChinese(text: string): string {
  let result = text
  for (const [from, to] of TERMS) result = result.split(from).join(to)
  return result
    .replace(new RegExp(`([${CJK}])([${LATIN}])`, 'g'), '$1 $2')
    .replace(new RegExp(`([${LATIN}%])([${CJK}])`, 'g'), '$1 $2')
    // No space between Chinese text and full-width punctuation.
    .replace(/ +([，。、；：！？（）「」『』])/g, '$1')
    .replace(/([（「『]) +/g, '$1')
    .replace(/ {2,}/g, ' ')
    .trim()
}
