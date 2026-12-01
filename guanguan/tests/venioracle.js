// 由 guanguan/tools/extract_venioracle.py 從 ven-i/index.html 逐字抽出，勿手改。
// 只當獨立對照組；ven-i 原檔不動。
(() => {
const TRIGRAM={"111":"乾","110":"兌","101":"離","100":"震","011":"巽","010":"坎","001":"艮","000":"坤"};
const GUA64={
 乾乾:"乾",乾坤:"否",乾震:"無妄",乾艮:"遯",乾坎:"訟",乾離:"同人",乾巽:"姤",乾兌:"履",
 坤乾:"泰",坤坤:"坤",坤震:"復",坤艮:"謙",坤坎:"師",坤離:"明夷",坤巽:"升",坤兌:"臨",
 震乾:"大壯",震坤:"豫",震震:"震",震艮:"小過",震坎:"解",震離:"豐",震巽:"恆",震兌:"歸妹",
 艮乾:"大畜",艮坤:"剝",艮震:"頤",艮艮:"艮",艮坎:"蒙",艮離:"賁",艮巽:"蠱",艮兌:"損",
 坎乾:"需",坎坤:"比",坎震:"屯",坎艮:"蹇",坎坎:"坎",坎離:"既濟",坎巽:"井",坎兌:"節",
 離乾:"大有",離坤:"晉",離震:"噬嗑",離艮:"旅",離坎:"未濟",離離:"離",離巽:"鼎",離兌:"睽",
 巽乾:"小畜",巽坤:"觀",巽震:"益",巽艮:"漸",巽坎:"渙",巽離:"家人",巽巽:"巽",巽兌:"中孚",
 兌乾:"夬",兌坤:"萃",兌震:"隨",兌艮:"咸",兌坎:"困",兌離:"革",兌巽:"大過",兌兌:"兌",
};
function trigramName(bits){return TRIGRAM[bits.join("")];}
function buildHex(lines){ // lines: 由下而上 6 個 {yin,changing}
 const bit=l=>l.yin?0:1;
 const lower=trigramName([bit(lines[0]),bit(lines[1]),bit(lines[2])]);
 const upper=trigramName([bit(lines[3]),bit(lines[4]),bit(lines[5])]);
 return GUA64[upper+lower];
}
function transformedHex(lines){ // 變卦：老陰老陽翻面
 const tl=lines.map(l=>({yin:l.changing?!l.yin:l.yin}));
 const bit=l=>l.yin?0:1;
 const lower=trigramName([bit(tl[0]),bit(tl[1]),bit(tl[2])]);
 const upper=trigramName([bit(tl[3]),bit(tl[4]),bit(tl[5])]);
 return GUA64[upper+lower];
}
function focusRule(lines, ben, bian){
 const ch=lines.map((l,i)=>l.changing?i+1:0).filter(x=>x); // 動爻位置 1..6
 const n=ch.length;
 if(n===0) return {summary:"六爻不變，發展主軸就在本卦。",reads:[{hex:ben,type:"卦辭"}],note:"直接讀本卦的整體卦義即可。"};
 if(n===1) return {summary:"一爻變，重點看本卦這個變動的爻。",reads:[{hex:ben,type:"爻辭",pos:ch[0],primary:true}],note:""};
 if(n===2) return {summary:"二爻變，看本卦這兩個動爻，以「上面那一爻」為主。",
   reads:[{hex:ben,type:"爻辭",pos:ch[1],primary:true},{hex:ben,type:"爻辭",pos:ch[0]}],note:"上爻為主、下爻為輔。"};
 if(n===3) return {summary:"三爻變，本卦與變卦的整體卦義都要看，以本卦為主、變卦為輔。",
   reads:[{hex:ben,type:"卦辭",primary:true},{hex:bian,type:"卦辭"}],note:"本卦（貞）看現況為主，變卦（悔）看趨向為輔。"};
 if(n===4){ // 讀變卦中「不變」的兩爻，下面那爻為主
   const stay=[1,2,3,4,5,6].filter(p=>!ch.includes(p));
   return {summary:"四爻變，重心已轉到變卦。看變卦中那兩個「不變」的爻，以「下面那一爻」為主。",
     reads:[{hex:bian,type:"爻辭",pos:stay[0],primary:true},{hex:bian,type:"爻辭",pos:stay[1]}],note:"看變卦的不變之爻，下爻為主。"};
 }
 if(n===5){ // 讀變卦中唯一不變的爻
   const stay=[1,2,3,4,5,6].filter(p=>!ch.includes(p))[0];
   return {summary:"五爻變，重心在變卦。看變卦中那唯一「不變」的爻。",
     reads:[{hex:bian,type:"爻辭",pos:stay,primary:true}],note:"看變卦唯一的不變之爻。"};
 }
 // n===6 六爻全變
 if(ben==="乾") return {summary:"六爻全變，本卦為純陽的乾。",reads:[{hex:"乾",type:"用九",primary:true}],note:"讀乾卦特有的「用九」。"};
 if(ben==="坤") return {summary:"六爻全變，本卦為純陰的坤。",reads:[{hex:"坤",type:"用六",primary:true}],note:"讀坤卦特有的「用六」。"};
 return {summary:"六爻全變，重心整個轉到變卦。",reads:[{hex:bian,type:"卦辭",primary:true}],note:"直接讀變卦的整體卦義。"};
}
function toOracleLines(values){
  return values.map(v => ({ yin: v === 6 || v === 8, changing: v === 6 || v === 9 }));
}
window.VENI_ORACLE = { toOracleLines, buildHex, transformedHex, focusRule };
})();
