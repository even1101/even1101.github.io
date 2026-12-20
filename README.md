# Game for 2D & 3D — even1101.github.io

免費網頁遊戲平台的原始碼。維護前先讀 [RULES.md](RULES.md)。push 到 `main` 後，GitHub Actions 會自動建置、檢查並發佈到 https://even1101.github.io/ 。檢查沒過就不會發佈，網站維持上一個正常版本。

## 資料夾

| 路徑 | 內容 |
|---|---|
| `games.json` | 所有遊戲的名稱、網址、四語介紹、封面、日期。首頁卡片、sitemap、llms.txt、結構化資料都從這裡產生 |
| `site/` | 網站原始檔。`site/index.html` 是首頁模板 |
| `site/<遊戲>/` | 每款遊戲一個資料夾（`index.html`、`cover.jpg`、`cover.webp`、`icon.png`），網址就是 `/<遊戲>/` |
| `site/images/` | 全站共用的圖示（網站的 favicon 和 apple-touch-icon） |
| `scripts/build.mjs` | 建置 + 檢查（不需要安裝任何套件） |
| `workers/sushi-relay/` | 排行榜上傳用的 Cloudflare Worker，由 Cloudflare 自動部署 |
| `.github/workflows/deploy.yml` | 自動建置與發佈 |
| `.devcontainer/` | VS Code 開發環境（Mac M1/M2/M3 與 Intel 都可用） |

`dist/` 是建置產物，不要放進 repo。

## 常用指令

```bash
npm run check     # 建置並檢查，有問題會列出來
npm run preview   # 建置後在 http://localhost:8080 預覽
npm run worker:dev  # 在本機跑排行榜 Worker（需要 .dev.vars 放 GITHUB_TOKEN，不要 commit）
```

## 規則

資料夾、網址、圖片、遊戲頁必備項目、新增遊戲流程、排行榜與 token 的完整規則都在 [RULES.md](RULES.md)。

## 排行榜

所有遊戲的成績都開在這個 repo 的 Issues，用標籤分開：`<slug>` 和 `<slug>:<難度>`（例如 `sushi-stealth:boss`）。標籤由 Worker 自動建立。新遊戲要排行榜時，在 `workers/sushi-relay/src/index.js` 的 `GAMES` 加一段。

GITHUB_TOKEN 只放在 Cloudflare 的 Secret（本機開發放 `.dev.vars`），絕不寫進任何會 commit 的檔案。

## 換成自己的網域

把 `games.json` 的 `site.url` 改成新網址，建置時會自動替換所有頁面、sitemap、robots.txt 裡的網址。另外要改：`workers/sushi-relay/wrangler.jsonc` 的 `ALLOW_ORIGIN`，以及 GitHub 的 Settings → Pages → Custom domain。
