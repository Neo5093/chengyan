'use strict';
// Audio is held in the current page only. Keep the two network protocols separate.
const SpeechAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
const voiceLimit = 120;
function nativeDictation(job,language,partial,started) {
  if (!SpeechAPI) throw Error('此浏览器未提供语音识别，请改用自定义 ASR。');
  const reasons={
    'no-speech':'没有听到清晰的语音，请靠近麦克风重试。',
    'not-allowed':'浏览器未允许语音识别，请检查麦克风权限或改用自定义 ASR。',
    'service-not-allowed':'此浏览器未开放识别服务，请改用自定义 ASR。',
    'audio-capture':'无法访问麦克风，请确认设备已连接且未被占用。',
    network:'浏览器的语音服务不可用，请检查网络或改用自定义 ASR。',
    'language-not-supported':'当前服务不支持所选语言，请切换语言。'
  };
  return new Promise((resolve,reject)=>{
    const api = new SpeechAPI();
    api.lang=language;api.interimResults=true;api.continuous=true;api.maxAlternatives=1;
    let final='', done=false, finishTimer;
    function finish(error){
      if(done)return;
      done=true;clearTimeout(finishTimer);
      job.signal.removeEventListener('abort',abort);
      api.onstart=api.onresult=api.onend=api.onerror=null;
      if(error) {try{api.abort();}catch{} reject(error);}
      else if(final.trim())resolve(final.trim());
      else reject(Error('没有收到最终识别文字，请再试一次或切换到自定义 ASR。'));
    }
    const abort=()=>finish(Error('已取消识别'));
    job.signal.addEventListener('abort',abort,{once:true});
    job.stop=()=>{
      finishTimer=setTimeout(()=>finish(Error('浏览器没有完成识别，请改用自定义 ASR。')),7000);
      try{api.stop();}catch{finish(Error('无法结束识别，请重试。'));}
    };
    api.onstart=()=>started(true);
    api.onresult=e=>{
      const confirmed=[],live=[];
      for(let i=0;i<e.results.length;i++){
        const item=e.results[i];
        (item.isFinal?confirmed:live).push(item[0].transcript);
      }
      const joiner=language==='en-US'?' ':'';
      final=confirmed.join(joiner);
      partial(confirmed.concat(live).join(joiner));
    };
    api.onend=()=>finish();
    api.onerror=e=>finish(Error(reasons[e.error]||'浏览器语音识别失败，请尝试自定义 ASR。'));
    try{api.start();}catch{finish(Error('无法启动浏览器识别，请改用自定义 ASR。'));}
  });
}

async function captureVoice(job,started,level){
  if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)throw Error('此浏览器不支持录音，请导入音频。');
  let stream,context,frame;
  try{
    try{stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false});}
    catch(err){throw Error(err.name==='NotAllowedError'?'麦克风未获授权。可检查浏览器权限，或改用导入音频。':'无法打开麦克风，请检查设备是否已连接或被占用。');}
    job.signal.throwIfAborted();
    const recorder=new MediaRecorder(stream,{audioBitsPerSecond:64000});
    const chunks=[];
    try{
      context=new AudioContext();const source=context.createMediaStreamSource(stream);
      const analyser=context.createAnalyser();analyser.fftSize=256;source.connect(analyser);
      const data=new Uint8Array(analyser.frequencyBinCount);
      const tick=()=>{analyser.getByteFrequencyData(data);level(data);frame=requestAnimationFrame(tick);};
      tick();
    }catch{ /* A missing level meter should not interrupt recording. */ }
    return await new Promise((resolve,reject)=>{
      const abort=()=>{if(recorder.state!=='inactive') recorder.stop();reject(Error('已取消录音'));};
      job.signal.addEventListener('abort',abort,{once:true});
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      recorder.onerror=()=>reject(Error('录音中断，请检查输入设备。'));
      recorder.onstop=()=>{
        job.signal.removeEventListener('abort',abort);
        if(!chunks.length)return reject(Error('未录到声音，请重试。'));
        resolve(new Blob(chunks,{type:recorder.mimeType}));
      };
      job.stop=()=>{if(recorder.state!=='inactive')recorder.stop();};
      recorder.start(1000);started(false);
    });
  }finally{
    stream?.getTracks().forEach(track=>track.stop());
    if(frame)cancelAnimationFrame(frame);
    if(context)context.close().catch(()=>{});
  }
}

// A consistent 16 kHz mono PCM file works for models that reject Chromium WebM.
async function toWav(file) {
  if(!file?.size||file.size>16*1024*1024)throw Error('请选择非空、16 MB 以内的短音频。');
  const bytes=await file.arrayBuffer();
  // Decode and mix with Web Audio, then encode PCM without a JS per-frame loop.
  const context=new OfflineAudioContext(1,16000,16000);
  let audio;
  try{audio=await context.decodeAudioData(bytes);}
  catch{throw Error('无法解码此音频，请尝试 WAV、MP3 或 WebM 格式。');}
  if(!audio.length||audio.duration>voiceLimit+1)throw Error('请选择不超过 2 分钟的音频。');
  if(audio.numberOfChannels>1){
    const mix=new OfflineAudioContext(1,audio.length,16000);
    const source=mix.createBufferSource();
    source.buffer=audio;source.connect(mix.destination);source.start();
    audio=await mix.startRendering();
  }
  const n=audio.length, data=new ArrayBuffer(44), v=new DataView(data);
  v.setUint32(0,0x52494646);v.setUint32(4,n*2+36,true);v.setUint32(8,0x57415645);
  v.setUint32(12,0x666d7420);v.setUint32(16,16,true);v.setUint16(20,1,true);
  v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);
  v.setUint16(32,2,true);v.setUint16(34,16,true);v.setUint32(36,0x64617461);v.setUint32(40,n*2,true);
  const samples=Int16Array.from(audio.getChannelData(0),s=>s>=1?32767:s<=-1?-32768:s*32767);
  return new Blob([data,samples],{type:'audio/wav'});
}
function asDataURL(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(Error('读取音频失败，请重试。'));
    reader.readAsDataURL(blob);
  });
}
async function transcribe(job,config,material,wav,lang) {
  if(!['transcribe','custom','qwen'].includes(config.protocol))throw Error('请重新选择接口协议。');
  const token=await unseal(config,material);
  const checked=validateConfig(config.endpoint,config.model,token,config.protocol);
  if(checked.endpoint!==config.endpoint)throw Error('识别地址已改变，请重新保存。');
  const headers={};if(token)headers.Authorization='Bearer '+token;
  const qwen=config.protocol==='qwen';
  let body;
  if(qwen){
    headers['Content-Type']='application/json';
    const data=await asDataURL(wav);
    const language={'zh-CN':'zh','zh-HK':'yue','en-US':'en','ja-JP':'ja'}[lang];
    body=JSON.stringify({model:config.model,messages:[{role:'user',content:[{type:'input_audio',input_audio:{data}}]}],stream:false,asr_options:{language,enable_itn:true}});
  }else{
    body=new FormData();body.append('file',wav,'voice.wav');body.append('model',config.model);
    body.append('language',lang.split('-')[0]);body.append('response_format','json');
  }
  job.signal.throwIfAborted();
  let res;
  try{
    res=await fetch(config.endpoint,{method:'POST',headers,body,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:job.signal});
  }catch{throw Error('语音接口无法连接。请检查地址、跨域授权或网络，接口不能重定向。');}
  if(!res.ok){
    const errors={400:'请核对识别协议、模型名称或音频格式。',401:'语音密钥无效，请重新配置。',403:'此密钥没有识别权限。',404:'识别模型或接口路径不存在。',413:'音频太长，请缩短录音。',429:'语音服务繁忙或额度不足，请稍后再试。'};
    throw Error(errors[res.status]||'语音服务暂不可用（HTTP '+res.status+'）。');
  }
  let json;
  try{json=await res.json();}catch{throw Error('语音接口未返回 JSON，请核对接口协议。');}
  const choice=json?.choices?.[0];
  const result=qwen?choice?.message?.content:json?.text;
  if(typeof result!=='string'||!result.trim()||choice?.finish_reason==='length'||result.length>32000||(token&&result.includes(token)))
    throw Error('未收到可用的转写文字，请检查语音、语言和返回格式。');
  return result.trim();
}
