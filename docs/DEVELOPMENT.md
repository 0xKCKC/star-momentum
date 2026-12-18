# 星勢 StarMomentum：開發與部署

## 更新排程

每日香港時間 08:00、16:00、24:00 自動更新及部署 Pages：由外部排程服務（cron-job.org）準時觸發 GitHub Actions。GitHub 自帶排程（07:47、15:47、23:47）實測會遲 3 至 7 小時，只作後備；若網站 6 小時內已更新，後備會自動跳過。

API 或驗證失敗時不會覆蓋上一份正常網站。

## 本機使用

```bash
pnpm install
pnpm run daily
pnpm dev
```

公開資料可以不帶 token 執行，但額度較低。需要時把 GitHub token 放入 `GITHUB_TOKEN` 環境變數。不要把 token 寫進程式或提交到 Git。

無網絡時可以建立明確標示的示例榜：

```bash
pnpm run daily:fixtures
```

## 驗證

```bash
pnpm test
pnpm build
```

## 每日資料流

1. 九組搜尋分別探索新項目、活躍項目及主要技術分類。
2. 合併並去除重複、fork 和 archived repository。
3. 與最近八日快照比較，計算增長和排名變化。
4. Top 50 交由 Jev 判斷分類和風險，再抽樣檢查加星帳戶及查找 Hacker News 帖子；任何一步失敗都只會略過該步。
5. 寫入 `public/data/current.json`、日期歷史、候選快照及 Markdown 日報。
6. 測試及建置全部通過後才提交資料並部署 Pages。

## GitHub Pages

把專案推到 GitHub 後，在 repository Settings 的 Pages 將來源設為 GitHub Actions。工作流亦可由 Actions 頁面手動執行。

若預設分支禁止 Actions bot 直接 push，請允許 `github-actions[bot]` 寫入資料，或把保存歷史步驟改為建立 pull request。

## 需要的 repository secrets

| Secret | 用途 | 沒有時 |
| --- | --- | --- |
| `TYPESAFE_API_KEY` | Jev 分類、風險提示和上手難度 | 改用關鍵字規則，不顯示上手難度 |
| `STAR_AUDIT_TOKEN` | 刷星抽樣（只讀公開資料的 fine-grained token） | 改用 Actions 自帶的 `GITHUB_TOKEN` |
| `DEEPSEEK_API_KEY` | 中文介紹和今日趨勢 | 顯示原文簡介，不顯示今日趨勢 |

各步驟的開關（例如 `JEV=off`、`DEEPSEEK=off`）和細節見 [方法與技術細節](METHODOLOGY.md)。
