const CACHE_NAME = "junrei-v11";

// 4県のアイコン一覧ページ
const ICON_PAGES = [
  "icon/tokushima-icon.html",
  "icon/kochi-icon.html",
  "icon/ehime-icon.html",
  "icon/kagawa-icon.html"
];

// 静的ファイル（実際のフォルダ内のファイル名に完全一致）
const STATIC_FILES = [
  "./",
  "index.html",
  "manner.html",
  "offline.html",
  "manifest.json",
  "script.js",

  // CSS（7ファイル）
  "css/style.css",
  "css/style-icon.css",
  "css/manner.css",
  "css/tokushima.css",
  "css/kochi.css",
  "css/ehime.css",
  "css/kagawa.css",

  // 画像（5ファイル：favicon.png を追加）
  "images/favicon.png",
  "images/180-icon.png",
  "images/192-icon.png",
  "images/512-icon.png",
  "images/overview-map-01.png",

  // 県別アイコン一覧ページ
  ...ICON_PAGES
];

// 一覧HTMLから全88ヶ所の本物のファイルパスを自動抽出してキャッシュ！
async function cacheAllAssets() {
  const cache = await caches.open(CACHE_NAME);

  // 1. まず基本ファイルと4県一覧をキャッシュ
  await cache.addAll(STATIC_FILES);

  // 2. 4県一覧のHTMLから data-file のパスを自動抽出
  const templeFiles = new Set();
  for (const page of ICON_PAGES) {
    const res = await fetch(page);
    const html = await res.text();
    const matches = html.matchAll(/data-file=["']([^"']+)["']/g);
    for (const match of matches) {
      // "../Awa/..." のように先頭に "../" が付いていてもルート基準のパスに整える
      const cleanPath = match[1].replace(/^\.\.\//, "");
      templeFiles.add(cleanPath);
    }
  }

  // 3. 抽出した全88札所のHTMLを一括キャッシュ
  if (templeFiles.size > 0) {
    await cache.addAll(Array.from(templeFiles));
  }
}

// インストール
self.addEventListener("install", event => {
  self.skipWaiting();
  event.waitUntil(cacheAllAssets());
});

// fetch（キャッシュ優先 → ネット → オフライン時はoffline.html）
self.addEventListener("fetch", event => {
  if (!event.request.url.startsWith("http")) return;

  // 天気API（open-meteo）は常に最新を取得し、オフライン時は失敗させる
  if (event.request.url.includes("open-meteo.com")) {
    event.respondWith(fetch(event.request));
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      return (
        cached ||
        fetch(event.request)
          .then(res => {
            // 正常なレスポンスのみキャッシュ保存
            if (res && res.status === 200 && res.type === "basic") {
              const resClone = res.clone();
              caches.open(CACHE_NAME).then(cache => {
                cache.put(event.request, resClone);
              });
            }
            return res;
          })
          .catch(() => {
            if (event.request.mode === "navigate") {
              return caches.match("offline.html");
            }
          })
      );
    })
  );
});

// 古いキャッシュ削除
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.map(key => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      )
    ).then(() => self.clients.claim())
  );
});
