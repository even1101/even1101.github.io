# 維護規則

這份是 even1101.github.io 的完整規則。標 ✅ 的項目，`scripts/build.mjs` 會自動檢查，不符合就不會發佈。

---

## 1. 資料夾結構

```
even1101.github.io/
├─ games.json                 所有遊戲的資料（名稱、網址、四語介紹、封面、日期）
├─ site/                      網站原始檔，發佈時原樣複製
│  ├─ index.html              首頁模板（遊戲卡片由 games.json 產生）
│  ├─ privacy.html            隱私權政策
│  ├─ ads.txt                 AdSense 授權檔
│  ├─ robots.txt              搜尋引擎規則
│  ├─ google…….html           Search Console 驗證檔（不要修改、不要刪除）
│  ├─ images/                 只放全站共用的圖
│  │  ├─ favicon.svg          網站分頁小圖示（遊戲手把）
│  │  └─ apple-touch-icon.png 加到手機主畫面的網站圖示（180×180）
│  └─ <遊戲>/                 每款遊戲一個資料夾，所有檔案都放在裡面
│     ├─ index.html
│     ├─ cover.jpg            分享卡片與首頁卡片用的封面
│     ├─ cover.webp           同一張封面的 webp 版
│     └─ icon.png             這款遊戲加到手機主畫面時的圖示（180×180）
├─ workers/<名稱>/            Cloudflare Worker，一個 Worker 一個資料夾
├─ scripts/                   建置、檢查、預覽
├─ .github/workflows/         自動發佈
└─ .devcontainer/             VS Code 開發環境
```

- `sitemap.xml`、`llms.txt` 和首頁的遊戲卡片都是自動產生的，**不要手動建立或修改**。
- `dist/` 是建置產物，不會進 repo。

## 2. 網址

- ✅ 遊戲資料夾名稱（slug）只用小寫英文、數字和連字號，例如 `ninja-run`。
- ✅ 遊戲網址就是 `/<slug>/`，結尾一定有 `/`。
- **網址一旦公開就永遠不改**。改了會讓已分享的連結和搜尋排名歸零。真的要改，舊網址要留一頁轉址。
- 遊戲裡的連結和資源一律用相對路徑或 `/` 開頭的路徑，不要寫死 `https://even1101.github.io`。canonical、og:image、結構化資料例外，這些必須是完整網址。

## 3. 圖片

- ✅ 遊戲自己的圖放在遊戲資料夾裡，不放 `images/`。`images/` 只放代表整個網站的圖，例如遊戲手把圖示。
- ✅ 每款遊戲必須有封面 `cover.jpg`（或 `.png`），建議再附一份 `cover.webp` 讓首頁載入更快。
- ✅ 封面尺寸 **1200×630**（1.91:1）最好，1200×600 也接受。
- ✅ 每張封面不超過 500 KB。jpg 品質 80 左右通常就夠。
- ✅ 每款遊戲必須有自己的 `icon.png`（180×180 PNG，正方形、不用自己做圓角，手機會自動裁成圓角）。
- 封面要能讓人一眼看出玩法，不要放太多小字；分享到 LINE、FB 時圖會被縮小。
- 每張圖都要寫替代文字（alt），四種語言都要，填在 `games.json` 的 `alt`。

## 4. 每款遊戲頁必備（`site/<slug>/index.html`）

| 項目 | 說明 |
|---|---|
| ✅ `<title>` | 遊戲名稱加一句說明，例如 `壽司大逃亡 Sushi Stealth｜免費 3D 網頁潛行逃脫遊戲` |
| ✅ meta description | 30 字以上，說清楚玩什麼、怎麼玩 |
| ✅ canonical | `<link rel="canonical" href="https://even1101.github.io/<slug>/">` |
| ✅ og:image | 必須等於這款遊戲的 `cover.jpg` 完整網址 |
| ✅ apple-touch-icon | `<link rel="apple-touch-icon" href="/<slug>/icon.png">`，必須是這款遊戲自己的圖示 |
| ✅ 結構化資料 | 要有 `"@type": "VideoGame"` |
| ✅ 只有一個 `<!DOCTYPE html>` | 防止兩份檔案黏在一起 |
| ✅ JavaScript 沒有語法錯誤 | |
| ✅ 站內連結和圖片都存在 | |
| 建議 | 常見問題（FAQ）、四語切換、最後更新日期、不執行 JavaScript 時也看得到的介紹文字 |

## 5. games.json

```jsonc
{
  "slug": "ninja-run",              // 和資料夾名稱相同
  "path": "/ninja-run/",
  "added": "2027-01-15",            // 上線日期，之後不再改
  "updated": "2027-01-15",          // 每次更新遊戲就改成當天，sitemap 會用到
  "cover": "/ninja-run/cover.jpg",
  "coverWebp": "/ninja-run/cover.webp",
  "coverSize": [1200, 630],
  "icon": "/ninja-run/icon.png",
  "genre": "Action",
  "platforms": ["Web browser", "PC", "Mobile"],
  "text": {
    "zh": { "name": "", "tag": "", "title": "", "desc": "", "alt": "", "faq": "" },
    "en": { ... }, "ja": { ... }, "ko": { ... }
  },
  "llmsSummary": "給 AI 看的一段介紹（中英）",
  "llmsFacts": ["給 AI 看的重點，一行一點"]
}
```

- ✅ 四種語言（zh、en、ja、ko）每個欄位都要填。
- ✅ `desc` 介於 30～300 字。
- 各語言要用**當地自然的說法**寫，不要逐字翻譯。
- `faq` 是首頁「目前有哪些遊戲？」那題的答案裡，介紹這款遊戲的那一句。
- 更新遊戲時記得改 `updated`；網站整體有改動時改 `site.updated`。

## 6. 新增遊戲的流程

1. 建立 `site/<slug>/`，放入 `index.html`、`cover.jpg`、`cover.webp`、`icon.png`。
2. 在 `games.json` 的 `games` 加一段，照 sushi-stealth 那段複製後修改。
3. 需要排行榜的話，在 `workers/sushi-relay/src/index.js` 的 `GAMES` 加一段。
4. 本機執行 `npm run check`（或直接 push，讓 GitHub 檢查）。
5. push 到 `main`。到 Actions 分頁確認是綠色勾勾。
6. 到 Search Console 的「網址審查」貼上新遊戲網址，按「要求建立索引」。

## 7. 排行榜

- 所有遊戲的成績都開在這個 repo 的 Issues。
- 每筆成績有兩個標籤：`<slug>` 和 `<slug>:<難度>`，例如 `sushi-stealth:boss`。標籤由 Worker 自動建立。
- issue 標題格式：`遊戲名｜難度-秒數-名字`。
- 遊戲讀取排行榜時，只抓自己難度標籤的 issue，不會混到別款遊戲。
- 一般的意見回報 issue 不要貼遊戲標籤，就不會出現在排行榜。
- 不要手動修改成績 issue 的內文，裡面藏有遊戲讀取用的資料（`<!-- sushi-score … -->`）。

## 8. 安全

- `GITHUB_TOKEN` 只放在 Cloudflare 的 Secret；本機測試放 `workers/<名稱>/.dev.vars`（已被 `.gitignore` 排除）。**絕不寫進任何會 commit 的檔案。**
- 這把 token 只開這個 repo 的 **Issues: Read and write**，永遠不要加 Contents 等其他權限。
- 本機測試用另一把同樣權限的 token，外洩時撤銷它不影響線上。
- token 到期前，到 GitHub 按 Regenerate，再更新 Cloudflare 的 Secret。

## 9. 發佈

- push 到 `main` 就會自動建置、檢查、發佈，約 1 分鐘。
- 檢查失敗就不發佈，網站維持上一個正常版本。到 Actions 分頁看錯誤訊息。
- 只改到 `workers/` 時不會重新發佈網站；Worker 由 Cloudflare 自己部署。
- commit 訊息用英文，例如 `Add Ninja Run game`、`Update Sushi Stealth voice lines`。

## 10. 廣告與搜尋

- `ads.txt` 和 `robots.txt` 必須在網站最上層，也就是 `site/` 裡。
- `ads.txt` 內容：`google.com, pub-8400003832443533, DIRECT, f08c47fec0942fa0`
- Search Console 的驗證檔放在 `site/`，永久保留。
- 換成自己的網域時：改 `games.json` 的 `site.url`，網址會在建置時自動替換；另外要改 `workers/sushi-relay/wrangler.jsonc` 的 `ALLOW_ORIGIN`，以及 GitHub 的 Settings → Pages → Custom domain。
