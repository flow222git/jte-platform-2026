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
    frameNote: '以下依傳統易學框架解讀；之卦是事情的趨向。',
    riskNotice: '這類決定請以現實證據與專業意見為準；卦象只提供傳統框架中的參考。',
    similarThreshold: 0.6,
    similarWindowHours: 24,
    // AI 解讀服務（Cloudflare Worker，見設計文件 2.2）。只在使用者按下按鈕時呼叫。
    aiEndpoint: 'https://calm-sunset-97f8.simon-ec6.workers.dev/guanguan',
    // 是否在 AI 請求附上納甲排盤事實（najia 欄位，設計文件 2a 第 6 節）。需 Worker 已部署 najia 驗證（PR #168）。
    aiSendNajia: true,
    // 是否在六爻 AI 請求附上「你和這件事」的事實（yongshen 欄位，設計文件 2b §8）。需 Worker 已部署 yongshen 驗證；
    // Worker 沒部署時舊版會忽略這個欄位、照常解讀，只是回應不帶 yongshen 記號，畫面會標「沒有參考」。
    aiSendYongshen: true,
    aiConsent: '按下後，會把你的問題、這一卦的卦象、經文與六爻排盤，以及你為這一卦選的問題類型（有選才送），送到練息場的 AI 服務（經 Cloudflare 轉給 Anthropic 的 Claude）產生解讀。紀錄本身仍只存在這台裝置。',
    // 多法合參的 AI 功能（3a）：Worker 新增 suggest／synthesis 模式並部署前一律不送。
    aiSuggest: true,
    aiSynthesis: true,
    // 合參贈圖（設計文件 2026-12-09-guanguan-sansan-art-design.md §6）：需 Worker 已部署合參贈圖（接受 art:1）。
    // true 時合參請求帶 art:1，AI 從 GG.ART.items 挑一幅、附一句理由，顯示在合參文字之後；
    // false 時合參請求不帶 art、也不顯示贈圖（已存的贈圖也不顯示）。
    // 2026-12-09 定案關閉，程式保留；改回 true 即恢復（Worker 已支援）。
    aiSynthesisArt: false,
    // 首頁換圖（設計文件 2026-12-09-guanguan-sansan-art-design.md §4；2026-12-09 定案首頁不接參參，預設關）。
    // false 時首頁只顯示山徑圖：不換圖、不顯示參參的圖文與連結、不載入 assets/sansan/ 的檔。
    // true 時恢復「GG.ART.delayMs（5 秒）後換成一幅參參的圖」。與合參贈圖（aiSynthesisArt）互不影響。
    homeArt: false,
    // Worker 支援擲筊與籤之前不送新方法。false 時送 AI 的方法只有六爻與梅花易數（見 GG.ai.aiMethodIds）：
    // 建議清單不送擲筊與籤，含擲筊或籤的席不送 AI 合參，AI 解籤也不送。Worker 部署 3b 驗證後才改 true。
    aiNewMethods: true,
    // AI 解籤（單支籤，mode:'qian'）。另需 aiNewMethods 為 true 才會送出。
    aiQian: true,
    // 梅花易數單卦 AI 解讀（mode:'meihua'，Worker PR #189 已部署）。
    aiMeihua: true,
    aiMeihuaConsent: '按下後，會把你的問題與這一卦的卦象、體用與經文送到練息場的 AI 服務（經 Cloudflare 轉給 Anthropic 的 Claude）產生解讀。紀錄本身仍只存在這台裝置。',
    aiQianConsent: '按下後，會把你的問題與這一支籤的籤詩（包括你自己貼上的原文）送到練息場的 AI 服務（經 Cloudflare 轉給 Anthropic 的 Claude）產生解讀。紀錄本身仍只存在這台裝置。',
    aiSuggestConsent: '按下「請 AI 建議」後，會在起卦前把你寫下的問題送到練息場的 AI 服務（經 Cloudflare 轉給 Anthropic 的 Claude），只送問題與方法清單，不按就不送。紀錄本身仍只存在這台裝置。',
    aiSynthesisConsent: '按下「請 AI 合參」後，會把這一席的問題、各方法的卦象、經文、排盤事實、籤詩與擲筊結果，以及每一占的起卦時間送到練息場的 AI 服務（經 Cloudflare 轉給 Anthropic 的 Claude）產生合參詮釋。紀錄本身仍只存在這台裝置。',
    // 拍照辨籤（3c，mode:'slipPhoto'）。Worker 部署、真模型驗收通過後才改 true；關閉時不出現「拍照辨識」按鈕。
    aiSlipPhoto: true,
    aiSlipPhotoConsent: '按下『送出辨識』後，這張照片會經 Cloudflare 送到 Anthropic 的 Claude 辨識籤紙上的字。照片在送出前已縮小並移除拍攝資訊（含位置），本工具不保存照片；照片中若有人臉或其他個人資料，請先避開再拍。',
    aiLabel: 'AI 詮釋，非經文；依傳統框架解讀。',
    // 解盤後對談（試玩版，mode:'talk'）。預設關閉：關閉時判讀頁完全沒有入口。
    // 另有本機開關：aiTalkTrial 為 true 時，這台裝置的 localStorage 鍵 aiTalkTrialKey 值為 '1' 也開啟；網址帶 ?trial=talk 寫入、?trial=off 移除（見 GG.ai.talkEnabled）。
    // aiTalkTrial 為 false 時本機開關不生效（目前如此，見下方 aiTalkTrial）。
    // 本機開關擋的是介面，不是 API。對談只在記憶體，不存進紀錄、不進分享圖卡。
    aiTalk: false,
    // 本機開關是否生效。2026-12-09 使用者決定先撤下阿析：false 時 ?trial=talk 不寫入、已寫入的本機開關也不生效，任何裝置都沒有對談入口；
    // ?trial=off 仍會移除本機開關。要恢復試玩改回 true。
    aiTalkTrial: false,
    aiTalkTrialKey: 'guanguan_talk_trial',
    aiTalkConsent: '開始對談後，每次按「送出」，會把這次的問題、這一卦的排盤或這支籤的資料、這段對談前面說過的話，以及你剛打的字，送到練息場的 AI 服務（經 Cloudflare 轉給 Anthropic 的 Claude）。勾選下面那一項，才會一併送出剛才的 AI 解讀文字。不會送出你的其他紀錄，也不會送出你的追記。對談不保存，離開這一頁就消失。和你對談的是阿析（Axi），練息場的 AI 對談者：比較理性、全面，會就事論事地陪你想。阿析是 AI，不是老師，也不是能預言的人。',
    // 合參總結頁（對象是一席）的告知文字：送出的底稿就是合參請求（見 GG.ai.talkBaseSession）。
    aiTalkConsentSession: '開始對談後，每次按「送出」，會把這一席的問題、各方法的卦象、經文、排盤事實、籤詩與擲筊結果、每一占的起卦時間、這段對談前面說過的話，以及你剛打的字，送到練息場的 AI 服務（經 Cloudflare 轉給 Anthropic 的 Claude）。勾選下面那一項，才會一併送出這一席最新的 AI 合參文字。不會送出你的其他紀錄，也不會送出你的追記。對談不保存，離開這一頁就消失。和你對談的是阿析（Axi），練息場的 AI 對談者：比較理性、全面，會就事論事地陪你想。阿析是 AI，不是老師，也不是能預言的人。'
  };
  // 解盤後對談（試玩版）的畫面文案。告知文字在 CONFIG.aiTalkConsent（單筆判讀頁）與 aiTalkConsentSession（合參總結頁）。
  // includeReading 用在單筆判讀頁、includeSynthesis 用在合參總結頁；其餘兩頁共用。
  GG.TALK_TEXT = {
    entry: '跟阿析聊聊這次的結果',
    trialTag: '試驗中',
    resumeNote: '剛才和阿析的對談還在，按下就能接著聊。',
    includeReading: '帶入剛才的 AI 解讀文字',
    includeSynthesis: '帶入這一席的 AI 合參文字',
    start: '開始',
    inputLabel: '想跟阿析說的話',
    send: '送出',
    waiting: '阿析在想…',
    srWaiting: '阿析在想',
    srError: '這次沒有取得回覆',
    you: '你',
    replyLabel: '阿析（Axi）・AI 對談，試驗中；不是解讀，也不能預言。',
    back: '回到解讀',
    end: '結束',
    limit: '這段對談已到長度上限。可以按「結束」後重新開始。',
    errorPrefix: '這次沒有取得回覆：',
    retry: '重試',
    errors: { quota: '今天的對談次數已用完', empty: '服務沒有回傳回覆內容' }
  };
  // 裝飾圖案（2026-12-07 改版：木版風 SVG）：檔名與 viewBox 尺寸。顯示大小由 guanguan.css 的 class 控制。
  // 圖由 guanguan/tools/make_woodcut_icons.py 產生，清單與用途見 assets/icons/woodcut-manifest.json；改圖改產生器再重跑，不手改 SVG。
  // mark 是品牌列的暫用標誌（觀卦），正式標誌未定案；favicon 仍用舊圖（index.html）。
  // v 與 index.html 的 ?v= 發版號一致（page.tests.js 核對）。
  GG.ICONS = {
    v: '3e10',
    mark: { file: 'mark.svg', w: 300, h: 300 },
    mountainPath: { file: 'mountain-path.svg', w: 600, h: 400 },
    qianCoins: { file: 'qian-coins.svg', w: 360, h: 360 },
    moon: { file: 'moon.svg', w: 360, h: 360 },
    guaCard: { file: 'gua-card.svg', w: 360, h: 360 },
    // 方法圖示（鍵名寫在 GG.METHODS[].icon）與各畫面標頭。
    jiaobei: { file: 'jiaobei.svg', w: 360, h: 360 },
    plum: { file: 'plum.svg', w: 360, h: 360 },
    yarrow: { file: 'yarrow.svg', w: 360, h: 360 },
    qianSlip: { file: 'qian-slip.svg', w: 360, h: 360 },
    // 擲筊三種結果（鍵名寫在 GG.JIAOBEI.results[].icon），放在結果文字旁。
    jiaobeiSheng: { file: 'jiaobei-sheng.svg', w: 240, h: 80 },
    jiaobeiYin: { file: 'jiaobei-yin.svg', w: 240, h: 80 },
    jiaobeiXiao: { file: 'jiaobei-xiao.svg', w: 240, h: 80 },
    journal: { file: 'journal.svg', w: 360, h: 360 },
    heshen: { file: 'heshen.svg', w: 360, h: 360 },
    // AI 解讀／解籤／合參／建議按鈕裡的小圖。
    aiCompanion: { file: 'ai-companion.svg', w: 360, h: 360 },
    // 錯誤、讀不到字、AI 失敗等狀態訊息旁的小圖。
    cloudSun: { file: 'cloud-sun.svg', w: 360, h: 360 },
    // 拍照辨識按鈕與線上解籤入口的圖示（app.js 用 iconHTML('camera', …)）。
    camera: { file: 'phone-scan.svg', w: 360, h: 360 }
  };
})();
