const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const { GG, source, castAt, timezone, ziRule, chartFor } = require('./engine.cjs');
const { types, cases } = require('./scenarios.cjs');

const origin = 'https://flow222git.github.io';
const commit = '232e67d918528bc9c0dca58a78be119597e87a31';
const repo = 'https://github.com/flow222git/jte-platform-2026';
const hash = input => createHash('sha256').update(input).digest('hex');
const previous = JSON.parse(source('cases.json')).cases;
const compact = (value) => [value.found, value.pickedBy, value.picked.join('+'), value.relations.map(r => r.type).join('+')].join(':');
const expectedExtra = {
  'GG-05:peer': 'primary:all:1+4:shiKeYong+shiKeYong',
  'GG-11:child': 'changed:only:6:yongKeShi',
  'GG-11:score': 'hidden:only:2:shiShengYong',
  'GG-11:money': 'primary:all:1+5:yongShengShi+yongShengShi',
  'GG-12:rank': 'primary:moving:6:yongKeShi',
  'GG-12:peer': 'primary:shi:4:chiShi',
  'GG-12:child': 'hidden:only:3:shiShengYong'
};
const expectedCharts = [
  ['乾為天',null,6,3],['坤為地',null,6,3],['離為火',null,6,3],['坎為水',null,6,3],
  ['艮為山',null,6,3],['巽為風',null,6,3],['兌為澤',null,6,3],['震為雷',null,6,3],
  ['乾為天','天澤履',6,3],['乾為天','澤天夬',6,3],['山天大畜','地天泰',2,5],['風澤中孚','水澤節',4,1]
];
const expectedChanges = [[],[],[],[],[],[],[],[],[3],[6],[6],[6]];
const status = { consensus:'通則有據', disputed:'有爭議', extension:'觀觀延伸' };
const labels = { only:'唯一候選', all:'多現全列', shi:'持世優先', moving:'唯一動爻優先' };
const positions = ['','初爻','二爻','三爻','四爻','五爻','上爻'];
const sources = Object.fromEntries(GG.SOURCES.filter(x => x.url).map(x => [x.id,{title:x.title,url:x.url,locator:x.locator}]));
const ruleView = (rule) => ({
  id:rule.id, plain:rule.plain, standing:rule.standing, standingNote:rule.standingNote, note:rule.note, status:rule.status,
  quotes:rule.quotes.map(({book,chapter,text,sourceId,collated}) => ({book,chapter,text,sourceId,collated:!!collated}))
});

function harness(filename) {
  const code = source(filename);
  const calls = [];
  const context = vm.createContext({
    URL, URLSearchParams, Request, Response, Headers, TextEncoder, TextDecoder, Uint8Array, crypto: globalThis.crypto,
    console: {log(){}, warn(){}, error(){}},
    fetch: async (url, options) => {
      assert.equal(url, 'https://api.anthropic.com/v1/messages');
      assert.equal(options.headers['x-api-key'], 'OFFLINE_STUB');
      calls.push(JSON.parse(options.body));
      return Response.json({model:'offline-stub',content:[{type:'text',text:'本機替身回應'}],stop_reason:'end_turn'});
    }
  });
  vm.runInContext(code.replace('export default {', 'globalThis.reviewWorker = {'), context, { filename });
  return {
    calls,
    request: body => context.reviewWorker.fetch(new Request(origin + '/guanguan', {
      method:'POST', headers:{Origin:origin,'Content-Type':'application/json'}, body
    }), {ANTHROPIC_API_KEY:'OFFLINE_STUB'})
  };
}

const pinned = harness('v3worker.js');
const current = harness('ven-i__worker.js');
let legacyMatches = 0;
let firstPayload;
let firstRecord;

function relationText(type, mark, shi) {
  const a=mark.element, b=shi.element;
  return {
    chiShi:'所標的爻就是世爻，省略生剋。', biHe:`與世爻同屬${a}（比和）。`,
    yongShengShi:`${a}生世爻的${b}。`, shiShengYong:`世爻的${b}生${a}。`,
    yongKeShi:`${a}剋世爻的${b}。`, shiKeYong:`世爻的${b}剋${a}。`
  }[type];
}

async function main() {
  const result = [];
  for(const [index,[bits,title,scenarios]] of cases.entries()) {
    const id='GG-'+String(index+1).padStart(2,'0');
    const values=[...bits].map(Number);
    const {analysis,najia}=chartFor(values);
    const primary=GG.hex.byNumber(analysis.primary).fullName;
    const changed=analysis.changed ? GG.hex.byNumber(analysis.changed).fullName : null;
    const shi=najia.lines.find(l=>l.shi), ying=najia.lines.find(l=>l.ying);
    assert.deepEqual([primary,changed,shi.position,ying.position], expectedCharts[index]);
    assert.deepEqual(Array.from(analysis.moving), expectedChanges[index]);
    const trace=GG.rules.zhuxiV1(analysis);
    const board={id,title,values,primary,changed,number:analysis.primary,moving:analysis.moving,shi, ying,
      palace:najia.palace, pillars:najia.pillars, voidBranches:najia.voidBranches, lines:najia.lines, hidden:najia.hidden,
      readingRule:GG.rules.ZHUXI_V1_META.find(x=>x.id===trace.ruleId), scenarios:[]};
    for(const [type,question,action,flag,added=false] of scenarios) {
      const [label,choice]=types[type];
      const found=GG.yongshen.resolve(najia,choice);
      const rule=GG.yongshen.ruleOf(found.ruleId);
      const legacy=previous.find(x=>x.lines_bottom_up.join('')===bits&&x.ruleId===rule.id&&x.added===added);
      if(legacy) { assert.equal(compact(found),compact(legacy.expected));legacyMatches++; }
      const extra=expectedExtra[id+':'+type];
      if(extra) assert.equal(compact(found),extra);
      assert.equal(found.picked.length > 0,true);
      assert.equal(new Set(found.picked).size,found.picked.length);
      assert.deepEqual(Array.from(found.relations, x=>x.position),Array.from(found.picked));
      for(const candidate of found.candidates) {
        const ref= candidate.where==='hidden'
          ? najia.hidden.find(h=>h.position===candidate.position&&h.relative===candidate.relative)
          : candidate.where==='changed' ? najia.lines[candidate.position-1].changed : najia.lines[candidate.position-1];
        assert(ref);
        assert.equal(ref.relative,candidate.relative);
        assert.equal(ref.stem+ref.branch+ref.element,candidate.stem+candidate.branch+candidate.element);
      }
      const record={question,ruleTrace:trace,movingLines:analysis.moving,primaryHex:analysis.primary,changedHex:analysis.changed,najia,timezone,ziRule,
        [added?'yongshenBackfill':'yongshen']:{choice,result:found}};
      const payload=GG.ai.buildRequest(record);
      firstRecord ??= record;
      firstPayload ??= payload;
      assert.equal(payload.yongshen.ruleId,rule.id);
      assert.equal(payload.yongshen.added,added);
      assert.equal(compact(payload.yongshen),compact(found));
      const response=await pinned.request(JSON.stringify(payload));
      const responseCurrent=await current.request(JSON.stringify(payload));
      assert.equal(response.status,200,JSON.stringify(await response.clone().json()));
      assert.equal(responseCurrent.status,200,JSON.stringify(await responseCurrent.clone().json()));
      assert.equal((await response.json()).yongshen,true);
      assert.equal((await responseCurrent.json()).yongshen,true);
      const call=pinned.calls.at(-1);
      const prompt=call.messages[0].content.match(/<yongshen>[\s\S]+?<\/yongshen>/)?.[0];
      assert(prompt);
      const mainPrompt=current.calls.at(-1).messages[0].content.match(/<yongshen>[\s\S]+?<\/yongshen>/)?.[0];
      assert.equal(mainPrompt,prompt);
      assert.equal((prompt.match(/標出的爻:/g)||[]).length,found.picked.length);
      assert.equal(prompt.includes('起卦後才補選'),added);
      if(found.found==='hidden'||found.relations.every(x=>x.type==='chiShi')) assert(!prompt.includes('五行關係:'));
      const marks=found.candidates.filter(x=>found.picked.includes(x.position));
      const notes=new Set(flag?[flag]:[]);
      if(rule.standing==='disputed'&&type!=='friend') notes.add('取法有爭議');
      if(type==='friend') notes.add('單一古籍來源');
      if(found.found!=='primary') notes.add(found.found==='hidden'?'伏神取用':'變爻取用');
      if(found.candidates.length>1) notes.add('多現取捨');
      const coloredRelations=found.found==='hidden'?[]:Array.from(found.relations,r=>({position:r.position,type:r.type,text:relationText(r.type,marks.find(x=>x.position===r.position),shi)}));
      const target=rule.target.relative||(rule.target.kind==='shi'?'世爻':'應爻');
      const readLead = flag==='健康安全' ? '先處理健康問題。' : flag==='問意與選項衝突' ? '題目與選項指向不同對象，先釐清問意。' : '';
      const markNames=marks.map(m=>positions[m.position]).join('、');
      const interpreted = found.found==='changed' ? `這個問法看${markNames}動後變出的${target}。`
        : found.found==='hidden' ? `這個問法看伏在${markNames}下的${target}，此版只標其位置。`
        : `依照目前選項，這個問法看${markNames}的${target}。`;
      const scope = found.pickedBy==='all'?' 目前資料不足以分主次，將候選爻並列。':'';
      const basisNotes=type==='friend' ? '《卜筮正宗》有直接載明。現行 Worker 把它列在「有爭議」，目前紀錄只支持「單一來源」，須審查措辭。'
        : rule.standing==='disputed' ? '不同取法會改變解讀重點，觀觀採其中一種。'
        : rule.standing==='extension'||type==='pet' ? '這個現代情境採觀觀延伸取法。' : '';
      board.scenarios.push({id:id+'-'+type,type,label,question,ruleId:rule.id,target,added,marks,found:found.found,
        candidates:found.candidates,pickLabel:labels[found.pickedBy],relations:coloredRelations,secondary:found.secondary,
        rawRelations:found.relations,flags:[...notes],standing:type==='friend'?'單一來源':status[rule.standing],
        workerStanding:status[rule.standing],basisNotes,rule:ruleView(rule),
        extraRules:[...(found.found!=='primary'?[ruleView(GG.YONGSHEN.general.absent)]:[]),...(found.candidates.length>1?[ruleView(GG.YONGSHEN.general.multi)]:[])],
        simulation:{lead:readLead,content:interpreted+scope,action,negative:legacy?.negative_example||null},
        evidence:{pinned:response.status,current:responseCurrent.status,included:true,prompt,systemHash:hash(call.system[0].text),
          payloadHash:hash(JSON.stringify(payload)),prior:legacy?.id||null,model:'not_verified'}});
    }
    result.push(board);
  }
  assert.equal(result.length,12);
  assert.equal(legacyMatches,12);
  assert.equal(pinned.calls.length,36);
  assert.equal(current.calls.length,36);
  const paths=[];
  const flow = async (name, mutate) => {
    const attempts=[];
    const response = await GG.ai.interpret(firstRecord, async (_url, options) => {
      const payload=JSON.parse(options.body);
      const mode=payload.yongshen?'marked':payload.najia?'chart':'base';
      const request=mutate(structuredClone(payload),mode);
      const local=await pinned.request(JSON.stringify(request));
      attempts.push({mode,status:local.status});
      return local;
    });
    assert.equal(response.ok,true);
    assert.equal(response.yongshen,undefined);
    paths.push({name,attempts});
    return response;
  };
  assert.equal((await flow('取用資料未通過，保留排盤', (payload,mode)=> {
    if(mode==='marked') payload.yongshen.picked=[]; return payload;
  })).yongshenDropped,true);
  const full=await flow('取用與排盤未通過，只送基礎卦象', (payload,mode)=>{
    if(mode==='marked') payload.yongshen.picked=[];
    if(mode==='chart') delete payload.najia.pillars;
    return payload;
  });
  assert(full.yongshenDropped&&full.chartDropped);
  assert.deepEqual(paths.map(x=>x.attempts.map(a=>a.status)),[[400,200],[400,400,200]]);
  const {analysis,najia}=chartFor([7,7,7,8,8,9]);
  delete najia.hidden;
  const choice=types.score[1];
  const absent=GG.yongshen.resolve(najia,choice);
  assert.equal(absent.found,'none');
  const withoutHidden={...firstRecord,najia,question:'成績是否達標？',ruleTrace:GG.rules.zhuxiV1(analysis),movingLines:analysis.moving,
    primaryHex:analysis.primary,changedHex:analysis.changed,yongshen:{choice,result:absent}};
  const absentResp=await pinned.request(JSON.stringify(GG.ai.buildRequest(withoutHidden)));
  assert.equal(absentResp.status,200);
  assert.match(pinned.calls.at(-1).messages[0].content,/伏神都找不到/);

  const document={version:'v3d21',commit,workerMainBlob:'b87eed16e1c155c913955c92de3edcce3ec8a096',castAt,timezone,ziRule,
    evidence:{local:36,legacyMatches,paths,controlledMissing:{name:'移除伏神的受控缺資料測試',sourceCase:'GG-11',status:absentResp.status,prompt:pinned.calls.at(-1).messages[0].content.match(/<yongshen>[\s\S]+?<\/yongshen>/)[0]},
      upstream:'offline-stub',reported:{pr204:[1347],pr205:[1354,533,55]}},
    sourceLinks:{pr204:repo+'/pull/204',pr205:repo+'/pull/205',data:repo+'/blob/main/guanguan/data/yongshen.js',
      worker:repo+'/blob/main/ven-i/worker.js',pinnedWorker:repo+'/blob/'+commit+'/ven-i/worker.js',
      collation:repo+'/blob/main/guanguan/docs/2026-12-06-yongshen-collation.md',
      prior:'evidence/cases.json'},
    sources,cases:result};
  fs.writeFileSync(process.argv[2],JSON.stringify(document,null,2)+'\n');
  console.log('Passed: 12 fixed charts, 36 scenarios × 2 Workers, 12 prior projections, 2 downgrade paths, 1 controlled absence. External requests: 0.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
