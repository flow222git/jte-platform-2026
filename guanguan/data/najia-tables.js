// 觀觀 六爻納甲排盤表（canonical，najia-v1）。排盤程式一律從這裡查表，不在程式裡另寫一份。
// 修改任何表都要同步更新 guanguan/docs/najia-verification.md 與下方 provenance。
// 查證：Task 3（2026-12-01）。古籍以維基文庫《增刪卜易》為主，另對《京氏易傳》《火珠林》《三命通會》；
// 現代對照以易學網〈從後天八卦到五行與納甲(2)〉與中文維基百科為主。來源 id 見 guanguan/data/sources.js。
// status：verified＝參考值、古籍、現代三方一致；pending＝古籍一致但現代來源未取得（或反之）；
// disputed＝來源之間有分歧，由使用者決定。規則集 najia-v1 整體仍為 pending，等使用者審過。
(() => {
  const GG = window.GG = window.GG || {};

  function deepFreeze(o) {
    Object.getOwnPropertyNames(o).forEach(k => {
      const v = o[k];
      if (v && typeof v === 'object') deepFreeze(v);
    });
    return Object.freeze(o);
  }

  GG.NAJIA_TABLES = deepFreeze({
    version: 'najia-tables-0.1.0',
    ruleSetId: 'najia-v1',

    // 地支五行
    branchElement: {
      '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火',
      '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水'
    },

    // 八宮（以宮首純卦名）五行
    palaceElement: {
      '乾': '金', '兌': '金', '離': '火', '震': '木', '巽': '木', '坎': '水', '艮': '土', '坤': '土'
    },

    // 納甲：內卦初、二、三爻／外卦四、五、上爻（由下往上）
    najia: {
      '乾': { inner: ['甲子', '甲寅', '甲辰'], outer: ['壬午', '壬申', '壬戌'] },
      '坤': { inner: ['乙未', '乙巳', '乙卯'], outer: ['癸丑', '癸亥', '癸酉'] },
      '震': { inner: ['庚子', '庚寅', '庚辰'], outer: ['庚午', '庚申', '庚戌'] },
      '巽': { inner: ['辛丑', '辛亥', '辛酉'], outer: ['辛未', '辛巳', '辛卯'] },
      '坎': { inner: ['戊寅', '戊辰', '戊午'], outer: ['戊申', '戊戌', '戊子'] },
      '離': { inner: ['己卯', '己丑', '己亥'], outer: ['己酉', '己未', '己巳'] },
      '艮': { inner: ['丙辰', '丙午', '丙申'], outer: ['丙戌', '丙子', '丙寅'] },
      '兌': { inner: ['丁巳', '丁卯', '丁丑'], outer: ['丁亥', '丁酉', '丁未'] }
    },

    // 八宮世應：generations[i] 的世爻在 world[i]；應爻＝世＋3，超過 6 減 6
    worldLine: {
      generations: ['本宮', '一世', '二世', '三世', '四世', '五世', '游魂', '歸魂'],
      world: [6, 1, 2, 3, 4, 5, 4, 3],
      responseOffset: 3
    },

    // 八宮所屬卦（依 generations 順序；[文王序, 卦全名]，卦名寫法同 guanguan/data/hexagrams.js）
    // 供「查表與演算交叉產生」用：演算法（初爻起逐爻變到五爻、四爻復、內卦復）的結果必須與此表相同。
    palaces: {
      '乾': [[1, '乾為天'], [44, '天風姤'], [33, '天山遯'], [12, '天地否'], [20, '風地觀'], [23, '山地剝'], [35, '火地晉'], [14, '火天大有']],
      '兌': [[58, '兌為澤'], [47, '澤水困'], [45, '澤地萃'], [31, '澤山咸'], [39, '水山蹇'], [15, '地山謙'], [62, '雷山小過'], [54, '雷澤歸妹']],
      '離': [[30, '離為火'], [56, '火山旅'], [50, '火風鼎'], [64, '火水未濟'], [4, '山水蒙'], [59, '風水渙'], [6, '天水訟'], [13, '天火同人']],
      '震': [[51, '震為雷'], [16, '雷地豫'], [40, '雷水解'], [32, '雷風恆'], [46, '地風升'], [48, '水風井'], [28, '澤風大過'], [17, '澤雷隨']],
      '巽': [[57, '巽為風'], [9, '風天小畜'], [37, '風火家人'], [42, '風雷益'], [25, '天雷無妄'], [21, '火雷噬嗑'], [27, '山雷頤'], [18, '山風蠱']],
      '坎': [[29, '坎為水'], [60, '水澤節'], [3, '水雷屯'], [63, '水火既濟'], [49, '澤火革'], [55, '雷火豐'], [36, '地火明夷'], [7, '地水師']],
      '艮': [[52, '艮為山'], [22, '山火賁'], [26, '山天大畜'], [41, '山澤損'], [38, '火澤睽'], [10, '天澤履'], [61, '風澤中孚'], [53, '風山漸']],
      '坤': [[2, '坤為地'], [24, '地雷復'], [19, '地澤臨'], [11, '地天泰'], [34, '雷天大壯'], [43, '澤天夬'], [5, '水天需'], [8, '水地比']]
    },

    // 六親：以本宮五行為「我」
    relativeRule: {
      same: '兄弟', generatesMe: '父母', iGenerate: '子孫', overcomesMe: '官鬼', iOvercome: '妻財'
    },
    elementGenerates: { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' },
    elementOvercomes: { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' },

    // 六神：依日干起初爻，由下往上依 spiritOrder 輪轉。
    // 古籍作「元武」（避康熙諱「玄」），此處統一寫「玄武」；「螣蛇」古籍或作「滕蛇」。
    spiritOrder: ['青龍', '朱雀', '勾陳', '螣蛇', '白虎', '玄武'],
    spiritStart: {
      '甲': '青龍', '乙': '青龍', '丙': '朱雀', '丁': '朱雀', '戊': '勾陳',
      '己': '螣蛇', '庚': '白虎', '辛': '白虎', '壬': '玄武', '癸': '玄武'
    },

    // 五虎遁：年干 → 寅月干支
    wuHu: {
      '甲': '丙寅', '己': '丙寅', '乙': '戊寅', '庚': '戊寅', '丙': '庚寅',
      '辛': '庚寅', '丁': '壬寅', '壬': '壬寅', '戊': '甲寅', '癸': '甲寅'
    },

    // 五鼠遁：日干 → 子時干支
    wuShu: {
      '甲': '甲子', '己': '甲子', '乙': '丙子', '庚': '丙子', '丙': '戊子',
      '辛': '戊子', '丁': '庚子', '壬': '庚子', '戊': '壬子', '癸': '壬子'
    },

    // 日旬空：旬首 → 空亡兩支
    xunVoid: {
      '甲子': ['戌', '亥'], '甲戌': ['申', '酉'], '甲申': ['午', '未'],
      '甲午': ['辰', '巳'], '甲辰': ['寅', '卯'], '甲寅': ['子', '丑']
    },

    // 門派敏感的約定（2a 採用值）。各項依據與分歧見 provenance.conventions 與 najia-verification.md。
    // 子時換日的預設值不在這裡定：唯一來源是 GG.CONFIG.ziRuleDefault（Task 7 加入），此處只記查證。
    conventions: {
      lateZiHourStem: 'nextDay',           // ziRule '00'（夜子時）：日柱不換，23 時的時干依隔日日干起
      changedLineRelativeBy: 'originalPalace', // 變爻六親依本卦宮五行
      hiddenSpirit: 'missingOnly-palaceHeadSamePosition', // 卦中缺某六親才找伏神，取本宮純卦同位爻
      spiritBy: 'dayStem'                  // 六神依日干起
    },

    // provenance：第一層是表格（key 與上方表名相同）；conventions 底下是門派約定的查證紀錄。
    // status 是查證（證據）狀態；decision 是使用者的定案，兩者分開記：定案不代表證據已補齊。
    provenance: {
      branchElement: {
        sourceIds: ['wikisource-zengshan-buyi', 'wikipedia-ja-najia'],
        status: 'verified',
        note: '古籍：《增刪卜易》渾天甲子章逐卦寫出地支與五行，八卦各宮全圖 64 卦也逐爻寫出。現代：日文維基百科「納甲」十二支五行表。三方一致。'
      },
      palaceElement: {
        sourceIds: ['wikisource-zengshan-buyi', 'wikipedia-zh-bagua'],
        status: 'verified',
        note: '古籍：《增刪卜易》六親歌章「乾兌宮八卦都屬金……震巽宮八卦都屬木」，全圖各宮標題同。現代：中文維基百科「八卦」條〈八卦與五行〉。三方一致。'
      },
      najia: {
        sourceIds: ['wikisource-zengshan-buyi', 'wikisource-jingshi-yizhuan', 'wikisource-huozhulin', 'eee-learning-najia-2', 'wikipedia-ja-najia'],
        status: 'verified',
        note: '地支：《增刪卜易》渾天甲子章八卦內外地支，與全圖 64 卦逐爻比對，扣除轉錄錯字後全部一致。天干：《京氏易傳》卷下「分天地乾坤之象益之以甲乙壬癸，震巽之象配庚辛，坎離之象配戊己，艮兌之象配丙丁」；乾內甲外壬、坤外癸見《火珠林》占例（甲子、壬申、壬午、癸酉）。坤內卦為乙只由京氏「乾坤……甲乙壬癸」推得，古籍未見逐爻明文。現代：易學網〈從後天八卦到五行與納甲(2)〉八純卦干支表 48 格全部一致。日文維基百科表有兩格不同（乾五爻作壬辰、離四爻作癸酉），與該條自己的十干表矛盾，判為該頁錯字，不採。'
      },
      worldLine: {
        sourceIds: ['wikisource-zengshan-buyi', 'wikisource-jingshi-yizhuan', 'wikipedia-zh-liushisigua', 'eee-learning-najia-2'],
        status: 'pending',
        note: '古籍：《增刪卜易》世應章（乾宮八卦世位）、安世法與全圖 64 卦世應全部一致；《京氏易傳》晉卦「諸侯居世」即四爻。應爻：「隔世爻兩位卽是應爻」。現代：中文維基百科「六十四卦」八宮表（引南懷瑾《易經雜說》）支持本宮至五世與游魂、歸魂的卦序；易學網同人卦（離宮歸魂）世三應上。游魂「世在四爻」的現代明文來源未取得，故暫列 pending。'
      },
      palaces: {
        sourceIds: ['wikisource-zengshan-buyi', 'wikisource-jingshi-yizhuan', 'wikipedia-zh-liushisigua', 'eee-learning-buzhi-quanshu'],
        status: 'verified',
        note: '古籍：《增刪卜易》八卦各宮全圖（8 宮 64 卦順序）；《卜筮全書》卷之二卦爻呈象八宮表（易學網轉錄）。現代：中文維基百科「六十四卦」八宮卦象次序表。三方一致，也與演算法產生的結果一致。'
      },
      relativeRule: {
        sourceIds: ['wikisource-zengshan-buyi', 'wikipedia-zh-wenwanggua', 'eee-learning-najia-2'],
        status: 'verified',
        note: '古籍：《增刪卜易》六親歌章逐宮列出（如「乾兌宮金兄、土父、木財、火鬼、水子」），與生剋規則推出的結果相同；全圖 64 卦六親逐爻一致。現代：中文維基百科「文王卦」、易學網「比和者兄弟，生我者父母，我生者子孫，剋我者官鬼，我剋者妻財」。'
      },
      spiritStart: {
        sourceIds: ['wikisource-zengshan-buyi', 'wikisource-huozhulin'],
        status: 'pending',
        note: '古籍：《增刪卜易》六神章第十八的六神表（甲乙日初爻青龍……壬癸日初爻元武），與參考值一致；《火珠林》附六神列名順序同。注意：書本身前後不一——同章表格的順序是青龍、朱雀、勾陳、螣蛇、白虎、玄武，但同頁兩個占例（戊子日剝之觀、甲辰日屯之震）都是青龍、朱雀、螣蛇、勾陳、白虎、玄武（勾陳與螣蛇對調）。本表依表格（也與參考值、火珠林列名順序相同）；是原書或轉錄所致無法判斷，需對影印本或印本確認。現代可靠來源未取得，暫列 pending。'
      },
      spiritOrder: {
        sourceIds: ['wikisource-zengshan-buyi', 'wikisource-huozhulin'],
        status: 'pending',
        note: '同 spiritStart（含表格與占例順序不一的問題）。古籍「元武」即玄武。現代來源未取得。',
        decision: {
          status: 'decided',
          decidedBy: 'user 2026-12-01',
          value: '青龍、朱雀、勾陳、螣蛇、白虎、玄武',
          rationale: '六神對應五行與方位：青龍木東、朱雀火南、勾陳土中（陽）、螣蛇土中（陰）、白虎金西、玄武水北；日干起法依天干順序：甲乙青龍、丙丁朱雀、戊勾陳、己螣蛇、庚辛白虎、壬癸玄武。輪轉順序須與天干順序一致（戊之後是己），所以勾陳在螣蛇之前。這是《增刪卜易》六神表的順序，也是現代通行與 jingfang 引擎的順序。同章兩個占例作螣蛇在前，與書中自己的起法（戊日須起勾陳）矛盾，視為該傳本的錯誤。維持表格順序。'
        }
      },
      wuHu: {
        sourceIds: ['wikisource-sanming-tonghui', 'wikipedia-zh-ganzhi'],
        status: 'verified',
        note: '古籍：《三命通會》卷二〈論遁月時〉「甲己之年丙作首，乙庚之歲戊為頭，丙辛之歲尋庚上，丁壬壬位順行流，更有戊癸何處起？甲寅之上好追求」。現代：中文維基百科「干支」條五虎遁月歌與月干表。三方一致。'
      },
      wuShu: {
        sourceIds: ['wikisource-sanming-tonghui', 'wikipedia-zh-ganzhi'],
        status: 'verified',
        note: '古籍：《三命通會》卷二「甲己還加甲，乙庚丙作初，丙辛從戊起，丁壬庚子居，戊癸何方發？壬子是直途」。現代：中文維基百科「干支」條時干表（引林啟元《中國陰陽日日對照萬年曆》）。三方一致。'
      },
      xunVoid: {
        sourceIds: ['wikisource-zengshan-buyi', 'wikipedia-zh-kongwang'],
        status: 'verified',
        note: '古籍：《增刪卜易》旬空章「甲子旬中戌亥空……甲寅旬中子丑空」。現代：中文維基百科「空亡」旬中空亡表（引劉道超、周榮益《神秘的擇吉》）。三方一致。'
      },
      conventions: {
        ziRuleDefault: {
          sourceIds: ['wikipedia-zh-ganzhi'],
          status: 'disputed',
          note: '只是查證紀錄；預設值以 GG.CONFIG.ziRuleDefault 為準（定為 23）。六爻古籍（增刪卜易、火珠林）未見子時換日的明文。中文維基百科「干支」條〈子初分日問題〉：曆法以子正 0 時分日（引李淳風「古歷分日起於子半」），紫微斗數以子初 23 時換日，八字有早子、夜子之爭。預設 23:00 換日是設計決定，不是古籍定論。',
          decision: {
            status: 'decided',
            decidedBy: 'user 2026-12-01',
            value: '23',
            rationale: '預設 23:00 子初換日；使用者仍可在設定改為 00:00 換日。古籍無定論，屬設計決定。'
          }
        },
        lateZiHourStem: {
          sourceIds: ['wikipedia-zh-ganzhi'],
          status: 'pending',
          note: '中文維基百科「干支」條：早子時（0–1 時）與前一日夜子時（23–24 時）「雖有相同時干支，卻為不同日干支」，即夜子時日柱用當日、時干支與隔日子時相同，與 calendar.js 的實作一致。古籍原文未取得（該條轉引袁樹珊《命理探源》，屬民國著作，本次未取得原文）。'
        },
        changedLineRelativeBy: {
          sourceIds: ['wikisource-zengshan-buyi'],
          status: 'pending',
          note: '古籍：《增刪卜易》動變章「變出之爻安六親者仍照正卦而推」；八宮圖章夬之姤例「六親須照前卦……變卦之丑、戌二土也寫兄弟」。與參考值一致。「依變卦宮論」的異說出處與現代來源均未取得。'
        },
        hiddenSpirit: {
          sourceIds: ['wikisource-zengshan-buyi', 'wikisource-huozhulin'],
          status: 'disputed',
          note: '《增刪卜易》飛伏神章：用神不現才「在本宮首卦尋之」，例：姤缺財，取乾為天二爻寅木伏於姤二爻亥水之下，與參考值一致。《火珠林》六親根源則以本宮六親逐爻為伏（「世持辛丑，土伏甲子」），不限缺六親時才看。另《增刪卜易》記古法有乾坤互換、易林補遺取離宮等異說。2a 採增刪卜易的做法。',
          decision: {
            status: 'decided',
            decidedBy: 'user 2026-12-01',
            value: 'missingOnly-palaceHeadSamePosition',
            rationale: '伏神是用來補卦中沒出現的東西，所以只在本卦缺某六親時列出，取本宮純卦同位爻（《增刪卜易》做法，即目前實作）。《火珠林》「每爻皆有伏神」是較早、較寬的做法，多給資訊卻沒有查看的理由。2b 可再縮到只看用神。'
          }
        },
        spiritBy: {
          sourceIds: ['wikisource-zengshan-buyi'],
          status: 'pending',
          note: '《增刪卜易》八宮圖章「凡問事先寫年月日辰，再照六神章中寫出六神」，六神章表以日干分欄。現代來源未取得。'
        }
      }
    }
  });
})();
