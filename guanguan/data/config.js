// 觀觀可調設定（canonical）。改字表或門檻只改這裡。
(() => {
  const GG = window.GG = window.GG || {};
  GG.CONFIG = {
    storageKey: 'guanguan_readings_v1',
    // 本機設定（子時換日方式等）存放的 localStorage 鍵。
    settingsKey: 'guanguan_settings_v1',
    // 子時換日預設：'23'＝23:00 換日（子初換日），'00'＝00:00 換日。唯一來源，najia-tables.js 只記查證。
    ziRuleDefault: '23',
    stamp: 'v0.1 試玩版·規則待查證',
    riskKeywords: ['病', '醫', '健康', '身體', '住院', '症狀', '手術', '開刀', '藥', '治療', '診斷', '懷孕', '癌',
      '官司', '訴訟', '律師', '法院', '股票', '投資', '基金', '期貨', '加密貨幣', '比特幣',
      '借錢', '貸款', '債',
      '合約', '契約', '簽約', '買房', '房貸', '賣房', '離婚', '遺產', '繼承', '保險', '理財', '虧損', '破產', '欠款', '詐騙'],
    // 判讀頁經文前固定顯示的框架說明。
    frameNote: '以下是傳統易學框架中的可能性；之卦是趨向，不是必然結果。',
    riskNotice: '這類決定請以現實證據與專業意見為準；卦象只提供傳統框架中的參考。',
    similarThreshold: 0.6,
    similarWindowHours: 24,
    // AI 解讀服務（Cloudflare Worker，見設計文件 2.2）。只在使用者按下按鈕時呼叫。
    aiEndpoint: 'https://calm-sunset-97f8.simon-ec6.workers.dev/guanguan',
    // 是否在 AI 請求附上納甲排盤事實（najia 欄位，設計文件 2a 第 6 節）。需 Worker 已部署 najia 驗證（PR #168）。
    aiSendNajia: true,
    aiConsent: '按下後，會把你的問題、這一卦的卦象、經文與六爻排盤送到練息場的 AI 服務（經 Cloudflare 轉給 Anthropic 的 Claude）產生解讀。紀錄本身仍只存在這台裝置。',
    // 多法合參的 AI 功能（3a）：Worker 新增 suggest／synthesis 模式並部署前一律不送。
    aiSuggest: true,
    aiSynthesis: true,
    // Worker 支援擲筊與籤之前不送新方法。false 時送 AI 的方法只有六爻與梅花易數（見 GG.ai.aiMethodIds）：
    // 建議清單不送擲筊與籤，含擲筊或籤的席不送 AI 合參，AI 解籤也不送。Worker 部署 3b 驗證後才改 true。
    aiNewMethods: true,
    // AI 解籤（單支籤，mode:'qian'）。另需 aiNewMethods 為 true 才會送出。
    aiQian: true,
    aiQianConsent: '按下後，會把你的問題與這一支籤的籤詩（包括你自己貼上的原文）送到練息場的 AI 服務（經 Cloudflare 轉給 Anthropic 的 Claude）產生解讀。紀錄本身仍只存在這台裝置。',
    aiSuggestConsent: '按下「請 AI 建議」後，會在起卦前把你寫下的問題送到練息場的 AI 服務（經 Cloudflare 轉給 Anthropic 的 Claude），只送問題與方法清單，不按就不送。紀錄本身仍只存在這台裝置。',
    aiSynthesisConsent: '按下「請 AI 合參」後，會把這一席的問題、各方法的卦象、經文、排盤事實、籤詩與擲筊結果，以及每一占的起卦時間送到練息場的 AI 服務（經 Cloudflare 轉給 Anthropic 的 Claude）產生合參詮釋。紀錄本身仍只存在這台裝置。',
    // 拍照辨籤（3c，mode:'slipPhoto'）。Worker 部署、真模型驗收通過後才改 true；關閉時不出現「拍照辨識」按鈕。
    aiSlipPhoto: false,
    aiSlipPhotoConsent: '按下『送出辨識』後，這張照片會經 Cloudflare 送到 Anthropic 的 Claude 辨識籤紙上的字。照片在送出前已縮小並移除拍攝資訊（含位置），本工具不保存照片；照片中若有人臉或其他個人資料，請先避開再拍。',
    aiLabel: 'AI 詮釋，非經文、非預言；以傳統框架提供參考'
  };
  // 裝飾圖案（使用者提供，webp，360px 內）：檔名與原始像素尺寸。顯示大小由 guanguan.css 的 class 控制。
  // v 與 index.html 的 ?v= 發版號一致（page.tests.js 核對）。
  GG.ICONS = {
    v: '3c1',
    eye: { file: 'eye.webp', w: 359, h: 360 },
    mountainPath: { file: 'mountain-path.webp', w: 360, h: 338 },
    qianCoins: { file: 'qian-coins.webp', w: 360, h: 355 },
    moon: { file: 'moon.webp', w: 350, h: 360 },
    guaCard: { file: 'gua-card.webp', w: 342, h: 360 },
    cloud: { file: 'cloud.webp', w: 360, h: 360 }
    // camera：拍照辨識按鈕的圖示，預留鍵位（app.js 用 iconHTML('camera', 'ic-camera')）。有圖檔再加 { file, w, h }；沒有時按鈕只顯示文字。
  };
})();
