'use strict';

const strategies = {
  concise: {label:'精简表达', rule:'用最短的清晰表达保留所有关键条件。保持原有交付形式，不凭空增加角色、流程、字数或栏目。'},
  plan: {label:'步骤规划', rule:'按先后顺序拆成可执行的步骤。只有用户需要时才补依赖、负责人或验收项。'},
  format: {label:'规范输出', rule:'明确用户要求的输出格式和字段。保留字段名与变量，说明缺失值如何处理。'},
  diagnosis: {label:'问题诊断', rule:'对照实际偏差和期望，定位最可能的原因并只修相关部分。区分提示词问题和缺材料、模型能力或权限。'}
};

function pickStrategy(text) {
  if (/总是.{0,10}(跑题|漏|太长|出错|加|失败)|不符合|诊断|报错|上次.{0,12}(太长|错|失败)|跑偏/.test(text)) return 'diagnosis';
  if (/(输出|返回|保留|列出|整理成|做成).{0,12}(JSON|字段|表格|CSV|Markdown)|模板|\{\{/i.test(text)) return 'format';
  if (/工作计划|学习计划|项目计划|行动计划|实施方案|步骤|路线图|里程碑|分阶段/.test(text)) return 'plan';
  return 'concise';
}

const revisionChoices = [
  {label:'再简洁一点', text:'压缩表述，保留原有约束和输出结构。'},
  {label:'语气更自然', text:'把语气改得自然平实，保留事实、术语和格式。'},
  {label:'补齐缺失规则', text:'补充资料缺失时的处理方式，保留已有规则。'}
];

function offlineRevision(base, request) {
  let extra;
  if (request === revisionChoices[0].text) extra='表述简洁，删去重复说明，保留交付格式和关键信息。';
  else if (request === revisionChoices[1].text) extra='采用自然平实的语气，保留原有事实、术语和格式。';
  else if (request === revisionChoices[2].text) extra='若缺少信息，标记为待补充。已有明确的缺失处理规则时，按原规则执行。';
  else {
    const append = /^(?:请)?(?:补充[：:]|加上|补上|新增[：:])\s*(.+)$/s.exec(request);
    if (!append) return {status:'ask',note:'离线模式支持上方三个快捷要求，或输入“补充：具体要求”。接入文字模型后可按任意要求定向修改。'};
    extra=append[1].trim();
  }
  const text=base.prompt.includes(extra)?base.prompt:base.prompt+'\n\n'+extra;
  return {status:'ok',kind:'改写',prompt:text,note:'离线模式把要求追加到当前稿。请核对它与已有要求是否冲突。',checks:[]};
}

// Split Chinese and English prose into short sections, retaining punctuation and whitespace.
function diffSections(before, after) {
  const split = value => value.match(/[^。！？；!?;\n]+[。！？；!?;]*|[。！？；!?;]+|\n+/gu) || [];
  const left=split(before), right=split(after);
  let first=0, tail=0;
  while (first<left.length && first<right.length && left[first]===right[first]) first++;
  while (tail<left.length-first && tail<right.length-first && left.at(-1-tail)===right.at(-1-tail)) tail++;
  const a=left.slice(first,left.length-tail), b=right.slice(first,right.length-tail);
  // Bound work even when every character is punctuation.
  if ((a.length+1)*(b.length+1)>120000) return [{removed:a.join(''),added:b.join('')}];
  const n=b.length+1, matrix=new Uint16Array((a.length+1)*n), differences=[];
  for(let i=a.length-1;i>=0;i--) {
    for(let j=b.length-1;j>=0;j--) {
      matrix[i*n+j]=a[i]===b[j]?1+matrix[(i+1)*n+j+1]:Math.max(matrix[(i+1)*n+j],matrix[i*n+j+1]);
    }
  }
  let i=0,j=0,removed='',added='';
  const flush=()=>{
    if(removed||added) differences.push({removed,added});
    removed=added='';
  };
  while(i<a.length||j<b.length){
    if(i<a.length&&j<b.length&&a[i]===b[j]){flush();i++;j++;continue;}
    if(i<a.length&&(j===b.length||matrix[(i+1)*n+j]>=matrix[i*n+j+1])) removed+=a[i++];
    else added+=b[j++];
  }
  flush();
  return differences;
}
