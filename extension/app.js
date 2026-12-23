'use strict';
const $ = id=>document.getElementById(id);
const icon = name=>'<svg aria-hidden="true"><use href="#glyph-'+name+'"/></svg>';
// Only bundled icon data and fixed, developer-defined button labels enter HTML.
document.body.insertAdjacentHTML('beforeend',symbols.replaceAll('id="','id="glyph-').replace('<svg ', '<svg class="sprite" aria-hidden="true" '));
document.querySelectorAll('[data-i]').forEach(el=>{el.outerHTML=icon(el.dataset.i);});
const narrow=matchMedia('(max-width: 759px)');
const input=$('source'), panel=$('panel'), sheet=$('sheet');
let record=null, session=null, historyList=[], cursor=-1, pending=null, message=null, automatic=false;
let typing, toastTimer, copyTimer, confirmation, configAbort, composing=false, snapshotCounter=0;
let copiedResult=null;
let revisionBase=null, revisionDraft=null;
let draftUndo=null;
let attachmentUploads={config:null,cache:new WeakMap()};
const active=()=>historyList[cursor];
const locked=()=>Boolean(record?.box && session?.salt!==record.box.salt);
const total=str=>Array.from(str).length;
const templateCommand=str=>['/模板','/prompt'].includes(str.trim().toLowerCase());
const simple=()=> !installed || !record;
function toast(text,timeout=2400) {
  clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,timeout);
}
function theme(dark) {
  document.documentElement.dataset.dark=String(dark);
  $('theme').innerHTML=icon(dark?'sun':'moon');
}
$('theme').onclick=()=>{
  const dark=document.documentElement.dataset.dark!=='true';
  theme(dark);
  if(storage) storage.local.set({dark}).catch(()=>toast('本次外观未保存。'));
};
function persist(){
  if(!storage?.session) return Promise.resolve();
  const undo=draftUndo&&!sensitive(draftUndo.text)&&!draftUndo.historyList.some(item=>sensitive(item.prompt))
    ?draftUndo:null;
  const draft=sensitive(input.value)||historyList.some(item=>sensitive(item.prompt))
    ?null:{text:input.value,historyList,cursor,view:panel.dataset.view,snapshotCounter,undo};
  return storage.session.set({draft}).catch(()=>toast('会话暂存不可用，关闭后将丢失当前内容。'));
}
function show(view) {
  const changed=panel.dataset.view!==view;
  panel.dataset.view=view;
  panel.parentElement.dataset.view=view;
  input.readOnly=narrow.matches && view==='compare';
  document.querySelectorAll('.tabs button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.view===view)));
  if(changed&&narrow.matches)animate(panel);
}
for (const btn of document.querySelectorAll('.tabs button')) btn.onclick=()=>{show(btn.dataset.view);persist();};
narrow.onchange=()=>show(panel.dataset.view);
$('expand').onclick=async()=>{await persist();await chrome.tabs.create({url:chrome.runtime.getURL('index.html#wide')});window.close();};

function animate(el){
  el.classList.remove('enter');void el.offsetWidth;el.classList.add('enter');
}
function appendPrompt(value) {
  const area=$('out');area.replaceChildren();
  for(const part of value.split(/(\{\{[^{}\n]+\}\}|\n\n)/g)) {
    if(part.startsWith('{{')&&part.endsWith('}}')){const mark=document.createElement('mark');mark.textContent=part;area.append(mark);}
    else if(part==='\n\n'){const gap=document.createElement('span');gap.className='break';gap.textContent=part;area.append(gap);}
    else area.append(document.createTextNode(part));
  }
  area.scrollTop=0;animate(area);
}
function showCopied(result){
  const button=$('copy');
  copiedResult=result;
  button.toggleAttribute('data-copied',!!result);
  button.setAttribute('aria-label',result?'已复制':'复制提示词');
}
function draw() {
  const value=input.value.trim(), result=active(), n=total(input.value);
  const waiting=Boolean(pending), has=!!result&&!waiting&&!message;
  const restoreFocus=!waiting&&document.activeElement===$('cancel');
  const hasAttachments=attachmentKit.has();
  const stagedInPopup=hasAttachments&&document.documentElement.classList.contains('popup');
  const review=!!(result||waiting||message);
  if(!review && panel.dataset.view!=='input')show('input');
  panel.parentElement.classList.toggle('review',review);
  panel.classList.toggle('empty',!n);
  $('count').textContent=n>12000?'超出 '+(n-12000).toLocaleString('zh-CN')+' 字':n.toLocaleString('zh-CN')+' 字';
  $('count').classList.toggle('danger',n>12000);
  $('clear').disabled=!input.value.length;
  $('undoDraft').hidden=!draftUndo;
  $('examples').parentElement.hidden=!!draftUndo;
  $('generate').disabled=!waiting&&(!value||n>12000);
  $('generate').innerHTML=waiting?icon('stop')+'停止生成':icon('spark')+'增强提示词';
  $('generate').setAttribute('aria-label',waiting?'停止生成':'增强提示词');
  $('auto').setAttribute('aria-checked',String(automatic));
  $('auto').disabled=locked()||hasAttachments;
  $('auto').title=hasAttachments?'附件需要手动确认发送':'';
  $('attach').disabled=waiting;
  $('expand').disabled=stagedInPopup;
  $('expand').title=stagedInPopup?'附件暂存在弹窗中。可先增强或移除附件，再展开。':'在新标签页中展开';
  $('speak').disabled=stagedInPopup;
  $('speak').title=stagedInPopup?'可先展开澄言，再结合语音和附件。':'语音输入与识别设置';
  const busyLabel=$('busyLabel');
  const status=pending?.attachments?'正在处理附件并增强…':pending?.revision?'正在修改…':'正在增强…';
  if(busyLabel.textContent!==status)busyLabel.textContent=status;
  $('busy').hidden=!waiting;
  $('blank').hidden=!!result||waiting||!!message;
  $('notice').hidden=!message || waiting;
  $('clarifyOpen').hidden=!message?.questions?.length;
  if(message){
    $('noticeTitle').textContent=message.title;
    $('noticeText').textContent=message.text;
    $('back').textContent=result?'回到上一版':'返回修改';
  }
  const output=$('out');
  const reveal=has&&output.hidden;
  output.hidden=!has;
  if(has&&output.textContent!==result.prompt)appendPrompt(result.prompt);
  else if(reveal)animate(output);
  if(!result)output.replaceChildren();
  $('versions').hidden=!has||historyList.length<2;
  $('prev').disabled=cursor<=0;$('next').disabled=cursor>=historyList.length-1;
  $('version').textContent=result?'第 '+result.number+' 版':'';
  $('kind').hidden=!has||historyList.length>1;
  $('kind').textContent=result?.kind||'';
  $('notes').hidden=!has;
  $('applyResult').hidden=!has;
  const canFit=has&&total(result.prompt)<=12000;
  $('applyResult').disabled=!canFit||result.prompt===input.value;
  $('applyResult').title=has&&!canFit?'输入框最多 12,000 字，可复制完整结果。':'将当前增强结果填入原文';
  $('favorite').hidden=!has;
  $('length').textContent=has?total(result.prompt)+' 字':'';
  $('copy').disabled=!has;$('redo').disabled=waiting||!value||n>12000||(!result&&!message);
  $('refine').disabled=!has;
  if(copiedResult&&(!has||copiedResult!==result)){
    clearTimeout(copyTimer);
    showCopied(null);
  }
  $('modelName').textContent=simple()?'离线演示':record.model+(locked()?' · 已锁定':'');
  $('model').title=simple()?'打开模型设置':record.model+' · '+record.endpoint;
  $('hint').textContent=simple()?'文字增强使用本地规则':(locked()?'点击模型解锁':'文字发送至 '+endpointOf(record.endpoint).host);
  $('hint').title=$('hint').textContent;
  if(restoreFocus)(has?$('copy'):message?$('back'):input).focus({preventScroll:true});
}
function autoOff(){automatic=false;clearTimeout(typing);}
function cancel(announce=true){
  clearTimeout(typing);
  if(!pending) return;
  const old=pending;pending=null;clearTimeout(old.timer);old.controller.abort();
  if(old.clarification)message=old.originalMessage;
  if(announce) {draw();toast('已停止生成');}
}
function resetResults() {
  historyList=[];cursor=-1;snapshotCounter=0;revisionBase=revisionDraft=null;message=null;
}
function edit() {
  cancel(false);draftUndo=null;resetResults();draw();persist();
  if(automatic&&!composing&&input.value.trim()&&!templateCommand(input.value)&&total(input.value)<=12000&&!sheet.open)
    typing=setTimeout(()=>run(false),1300);
}
function applyToInput(value) {
  autoOff();cancel(false);show('input');
  if(value!==input.value){
    draftUndo={text:input.value,historyList,cursor,snapshotCounter,start:input.selectionStart,end:input.selectionEnd};
    input.value=value;
    input.setSelectionRange(value.length,value.length);
    resetResults();
  }
  draw();persist();input.focus();
}
function undoDraft() {
  if(!draftUndo)return;
  const {text,start,end,...previous}=draftUndo;
  draftUndo=null;
  resetResults();
  ({historyList,cursor,snapshotCounter}=previous);
  input.value=text;
  show('input');draw();persist();
  input.focus();input.setSelectionRange(start,end);
  toast('已恢复回填前的原文。');
}
input.addEventListener('compositionstart',()=>{composing=true;clearTimeout(typing);});
input.addEventListener('compositionend',()=>{composing=false;edit();});
input.oninput=edit;
input.onkeydown=e=>{
  if(draftUndo&&(e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='z'&&!e.isComposing){
    e.preventDefault();undoDraft();
  }
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.isComposing&&!pending){e.preventDefault();run(true);}
};
$('undoDraft').onclick=undoDraft;
$('clear').onclick=()=>{input.value='';edit();input.focus();};
$('prev').onclick=()=>{if(cursor>0){cursor--;draw();persist();}};
$('next').onclick=()=>{if(cursor<historyList.length-1){cursor++;draw();persist();}};
$('back').onclick=()=>{message=null;if(!active()){show('input');input.focus();}draw();};
$('generate').onclick=()=>pending?cancel():run(true);
$('redo').onclick=()=>run(true);
$('cancel').onclick=()=>cancel();
$('applyResult').onclick=()=>{
  const result=active();
  if(!result||message||pending||$('applyResult').disabled)return;
  applyToInput(result.prompt);
  toast('已回填到原文，可继续编辑或撤销。');
};
$('copy').onclick=async()=>{
  const result=active();if(!result||message||pending)return;
  try {
    await navigator.clipboard.writeText(result.prompt);
    if(active()!==result||message||pending)return;
    showCopied(result);
    if(result.usesAttachments)toast('已复制提示词。若提示词引用附件，请在目标 AI 中附上相关材料。',4200);
    clearTimeout(copyTimer);copyTimer=setTimeout(()=>showCopied(null),1600);
  } catch {
    if(active()!==result||message||pending)return;
    const range=document.createRange();range.selectNodeContents($('out'));
    getSelection().removeAllRanges();getSelection().addRange(range);
    toast(result.usesAttachments?'已选中正文，请手动复制，并在目标 AI 中附上相关材料。':'已选中正文，请按 Ctrl / ⌘ + C 复制。');
  }
};
function menu(open){$('list').hidden=!open;$('examples').setAttribute('aria-expanded',String(open));}
$('examples').onclick=()=>menu($('list').hidden);
document.addEventListener('click',e=>{if(!e.target.closest('#examples,#list')) menu(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('list').hidden){menu(false);$('examples').focus();}});
const exampleCategory=$('exampleCategory');
exampleCategory.replaceChildren(...sampleCategories.map(category=>new Option(category,category)));
function renderExamples(){
  const buttons=samples.filter(item=>item.category===exampleCategory.value).map(item=>{
    const btn=document.createElement('button');
    btn.type='button';btn.innerHTML=icon(item.icon);btn.append(item.name);
    btn.onclick=()=>{menu(false);autoOff();input.value=item.source;edit();input.focus();};
    return btn;
  });
  $('exampleItems').replaceChildren(...buttons);
}
exampleCategory.onchange=renderExamples;
renderExamples();
function modal(id,title){
  clearTimeout(typing);menu(false);$('toast').hidden=true;
  for(const el of ['config','changes','revisionForm','clarificationForm','question','unlock'])$(el).hidden=el!==id;
  $('credit').hidden=id!=='config';$('sheetTitle').textContent=title;$('feedback').hidden=true;
  if(!sheet.open) sheet.showModal();
  sheet.scrollTop=0;
}
function clearSecrets(){
  for(const id of ['token','pass','phrase']) $(id).value='';
}
function close(){
  configAbort?.abort();confirmation=null;clearSecrets();sheet.close();
}
sheet.oncancel=e=>{e.preventDefault();close();};
$('close').onclick=$('no').onclick=close;
function ask(title,text,action,fn){
  modal('question',title);$('questionText').textContent=text;$('yes').textContent=action;confirmation=fn;$('no').focus();
}
$('yes').onclick=()=>{const next=confirmation;close();next?.();};
$('auto').onclick=()=>{
  if(automatic){autoOff();draw();return;}
  const enable=()=>{automatic=true;draw();toast('下次输入停顿 1.3 秒后自动增强');};
  if(simple()) return enable();
  ask('开启自动增强？','在此窗口内，输入停顿 1.3 秒后会将框内全文发送至 '+endpointOf(record.endpoint).host+'。每次请求都可能计费。请先移除敏感信息。关闭窗口后自动关闭。','本次开启',enable);
};
$('notes').onclick=()=>{
  const item=active();if(!item)return;
  const prior=historyList.find(entry=>entry.id===item.parentId);
  const picker=$('compareBase');
  picker.options[1].disabled=!prior;
  picker.value=prior?'prior':'source';
  $('changeNote').textContent=[item.strategy&&strategies[item.strategy]?.label,item.note].filter(Boolean).join(' · ');
  $('changeNote').hidden=!$('changeNote').textContent;
  const checks=$('changeChecks');checks.replaceChildren();
  checks.hidden=!item.checks?.length;
  if(!checks.hidden){
    const title=document.createElement('strong');
    title.textContent='建议测试 · 未实测';
    const list=document.createElement('ul');
    for(const text of item.checks){
      const li=document.createElement('li');li.textContent=text;list.append(li);
    }
    checks.append(title,list);
  }
  picker.onchange=()=>{
    const before=picker.value==='prior'&&prior?prior.prompt:input.value.trim();
    const list=$('changeList');list.replaceChildren();
    for(const group of diffSections(before,item.prompt)){
      const pair=document.createElement('div');pair.className='change-pair';
      for(const [type,label,tag] of [['removed','删除','del'],['added','新增','ins']]){
        if(!group[type].trim())continue;
        const row=document.createElement('div');row.className='change-row '+type;
        const badge=document.createElement('b');badge.textContent=label;
        const body=document.createElement(tag);body.textContent=group[type].trim();
        row.append(badge,body);pair.append(row);
      }
      if(pair.childElementCount)list.append(pair);
    }
    if(!list.childElementCount)list.textContent='没有需要高亮的文字变化。';
    list.scrollTop=0;
  };
  picker.onchange();
  modal('changes','第 '+item.number+' 版 · 文字改动');
};

for(const option of revisionChoices){
  const button=document.createElement('button');
  button.type='button';button.className='secondary';button.textContent=option.label;
  button.onclick=()=>{$('revText').value=option.text;$('revText').focus();};
  $('revChoices').append(button);
}
function openRevision(text) {
  const base=active();
  if(!base||pending||message)return false;
  revisionBase=base;
  $('revText').value=text??(revisionDraft?.base===base?revisionDraft.request:'');
  $('revBase').textContent='正在修改第 '+base.number+' 版';
  $('revRoute').textContent=simple()
    ?'离线模式可用上方快捷要求，也可输入“补充：具体要求”。'
    :'原文、当前稿和修改要求将发至 '+endpointOf(record.endpoint).host+'，可能计费。';
  $('revSpeak').disabled=!installed;
  modal('revisionForm','继续修改');$('revText').focus();
  return true;
}
$('refine').onclick=()=>openRevision();
$('revisionForm').onsubmit=e=>{
  e.preventDefault();
  const request=$('revText').value.trim(), base=revisionBase;
  if(!request||request.length>1200||base!==active())return;
  if(sensitive(request)){
    feedback('修改要求中疑似有密钥，请删除后再提交。',true);
    return;
  }
  revisionDraft={base,request};close();run(true,revisionDraft);
};
$('revText').oninput=()=>{$('feedback').hidden=true;};

function openClarification(){
  const prompt=message;
  if(!prompt?.questions?.length||pending)return;
  const list=$('clarifyQuestions');
  list.replaceChildren();
  const collect=()=>Array.from(list.querySelectorAll('fieldset'),group=>({
    question:group.querySelector('legend').textContent,answer:group.querySelector('textarea').value.trim()
  }));
  for(const question of prompt.questions){
    const group=document.createElement('fieldset');
    const legend=document.createElement('legend');
    legend.textContent=question.question;
    group.append(legend);
    const custom=document.createElement('textarea');
    custom.className='library-text';custom.rows=2;custom.maxLength=600;
    custom.placeholder='用你自己的话补充';custom.setAttribute('aria-label','自行补充 · '+question.question);
    custom.value=prompt.draft?.find(item=>item.question===question.question)?.answer||'';
    for(const option of question.options){
      const button=document.createElement('button');
      button.type='button';button.className='clarify-option';button.textContent=option;
      button.setAttribute('aria-pressed',String(custom.value===option));
      button.onclick=()=>{
        custom.value=option;
        for(const choice of group.querySelectorAll('button'))choice.setAttribute('aria-pressed',String(choice===button));
        prompt.draft=collect();
        $('feedback').hidden=true;
      };
      group.append(button);
    }
    custom.oninput=()=>{
      for(const choice of group.querySelectorAll('button'))choice.setAttribute('aria-pressed',String(choice.textContent===custom.value.trim()));
      prompt.draft=collect();
      $('feedback').hidden=true;
    };
    group.append(custom);list.append(group);
  }
  $('clarifyNote').textContent=prompt.text;
  $('clarifyRoute').textContent=simple()?'澄言会在本机把补充整理进提示词。'
    :'提交后，原文与补充将发给 '+endpointOf(record.endpoint).host+'，可能计费。';
  $('clarificationForm').onsubmit=e=>{
    e.preventDefault();
    if(message!==prompt)return;
    const answers=collect();
    const invalid=answers.findIndex(item=>!item.answer||item.answer.length>600||sensitive(item.answer));
    if(invalid!==-1){
      list.querySelectorAll('textarea')[invalid].focus();
      feedback('请为每个问题选择一个方向或填写补充，并移除疑似密钥的内容。',true);
      return;
    }
    prompt.draft=answers;
    const prior=prompt.clarification;
    close();
    run(true,null,{answers:[...(prior?.answers||[]),...answers],round:(prior?.round||0)+1});
  };
  modal('clarificationForm','补充需求');
  $('close').focus();
}
$('clarifyOpen').onclick=openClarification;
$('clarifyBack').onclick=close;

async function run(manual,revision=null,clarification=null,attachments=null) {
  clearTimeout(typing);
  const source=input.value.trim();
  if(!source || total(input.value)>12000 || pending || composing || sheet.open || $('voice').open || $('library').open || $('changelog').open || attachmentKit.dialog.open)return;
  if(revision && revision.base!==active())return;
  if(sensitive(source)){autoOff();draw();toast('发现疑似密钥，请移除后再增强。',4000);return;}
  if(locked()){autoOff();openUnlock();return;}
  if(attachmentKit.has()&&!attachments){
    if(!manual)return;
    if(simple()){toast('接入文字模型后可使用附件增强。',4000);return;}
    const config=record;
    let items;
    try{items=attachmentKit.selection(config);}
    catch(error){toast(error.message,4400);return;}
    const parts=[['text','段文字摘录'],['image','张图片'],['file','份文档原件']].map(([mode,label])=>{
      const count=items.filter(item=>item.mode===mode).length;
      return count?count+' '+label:'';
    }).filter(Boolean);
    const original=items.some(item=>item.mode==='file');
    const detail=original?' 文档原件由 DeepSeek 解析，可能另计费用。澄言请求文件在 1 小时后过期。':'';
    ask('发送附件并增强？','原文与 '+parts.join('、')+' 将发给 '+endpointOf(config.endpoint).host+'，可能计费。'+detail,'发送并增强',()=>{
      if(record!==config||input.value.trim()!==source)return toast('原文或模型已变化，请重新确认。');
      if(attachmentUploads.config!==config)attachmentUploads={config,cache:new WeakMap()};
      run(true,revision,clarification,{items,uploads:attachmentUploads.cache});
    });
    return;
  }
  const req={controller:new AbortController(),timer:0,revision,clarification,attachments,originalMessage:message};
  const strategy=revision?.base.strategy||pickStrategy(source+'\n'+(clarification?.answers.map(item=>item.answer).join('\n')||''));
  const focused=document.activeElement;
  const moveFocus=manual&&(focused===$('redo')||
    narrow.matches&&panel.dataset.view!=='compare'&&(focused===$('generate')||focused===input));
  clearTimeout(toastTimer);
  $('toast').hidden=true;
  const hadUndo=!!draftUndo;
  draftUndo=null;pending=req;message=null;
  if(manual && panel.dataset.view!=='compare')show('output');
  draw();
  if(hadUndo)persist();
  if(moveFocus)$('cancel').focus({preventScroll:true});
  const time=attachments?.items.some(item=>item.mode==='file')?180:45;
  req.timer=setTimeout(()=>{if(pending===req){cancel(false);autoOff();message={...message,title:'请求超时',text:'已等候 '+time+' 秒，请稍后重试或检查附件与模型设置。'};show('output');draw();}},time*1000);
  try{
    let answer;
    if(simple()){
      await new Promise(resolve=>setTimeout(resolve,620));
      if(revision)answer=offlineRevision(revision.base,revision.request);
      else answer=clarification?structuredDraft(source,clarification):localExample(source,snapshotCounter);
    } else {
      const config=record;
      await allowHost(config,manual);
      if(pending!==req)return;
      const token=await unseal(config,session);
      const parts=[source,revision?.base.prompt||'',revision?.request||'',...((clarification?.answers||[]).flatMap(x=>[x.question,x.answer])),
        ...(attachments?.items.filter(item=>item.mode==='text').map(item=>item.text)||[])];
      if(parts.some(sensitive)||(token&&parts.some(part=>part.includes(token)))) {
        throw new Error('待处理的文字中疑似包含密钥，请核对后重试。');
      }
      if(pending!==req)return;
      answer=await sendChat(config,token,source,snapshotCounter,req.controller.signal,revision,clarification,attachments);
    }
    if(pending!==req)return;
    if(answer.status!=='ok') {
      message={title:answer.status==='ask'?'再补充一点信息':'这条需求需要调整',text:answer.note};
      if(answer.status==='ask'&&!revision&&(clarification?.round||0)<2){
        message.questions=clarificationQuestions(answer.questions,source);
        message.clarification=clarification;
      }
    } else {
      const previous=revision?.base||historyList.at(-1);
      const usesAttachments=!!(attachments||revision?.base.usesAttachments);
      if(answer.prompt===previous?.prompt&&usesAttachments===!!previous.usesAttachments) toast('本次结果和底稿相同，已保留当前版本。');
      else {
        publishVersion({...answer,usesAttachments},strategy,previous);
        if(revision)revisionDraft=null;
      }
      if(attachments)attachmentKit.clear();
    }
  } catch(err) {
    if(pending!==req)return;
    req.controller.abort();
    autoOff();message={...(clarification?req.originalMessage:null),title:'未能增强',text:err instanceof Error?err.message:'请检查模型设置后重试。'};
  } finally {
    clearTimeout(req.timer);
    if(pending===req){
      pending=null;
      if(!manual && narrow.matches && panel.dataset.view==='input')toast(message?'请查看增强结果中的提示':'增强完成，点击“增强结果”查看');
      draw();persist();
      if(manual&&message?.questions&&!sheet.open&&!$('voice').open&&!$('library').open&&!$('changelog').open)openClarification();
    }
  }
}

function publishVersion(answer,strategy,parent) {
  if(sensitive(answer.prompt))throw new Error('返回的提示词疑似包含密钥，已拦截。');
  snapshotCounter++;
  historyList.push({...answer,id:crypto.randomUUID(),number:snapshotCounter,strategy,parentId:parent?.id});
  historyList=historyList.slice(-5);cursor=historyList.length-1;
}

function feedback(text,err=false){
  $('feedback').hidden=false;$('feedback').textContent=text;$('feedback').classList.toggle('error',err);
  $('feedback').scrollIntoView({block:'nearest'});
}
function target(){
  let info;
  try{info=endpointOf($('address').value);}catch{}
  $('target').textContent=info?'请求地址 '+info.endpoint:'兼容 OpenAI Chat Completions，可填基础地址或完整路径。';
  const local=info?.loop&&!$('token').value;
  $('passLabel').hidden=!!local;
  $('token').placeholder=local?'本机模型可留空':'仅在本机加密保存';
  $('save').textContent=local?'保存本机配置':'加密保存';
}
function openSettings(){
  cancel(false);autoOff();draw();clearSecrets();
  $('address').value=record?.endpoint||'';$('modelId').value=record?.model||'';
  $('forget').hidden=!record;$('lock').hidden=!record?.box||locked();
  $('configIntro').textContent=installed?(record?'更换配置需重新填写密钥。保存后覆盖旧配置。':'接入自己的模型，或关闭此窗口继续离线试用。'):'当前是离线预览。安装扩展后可在这里接入模型，请勿在预览中填写真实密钥。';
  $('security').textContent='保存不联网。测试发送固定短句，增强发送原文，均可能计费。密钥只发给上述接口，口令留在本机。';
  $('token').disabled=$('pass').disabled=$('save').disabled=$('probe').disabled=!installed;
  target();modal('config','模型设置');
}
$('settings').onclick=openSettings;
$('model').onclick=()=>locked()?openUnlock():openSettings();
$('address').oninput=$('token').oninput=target;
function openUnlock(){
  clearSecrets();$('unlockIntro').textContent=record.model+' · '+endpointOf(record.endpoint).host+'。口令仅用于本机解锁，浏览器重启后需再次输入。';
  modal('unlock','解锁 API Key');$('phrase').focus();
}
$('replace').onclick=openSettings;
$('unlock').onsubmit=async e=>{
  e.preventDefault();
  const config=record,pass=$('phrase').value;$('phrase').value='';
  try{
    const material=await unlockRecord(config,pass);
    if(!sheet.open||$('unlock').hidden||config!==record)return;
    await storage.session?.set({unlocked:material});
    session=material;close();draw();toast('已解锁，点击增强即可发送。');
  }catch{feedback('口令不正确或配置已变更，请重试。',true);}
};
function fields(){
  const token=$('token').value.trim();
  return {config:validateConfig($('address').value,$('modelId').value.trim(),token),token};
}
function settingsBusy(busy){
  $('probe').disabled=$('save').disabled=busy;
  for(const id of ['address','modelId','token','pass']) $(id).readOnly=busy;
  $('lock').disabled=$('forget').disabled=busy;
}
$('probe').onclick=async()=>{
  if(!installed)return;
  const controller=new AbortController();configAbort=controller;
  const timer=setTimeout(()=>controller.abort('timeout'),20000);
  try{
    const {config,token}=fields();settingsBusy(true);feedback('正在测试连接…');
    await allowHost(config,true);
    if(controller.signal.aborted)throw new Error();
    await sendChat(config,token,null,0,controller.signal);
    feedback('收到模型回复，连接正常。尚未保存本次配置。');
  } catch(err){
    if(controller.signal.reason==='timeout')feedback('测试超时，请检查地址或稍后再试。',true);
    else if(!controller.signal.aborted)feedback(err.message,true);
  } finally{clearTimeout(timer);configAbort=null;settingsBusy(false);}
};
async function revoke(old,current){
  if(!old)return;
  const p=endpointOf(old.endpoint,old.protocol).pattern;
  const other=old.protocol?'record':'asrRecord';
  const shared=(await storage.local.get(other))[other];
  if(shared && endpointOf(shared.endpoint,shared.protocol).pattern===p)return;
  if(!current||p!==endpointOf(current.endpoint,current.protocol).pattern){
    try {await chrome.permissions.remove({origins:[p]});} catch {toast('请在扩展管理页检查旧接口授权。');}
  }
}
$('config').onsubmit=async e=>{
  e.preventDefault();if(!installed||$('save').disabled)return;
  try{
    const {config,token}=fields();settingsBusy(true);
    const saved=await seal(config,token,$('pass').value);
    if(!sheet.open||$('config').hidden)return;
    const old=record;
    await storage.session?.remove('unlocked');
    await storage.local.set({record:saved.record});
    record=saved.record;session=saved.session;
    if(session)await storage.session?.set({unlocked:session});
    close();edit();show('input');toast('已保存到本机，点击增强时才会发送。');
    await revoke(old,record);
  } catch(err){feedback(err.message,true);}
  finally{settingsBusy(false);}
};
$('lock').onclick=async()=>{await storage.session?.remove('unlocked');session=null;close();draw();toast('密钥已锁定');};
$('forget').onclick=()=>ask('移除模型配置？','本机保存的地址、模型名称和加密密钥都会被移除。此操作不会注销服务商的密钥。','移除',async()=>{
  const old=record;
  await storage.local.remove('record');await storage.session?.remove('unlocked');
  record=session=null;edit();show('input');await revoke(old,null);toast('已移除配置，切换到离线演示。');
});
async function start(){
  theme(matchMedia('(prefers-color-scheme: dark)').matches);
  show('input');
  if(!installed){
    input.value=samples[0].source;
    historyList=[{...localExample(input.value,0),number:1,strategy:pickStrategy(input.value)}];cursor=0;snapshotCounter=1;
    if(narrow.matches)show('compare');
  } else {
    await storage.local.setAccessLevel?.({accessLevel:'TRUSTED_CONTEXTS'});
    const local=await storage.local.get(['record','dark']);
    const temp=await storage.session?.get(['unlocked','draft'])||{};
    record=local.record||null;session=temp.unlocked||null;
    if(typeof local.dark==='boolean')theme(local.dark);
    if(temp.draft){
      input.value=temp.draft.text;historyList=temp.draft.historyList;cursor=temp.draft.cursor;
      snapshotCounter=temp.draft.snapshotCounter;
      draftUndo=temp.draft.undo||null;
      historyList=historyList.map((entry,i)=>({
        ...entry,id:entry.id||crypto.randomUUID(),number:entry.number||snapshotCounter-historyList.length+i+1
      }));
      show(temp.draft.view);
    }
    storage.onChanged.addListener((changes,area)=>{
      if(area==='session'&&changes.unlocked){
        cancel(false);autoOff();session=changes.unlocked.newValue||null;draw();
      }
      if(area==='local'&&changes.record){
        cancel(false);autoOff();record=changes.record.newValue||null;
        if(!record?.box||session?.salt!==record.box.salt)session=null;
        draftUndo=null;resetResults();draw();persist();
      }
    });
  }
  draw();
}
const appReady=start().catch(()=>{record=null;session=null;draw();toast('无法加载本机配置，请检查扩展权限。',5000);});
$('config').addEventListener('input',()=>{$('feedback').hidden=true;});
