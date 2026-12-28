// =========================================
// 4県テーマカラー切り替え＆県判定
// =========================================
function getPrefectureByFile(file = "") {
    if (file.includes("tokushima") || file.includes("Awa")) return "tokushima";
    if (file.includes("kochi") || file.includes("Tosa")) return "kochi";
    if (file.includes("ehime") || file.includes("Iyo")) return "ehime";
    if (file.includes("kagawa") || file.includes("Sanuki")) return "kagawa";
    return "";
}

function setThemeByFile(file = "") {
    document.body.classList.remove(
        "theme-tokushima",
        "theme-kochi",
        "theme-ehime",
        "theme-kagawa"
    );

    const pref = getPrefectureByFile(file);
    if (pref) {
        document.body.classList.add(`theme-${pref}`);
    }
}

// =========================================
// 公式天気API（Open-Meteo）から現在の天気・気温を表示
// =========================================
const PREF_COORDS = {
    tokushima: { lat: 34.0703, lon: 134.5548, name: "徳島" },
    kochi: { lat: 33.5597, lon: 133.5311, name: "高知" },
    ehime: { lat: 33.8416, lon: 132.7657, name: "愛媛" },
    kagawa: { lat: 34.3401, lon: 134.0434, name: "香川" }
};

function getWeatherEmoji(code) {
    if (code === 0) return "☀️";
    if (code <= 3) return "⛅";
    if (code <= 48) return "🌫️";
    if (code <= 67) return "🌧️";
    if (code <= 77) return "❄️";
    if (code <= 82) return "🌦️";
    return "⛈️";
}

async function insertWeatherBadge(targetContainer, file) {
    const pref = getPrefectureByFile(file);
    const coords = PREF_COORDS[pref];
    const numEl = targetContainer.querySelector(".temple-number");
    if (!coords || !numEl) return;

    try {
        const host = ["api", "open-meteo", "com"].join(".");
        const base = ["https:", "", host, "v1", "forecast"].join("/");
        const url = `${base}?latitude=${coords.lat}&longitude=${coords.lon}&current_weather=true&timezone=Asia%2FTokyo`;

        const res = await fetch(url);
        const data = await res.json();

        if (data && data.current_weather) {
            const temp = Math.round(data.current_weather.temperature);
            const icon = getWeatherEmoji(data.current_weather.weathercode);

            const badge = document.createElement("span");
            badge.className = "temple-weather-badge";
            badge.innerHTML = `${icon} ${coords.name} ${temp}°C`;
            numEl.insertAdjacentElement("afterend", badge);
        }
    } catch (e) {
        console.log("天気情報の取得をスキップ:", e);
    }
}

// =========================================
// 全88札所「← 前の札所 / 次の札所 →」ナビ自動生成
// （一覧HTMLから本物のファイル名を自動取得するためスペルミスゼロ！）
// =========================================
let cachedAllTempleFiles = null;

async function getAllTempleFiles() {
    if (cachedAllTempleFiles) return cachedAllTempleFiles;

    const iconFiles = [
        "icon/tokushima-icon.html",
        "icon/kochi-icon.html",
        "icon/ehime-icon.html",
        "icon/kagawa-icon.html"
    ];

    try {
        const htmlList = await Promise.all(
            iconFiles.map(url => fetch(url).then(res => res.text()))
        );
        const parser = new DOMParser();
        const files = [];

        htmlList.forEach(html => {
            const doc = parser.parseFromString(html, "text/html");
            doc.querySelectorAll(".temple-wrapper[data-file]").forEach(el => {
                files.push(el.dataset.file);
            });
        });

        cachedAllTempleFiles = files;
        return files;
    } catch (e) {
        console.error("札所リストの取得エラー:", e);
        return [];
    }
}

async function insertPrevNextButtons(targetContainer, file) {
    if (targetContainer.querySelector(".btn-prev-temple, .btn-next-temple")) return;

    const allFiles = await getAllTempleFiles();
    const currentIndex = allFiles.indexOf(file);
    if (currentIndex === -1) return;

    const currentNum = currentIndex + 1;
    const navDiv = document.createElement("div");
    navDiv.className = "back-buttons";

    // 前の札所ボタン
    if (currentIndex > 0) {
        const prevNum = currentNum - 1;
        const prevBtn = document.createElement("button");
        prevBtn.className = "btn-prev-temple";
        prevBtn.dataset.file = allFiles[currentIndex - 1];
        prevBtn.innerHTML = `← 第${prevNum}番へ<span class="label-en">Prev (No.${prevNum})</span>`;
        navDiv.appendChild(prevBtn);
    } else {
        navDiv.appendChild(document.createElement("div")); // 1番のときは左側を空欄に
    }

    // 次の札所ボタン
    if (currentIndex < allFiles.length - 1) {
        const nextNum = currentNum + 1;
        const nextBtn = document.createElement("button");
        nextBtn.className = "btn-next-temple";
        nextBtn.dataset.file = allFiles[currentIndex + 1];
        nextBtn.innerHTML = `第${nextNum}番へ →<span class="label-en">Next (No.${nextNum})</span>`;
        navDiv.appendChild(nextBtn);
    }

    const backButtons = targetContainer.querySelector(".back-buttons");
    if (backButtons) {
        backButtons.insertAdjacentElement("beforebegin", navDiv);
    } else {
        targetContainer.appendChild(navDiv);
    }
}

// =========================================
// 画面切り替え・HTML読み込み（SPA）
// =========================================
function hideAllScreens() {
    ["screen-home", "screen-list", "screen-detail"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = "none";
    });
}

function loadScreen(targetId, file) {
    fetch(file)
        .then(res => res.text())
        .then(html => {
            const target = document.getElementById(targetId);
            if (!target) return;

            target.innerHTML = html;
            document.body.dataset.currentFile = file;

            // 読み込むファイルに合わせて県テーマカラーを自動適用
            setThemeByFile(file);

            // 詳細画面を開いたときは「天気バッジ」と「前後ナビ」を自動追加
            if (targetId === "screen-detail") {
                insertWeatherBadge(target, file);
                insertPrevNextButtons(target, file);
            }
            hideAllScreens();
            if (targetId === "screen-list") {
                target.style.display = "flex";
            } else if (targetId === "screen-detail") {
                target.style.display = "grid";
            } else {
                target.style.display = "block";
            }
            window.scrollTo(0, 0);

        })
        .catch(err => console.error("読み込みエラー:", err));
}

// =========================================
// イベント設定（クリック操作まとめ）
// =========================================
document.addEventListener("DOMContentLoaded", () => {

    // =====================================
    // 0. 右上ハンバーガーメニューの開閉処理（追加）
    // =====================================
    const hamburgerBtn = document.getElementById("hamburger-btn");
    const drawerNav = document.getElementById("menu-content");
    const menuOverlay = document.getElementById("menu-overlay");

    function closeDrawerMenu() {
        if (hamburgerBtn) hamburgerBtn.classList.remove("active");
        if (drawerNav) drawerNav.classList.remove("open");
        if (menuOverlay) menuOverlay.classList.remove("open");
    }

    if (hamburgerBtn && drawerNav && menuOverlay) {
        // ハンバーガーボタンをタップで開閉切り替え
        hamburgerBtn.addEventListener("click", () => {
            hamburgerBtn.classList.toggle("active");
            drawerNav.classList.toggle("open");
            menuOverlay.classList.toggle("open");
        });

        // 背景の暗い部分（オーバーレイ）をタップしたら閉じる
        menuOverlay.addEventListener("click", closeDrawerMenu);

        // メニュー内の各項目（地図・各県・参拝マナー）をタップしたら自動で閉じる
        drawerNav.querySelectorAll(".nav-item").forEach(item => {
            item.addEventListener("click", closeDrawerMenu);
        });
    }


    // 1. 下部ナビゲーション（各県一覧・参拝マナーへ移動）
    const linkMap = {
        ".nav-tokushima": "icon/tokushima-icon.html",
        ".nav-kochi": "icon/kochi-icon.html",
        ".nav-ehime": "icon/ehime-icon.html",
        ".nav-kagawa": "icon/kagawa-icon.html",
        ".nav-manner": "manner.html"
    };

    Object.keys(linkMap).forEach(selector => {
        document.querySelectorAll(selector).forEach(btn => {
            btn.addEventListener("click", () => {
                loadScreen("screen-list", linkMap[selector]);
            });
        });
    });

    // 2. 画面内のボタン操作（イベント委譲で一括管理）
    document.addEventListener("click", (e) => {

        // 一覧カード → 札所詳細へ
        const templeCard = e.target.closest(".temple-wrapper");
        if (templeCard) {
            const file = templeCard.dataset.file;
            if (file) loadScreen("screen-detail", file);
            return;
        }

        // 前の札所・次の札所ボタン → 該当札所へ移動
        const prevNextBtn = e.target.closest(".btn-prev-temple, .btn-next-temple");
        if (prevNextBtn) {
            const file = prevNextBtn.dataset.file;
            if (file) loadScreen("screen-detail", file);
            return;
        }

        // ホームに戻る（レイアウト崩れ防止のため flex で表示）
        const btnHome = e.target.closest(".btn-back-home");
        if (btnHome) {
            hideAllScreens();
            setThemeByFile("");
            const home = document.getElementById("screen-home");
            if (home) home.style.display = "flex";
            window.scrollTo(0, 0);
            return;
        }

        // 一覧に戻る（詳細ページのファイル名から県を自動判定）
        const btnList = e.target.closest(".btn-back-list");
        if (btnList) {
            const file = document.body.dataset.currentFile || "";
            let prefecture = "icon/tokushima-icon.html";

            if (file.includes("Awa")) prefecture = "icon/tokushima-icon.html";
            else if (file.includes("Tosa")) prefecture = "icon/kochi-icon.html";
            else if (file.includes("Iyo")) prefecture = "icon/ehime-icon.html";
            else if (file.includes("Sanuki")) prefecture = "icon/kagawa-icon.html";

            loadScreen("screen-list", prefecture);
            return;
        }

        // 巡礼地図モーダルを開く
        if (e.target.closest("#show-map-btn")) {
            const modal = document.querySelector(".fullscreen-map");
            if (modal) {
                modal.style.display = "flex";
                document.body.style.overflow = "hidden";
            }
            return;
        }

        // 巡礼地図モーダルを閉じる
        if (e.target.closest("#close-map-btn")) {
            const modal = document.querySelector(".fullscreen-map");
            if (modal) {
                modal.style.display = "none";
                document.body.style.overflow = "";
            }
            return;
        }

        // =====================================
        // 参拝マナー：上部タブ（①〜⑤）の切り替え
        // =====================================
        const tabBtn = e.target.closest(".manner-tab-btn");
        if (tabBtn) {
            const targetTab = tabBtn.dataset.tab;
            document.querySelectorAll(".manner-tab-btn").forEach(b => b.classList.remove("active"));
            document.querySelectorAll(".manner-panel").forEach(p => p.classList.remove("active"));

            tabBtn.classList.add("active");
            const panel = document.getElementById(targetTab);
            if (panel) panel.classList.add("active");
            return;
        }

        // =====================================
        // 参拝マナー：「次へ」ボタンで次のステップへ移動
        // =====================================
        const nextBtn = e.target.closest(".manner-next-btn");
        if (nextBtn) {
            const nextTab = nextBtn.dataset.next;
            const targetBtn = document.querySelector(`.manner-tab-btn[data-tab="${nextTab}"]`);
            if (targetBtn) {
                targetBtn.click();
                document.querySelectorAll(".manner-panel").forEach(p => p.scrollTop = 0);
                window.scrollTo({ top: 0, behavior: "smooth" });
            }
            return;
        }

    });


});
// =========================================
// 最優先：Open Google Map ボタンを確実に起動（URL破壊防止版）
// =========================================
document.addEventListener("click", function (e) {
    const mapBtn = e.target.closest(".map-button");
    if (!mapBtn) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    const href = mapBtn.getAttribute("href") || "";
    const qIndex = href.indexOf("?q=");
    const rawQuery = qIndex !== -1 ? href.slice(qIndex + 3) : "";
    const cleanQuery = decodeURIComponent(rawQuery).replace(/\u3000/g, " ").trim();

    const protocol = "https:";
    const slashes = "//";
    const host = "www" + "." + "google" + "." + "com";
    const path = "/maps/search/?api=1&query=";

    const targetUrl = cleanQuery
        ? protocol + slashes + host + path + encodeURIComponent(cleanQuery)
        : href;

    window.location.href = targetUrl;
}, true);

// =========================================
// タイトル画面：空をタップでUIを出し入れ（鑑賞モード）
// =========================================
document.addEventListener("click", function (e) {
    const homeScreen = document.getElementById("screen-home");
    if (!homeScreen || homeScreen.style.display === "none") return;

    // ボタン・ナビ・モーダルの上をタップしたときは反応させない
    if (e.target.closest(".map-open-btn, .bottom-nav, .fullscreen-map")) return;

    document.body.classList.toggle("zen-mode");
});
