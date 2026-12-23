'use strict';
(() => {
  const dialog=$('voice'), isPopup=document.documentElement.classList.contains('popup');
  const wave=dialog.querySelector('.wave');
  const bars=Array.from({length:23},()=>wave.appendChild(document.createElement('i')));
  const sections=['vReady','vSettings','vUnlock','vActive','vReview'];
  let custom=false, config=null, material=null, job=null, initialText='', initialModel=null;
  let removal=false, saving=false, autoBefore=false;
  let revisionVoice=null;
  const lockedASR=()=>config?.box && material?.salt!==config.box.salt;
  const endpoint=()=>endpointOf(config.endpoint,config.protocol);
  const chatInfo=()=>simple()?'本地规则':endpointOf(record.endpoint).host;
  function say(text,success=false){
    $('vFeedback').textContent=text;$('vFeedback').hidden=!text;
    $('vFeedback').classList.toggle('ok',success);
  }
  function screen(id){
    for(const name of sections)$(name).hidden=name!==id;
    $('vModes').hidden=id!=='vReady';
    $('voiceTitle').lastChild.textContent=id==='vSettings'?'语音识别设置':revisionVoice?'语音修改':'语音输入';
    say('');dialog.scrollTop=0;
  }
  function ready(){
    screen('vReady');
    $('vNative').setAttribute('aria-pressed',String(!custom));
    $('vCloud').setAttribute('aria-pressed',String(custom));
    $('vProvider').hidden=!custom;
    $('vFiles').hidden=!custom||!config||!!lockedASR();
    $('vName').textContent=config?config.model+(lockedASR()?' · 已锁定':''):'尚未配置语音模型';
    $('vSetup').textContent=config?'管理接口':'配置接口';
    $('vRecord').disabled=!installed||(!custom&&!SpeechAPI);
    const state=!custom?(!SpeechAPI?'浏览器未提供语音识别':'点击开始录音'):!config?'先配置自定义 ASR':lockedASR()?'点击解锁语音密钥':'点击开始录音';
    $('vState').textContent=state;$('vRecord').setAttribute('aria-label',state);
    $('vPrivacy').textContent=!installed?'离线预览不会启用麦克风，请安装扩展使用。':!custom?
      (SpeechAPI?'音频可能传至浏览器的识别服务。最长 2 分钟，支持时显示实时文字。':'请切换到自定义 ASR，也可以使用系统听写。'):
      config?'结束录音、选取文件或试转写后，音频将发给 '+endpoint().host+'，可能计费。最长 2 分钟，录音不落盘。':'支持通用转写接口、千问 ASR 和本机服务。使用单独的语音密钥。';
    $('vAuto').disabled=locked()||!installed;
    $('vAutoRow').hidden=!!revisionVoice;
    $('vChat').hidden=!!revisionVoice;
    if(locked())$('vAuto').checked=false;
    $('vChat').textContent=locked()?'请先解锁文字模型，或仅插入文字。':'增强时将使用原文和转写全文，处理方为 '+chatInfo()+(simple()?'。':'，可能计费。');
  }
  function stopTimers(j){
    clearTimeout(j.deadline);clearInterval(j.ticker);clearTimeout(j.finalTimer);
  }
  function abortJob(){
    if(!job)return;
    const old=job;job=null;stopTimers(old);old.controller.abort();
  }
  function clean(){
    for(const id of ['vToken','vPass','vPhrase','vText','vPicker'])$(id).value='';
    $('vPartial').textContent='';$('vAuto').checked=false;initialText='';initialModel=null;
  }
  function dismiss(){
    const revision=revisionVoice;
    revisionVoice=null;
    abortJob();clean();dialog.close();
    if(autoBefore && !locked())automatic=true;
    autoBefore=false;draw();
    if(revision && active()===revision.base)openRevision(revision.text);
  }
  dialog.oncancel=e=>{e.preventDefault();dismiss();};
  $('vClose').onclick=dismiss;
  window.addEventListener('pagehide',()=>{abortJob();clean();});
  function showVoice(settings=false,revision=null){
    cancel(false);menu(false);
    if(sheet.open)close();
    if(isPopup && installed){
      persist().then(()=>chrome.tabs.create({url:chrome.runtime.getURL('index.html?voice='+(settings?'settings':automatic?'auto':'start')+'#wide')})).then(()=>window.close());
      return;
    }
    initialText=input.value;initialModel=record;
    revisionVoice=revision;
    autoBefore=automatic;autoOff();draw();
    if(!revision)show('input');
    $('vAuto').checked=!revision&&autoBefore;
    ready();dialog.showModal();
    if(settings)setup();
  }
  $('speak').onclick=()=>showVoice();
  $('speechSettings').onclick=()=>showVoice(true);
  $('revSpeak').onclick=async()=>{
    const base=active(), text=$('revText').value;
    if(!base||base!==revisionBase)return;
    if(!isPopup){showVoice(false,{base,text});return;}
    if(!storage.session||sensitive(text)||sensitive(input.value)||historyList.some(item=>sensitive(item.prompt))){
      feedback('请先移除疑似密钥的文字，或展开标签页后使用语音修改。',true);
      return;
    }
    try{
      const id=crypto.randomUUID();
      await persist();
      await storage.session.set({revisionTransfer:{id,baseId:base.id,text,expires:Date.now()+60000}});
      await chrome.tabs.create({url:chrome.runtime.getURL('index.html?rev='+id+'#wide')});
      window.close();
    }catch{feedback('未能打开语音修改，请重试或先展开插件。',true);}
  };
  function switchMode(useCustom){
    custom=useCustom;ready();
    storage?.local.set({voiceMode:custom?'asr':'native'}).catch(()=>say('无法保存识别偏好。'));
  }
  $('vNative').onclick=()=>switchMode(false);
  $('vCloud').onclick=()=>switchMode(true);
  $('vLang').onchange=()=>storage?.local.set({voiceLang:$('vLang').value});
  function targetASR(){
    let info;
    const protocol=$('vProtocol').value;
    try{info=endpointOf($('vAddress').value,protocol);}catch{}
    $('vTarget').textContent=info?'识别请求将发往 '+info.endpoint:
      (protocol==='custom'?'请填写完整 URL，使用 multipart 表单并读取 text 字段。':protocol==='qwen'?'填写百炼兼容模式地址或完整 /chat/completions 路径。':'可填基础地址，自动补全 /audio/transcriptions。');
    $('vModel').placeholder=protocol==='qwen'?'例如 qwen3-asr-flash':'例如 whisper-1';
    $('vPhraseLabel').hidden=!!(info?.loop&&!$('vToken').value);
    $('vToken').placeholder=info?.loop?'本机模型可留空':'与文字模型分开加密保存';
  }
  function setup(){
    $('vToken').value=$('vPass').value=$('vPhrase').value='';
    $('vAddress').value=config?.endpoint||'';$('vModel').value=config?.model||'';
    $('vProtocol').value=config?.protocol||'transcribe';
    $('vRemove').hidden=!config;$('vLock').hidden=!config?.box||!!lockedASR();
    removal=false;$('vRemove').textContent='移除语音配置';
    $('vToken').disabled=$('vPass').disabled=$('vSave').disabled=!installed;
    screen('vSettings');targetASR();
    if(!installed)say('预览模式不接收密钥，请先安装扩展。');
  }
  $('vSetup').onclick=$('vReset').onclick=setup;
  $('vSettings').oninput=()=>{say('');targetASR();removal=false;$('vRemove').textContent='移除语音配置';};
  $('vBack').onclick=()=>{$('vToken').value=$('vPass').value='';ready();};
  $('vSettings').onsubmit=async e=>{
    e.preventDefault();if(!installed||saving)return;
    try{
      const token=$('vToken').value.trim();
      const value=validateConfig($('vAddress').value,$('vModel').value.trim(),token,$('vProtocol').value);
      saving=true;$('vSave').disabled=true;
      const data=await seal(value,token,$('vPass').value);
      if(!dialog.open||$('vSettings').hidden)return;
      const old=config;
      await storage.session?.remove('asrUnlocked');
      await storage.local.set({asrRecord:data.record,voiceMode:'asr'});
      material=data.session;config=data.record;custom=true;
      if(material)await storage.session?.set({asrUnlocked:material});
      $('vToken').value=$('vPass').value='';ready();say('已保存。可使用合成语音试转写，无需开启麦克风。',true);
      await revoke(old,config);
    }catch(err){say(err.message);}
    finally{saving=false;$('vSave').disabled=false;}
  };
  $('vLock').onclick=async()=>{
    await storage.session?.remove('asrUnlocked');material=null;
    $('vToken').value=$('vPass').value='';ready();say('语音密钥已锁定。',true);
  };
  $('vRemove').onclick=async()=>{
    if(!removal){removal=true;$('vRemove').textContent='确认移除';say('仅移除本机语音配置，保留文字模型。再次点击确认。');return;}
    const old=config;await storage.local.remove('asrRecord');await storage.session?.remove('asrUnlocked');
    config=material=null;$('vToken').value=$('vPass').value='';switchMode(false);await revoke(old,null);say('已移除语音配置。',true);
  };
  $('vUnlock').onsubmit=async e=>{
    e.preventDefault();const old=config;
    const phrase=$('vPhrase').value;$('vPhrase').value='';
    try{
      const key=await unlockRecord(old,phrase);
      if(old!==config||!dialog.open||$('vUnlock').hidden)return;
      material=key;await storage.session?.set({asrUnlocked:key});ready();say('已解锁。请点击麦克风或选择音频。',true);
    }catch{say('口令不正确或语音配置已变更。');}
  };
  function finishRecording(){
    const j=job;if(!j||j.finishing||!j.stop)return;
    j.finishing=true;clearInterval(j.ticker);$('vStop').hidden=true;
    $('vStatus').textContent='正在结束录音…';j.stop();
  }
  $('vStop').onclick=finishRecording;
  $('vCancel').onclick=()=>{abortJob();ready();$('vPartial').textContent='';say('已取消。原文未修改。',true);};
  function insert(enhance){
    const transcript=$('vText').value.trim();
    if(!transcript)return say('请先填写识别文字。');
    if(input.value!==initialText)return say('原文已经变化，请先复制识别文字再返回。');
    const next=initialText+(initialText.trim()&&!initialText.endsWith('\n')?'\n':'')+transcript;
    if(total(next)>12000)return say('合计超过 12,000 字，请先缩短识别文字。');
    if(enhance&&(record!==initialModel||sensitive(next)))return say('模型已变更或文字中疑似包含密钥，请核对后仅插入文字。');
    dismiss();input.value=next;edit();clearTimeout(typing);input.focus();input.setSelectionRange(next.length,next.length);input.scrollTop=input.scrollHeight;
    if(enhance)run(enhance==='manual');
  }
  $('vEnhance').onclick=()=>insert('manual');
  function review(transcript){
    screen('vReview');$('vText').value=transcript;
    $('vInsert').textContent=revisionVoice?'填入修改要求':'仅插入';
    $('vEnhance').hidden=!!revisionVoice;
    if(revisionVoice){
      $('vReviewHint').textContent='核对后填入修改要求。点击生成新版本才会提交给文字模型。';
      $('vText').focus();
      return;
    }
    $('vReviewHint').textContent=(initialText.trim()?'文字将追加到原文下方。':'文字可以先修改。')+'增强使用 '+chatInfo()+'。';
    if($('vAuto').checked && !locked())insert('auto');
    else $('vText').focus();
  }
  function insertRevision(){
    const text=$('vText').value.trim(), state=revisionVoice;
    if(!text)return say('请先填写识别文字。');
    if(active()!==state.base||input.value!==initialText)return say('当前稿已变化，请先复制识别文字。');
    const merged=[state.text.trim(),text].filter(Boolean).join('\n');
    if(merged.length>1200)return say('修改要求最多 1,200 字，请缩短转写文字。');
    state.text=merged;
    dismiss();
  }
  $('vInsert').onclick=()=>revisionVoice?insertRevision():insert(false);
  async function startVoice(file=null){
    if(job||!installed)return;
    if(custom&&!config)return setup();
    if(custom&&lockedASR()){screen('vUnlock');$('vPhrase').focus();return;}
    const controller=new AbortController();
    const j=job={controller,signal:controller.signal};
    const lang=$('vLang').value, localConfig=config, secret=material, useASR=custom;
    screen('vActive');$('vStop').hidden=true;$('vTime').textContent='00:00';
    $('vStatus').textContent=file?'正在准备音频…':'等待麦克风…';
    const partial=text=>{if(job===j){$('vPartial').textContent=text;$('vPartial').scrollTop=$('vPartial').scrollHeight;}};
    partial(file?'仅将本次音频发至 '+endpoint().host:'请按浏览器提示允许使用麦克风。');
    wave.className='wave pulse';bars.forEach(b=>b.style.height='8px');
    function deadline(ms){
      clearTimeout(j.deadline);j.deadline=setTimeout(()=>{if(job===j){abortJob();ready();say('等待超时，已停止。请检查权限或识别服务。');}},ms);
    }
    function started(native){
      if(job!==j)return;
      deadline((voiceLimit+12)*1000);
      wave.className='wave recording'+(native?' pulse':'');$('vStatus').textContent='正在聆听';
      partial(native?'请开始说话，识别结果将显示在这里。':'结束录音后转写，最长 2 分钟。');
      $('vStop').hidden=false;const t=performance.now();
      j.ticker=setInterval(()=>{
        const sec=Math.floor((performance.now()-t)/1000);
        $('vTime').textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
        if(sec>=voiceLimit)finishRecording();
      },200);
    }
    deadline(45000);
    try{
      let transcript;
      if(useASR){
        // Local CORS-enabled adapters can be used without a permanent site grant.
        if(!endpoint().loop)await allowHost(localConfig,true);
        if(job!==j)return;
        let blob=file;
        if(file==='sample')blob=await (await fetch('assets/sample.wav',{signal:j.signal})).blob();
        else if(!file)blob=await captureVoice(j,started,data=>{
          if(job!==j||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
          bars.forEach((b,i)=>b.style.height=(6+data[Math.abs(i-11)*2]*.24)+'px');
        });
        if(job!==j)return;
        clearInterval(j.ticker);deadline(60000);
        $('vStop').hidden=true;$('vStatus').textContent='正在转写…';
        wave.className='wave pulse';partial('识别服务 · '+endpoint().host);
        const wav=await toWav(blob);
        if(job!==j)return;
        transcript=await transcribe(j,localConfig,secret,wav,lang);
      } else transcript=await nativeDictation(j,lang,partial,started);
      if(job!==j)return;
      stopTimers(j);job=null;$('vPartial').textContent='';review(transcript);
    }catch(err){
      if(job!==j)return;
      abortJob();ready();$('vPartial').textContent='';
      say(err instanceof DOMException?'无法启动语音处理，请检查设备和浏览器支持。':err.message);
    }
  }
  $('vRecord').onclick=()=>startVoice();
  $('vSample').onclick=()=>startVoice('sample');
  $('vFile').onclick=()=>$('vPicker').click();
  $('vPicker').onchange=()=>{const file=$('vPicker').files[0];$('vPicker').value='';if(file)startVoice(file);};
  async function init(){
    await appReady;if(!storage)return;
    const local=await storage.local.get(['voiceMode','voiceLang','asrRecord']);
    custom=local.voiceMode==='asr';config=local.asrRecord||null;
    material=(await storage.session?.get('asrUnlocked'))?.asrUnlocked||null;
    if(['zh-CN','en-US','zh-HK','ja-JP'].includes(local.voiceLang))$('vLang').value=local.voiceLang;
    storage.onChanged.addListener((changes,area)=>{
      const updated=area==='local'&&changes.asrRecord;
      const key=area==='session'&&changes.asrUnlocked;
      if(updated)config=updated.newValue||null;
      if(key)material=key.newValue||null;
      if((updated||key)&&dialog.open){
        if(job){abortJob();ready();say('语音配置发生变化，请重新开始。');}
        else if(!$('vReady').hidden)ready();
      }
    });
    const params=new URLSearchParams(location.search);
    const launch=params.get('voice'), rev=params.get('rev');
    if(rev){
      history.replaceState(null,'','index.html#wide');
      const {revisionTransfer:data}=await storage.session?.get('revisionTransfer')||{};
      if(data?.id===rev){
        await storage.session.remove('revisionTransfer');
        const base=active();
        if(base?.id===data.baseId&&data.expires>Date.now()){
          showVoice(false,{base,text:data.text});
          return;
        }
      }
      toast('底稿已变化，请重新选择要修改的版本。',4200);
    }
    if(launch){
      history.replaceState(null,'','index.html#wide');
      showVoice(launch==='settings');
      if(launch==='auto'&&!$('vAuto').disabled)$('vAuto').checked=true;
    }
  }
  init().catch(()=>toast('未读取到语音配置，请检查本机存储。'));
})();

