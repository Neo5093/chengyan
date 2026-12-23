'use strict';

const attachmentKit=(()=>{
  const id=name=>document.getElementById(name);
  const dialog=id('attachDialog');
  const entries=[];
  const textLimit=12000;
  const pageLimit=30;
  const mb=1024*1024;
  const maxSize={png:5*mb,jpg:5*mb,jpeg:5*mb,pdf:10*mb,docx:10*mb,txt:2*mb,md:2*mb};
  let zipLoading,pdfLoading;

  function deepseek(config){
    if(!config||config.model!=='deepseek-flash')return false;
    const url=new URL(config.endpoint);
    return url.origin==='https://api.deepseek.com'&&/^\/(?:v1\/)?chat\/completions$/.test(url.pathname);
  }
  function status(text,error=false){
    id('attachStatus').textContent=text;
    id('attachStatus').classList.toggle('danger',error);
  }
  function limitText(text,omitted=false){
    return {text:text.trim().slice(0,textLimit),shortened:omitted||text.trim().length>textLimit};
  }
  async function decodeText(file){
    const bytes=await file.arrayBuffer();
    const head=new Uint8Array(bytes,0,Math.min(2,bytes.byteLength));
    let result;
    const utf16=head[0]===255&&head[1]===254?'utf-16le':head[0]===254&&head[1]===255?'utf-16be':null;
    try{result=new TextDecoder(utf16||'utf-8',{fatal:true}).decode(bytes);}
    catch{result=new TextDecoder('gb18030',{fatal:true}).decode(bytes);}
    if(/\u0000/.test(result))throw new Error('文件包含无法作为文本读取的数据。');
    return limitText(result);
  }
  async function pdfText(file,entry){
    pdfLoading ||= import('./vendor/pdfjs/pdf.min.mjs');
    const pdf=await pdfLoading;
    if(entry.removed)return limitText('');
    pdf.GlobalWorkerOptions.workerSrc=new URL('vendor/pdfjs/pdf.worker.min.mjs',location.href).href;
    const bytes=await file.arrayBuffer();
    if(entry.removed)return limitText('');
    const load=pdf.getDocument({
      data:bytes,isEvalSupported:false,useWasm:false,disableFontFace:true,enableXfa:false,
      cMapUrl:new URL('vendor/pdfjs/cmaps/',location.href).href,cMapPacked:true,
      standardFontDataUrl:new URL('vendor/pdfjs/standard_fonts/',location.href).href
    });
    entry.stopRead=()=>load.destroy().catch(()=>{});
    try{
      const doc=await load.promise;
      const pages=Math.min(doc.numPages,pageLimit);
      let text='',i=1;
      for(;i<=pages&&text.length<=textLimit&&!entry.removed;i++){
        const page=await doc.getPage(i);
        const content=await page.getTextContent();
        const pageText=content.items.map(item=>item.str+(item.hasEOL?'\n':' ')).join('').trim();
        if(pageText)text+=(text?'\n\n':'')+'[第 '+i+' 页]\n'+pageText;
        page.cleanup();
      }
      return limitText(text,i<=doc.numPages);
    }finally{
      entry.stopRead=null;
      await load.destroy().catch(()=>{});
    }
  }
  function loadZip(){
    zipLoading ||= new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='vendor/jszip/jszip.min.js';
      script.onload=()=>resolve(window.JSZip);
      script.onerror=()=>reject(new Error('无法载入 Word 读取组件。'));
      document.head.append(script);
    });
    return zipLoading;
  }
  function boundedXml(part,entry){
    return new Promise((resolve,reject)=>{
      const stream=part.internalStream('uint8array');
      const decoder=new TextDecoder('utf-8',{fatal:true});
      let size=0,xml='';
      entry.stopRead=()=>{stream.pause();reject(new Error('读取已停止。'));};
      stream.on('data',chunk=>{
        try{
          size+=chunk.length;
          if(size>2*mb)throw new Error('Word 正文结构过大，可选择发送原件。');
          xml+=decoder.decode(chunk,{stream:true});
        }catch(error){stream.pause();reject(error);}
      });
      stream.on('error',reject);
      stream.on('end',()=>{
        try{resolve(xml+decoder.decode());}catch(error){reject(error);}
      });
      if(entry.removed)entry.stopRead();else stream.resume();
    }).finally(()=>{entry.stopRead=null;});
  }
  async function wordText(file,entry){
    const JSZip=await loadZip();
    const bundle=await JSZip.loadAsync(await file.arrayBuffer());
    const part=bundle.file('word/document.xml');
    if(!part)throw new Error('未找到 DOCX 正文。');
    entry.rawAllowed=true;
    const xml=await boundedXml(part,entry);
    if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw new Error('Word 内容使用了不受支持的 XML 声明。');
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    if(doc.querySelector('parsererror'))throw new Error('Word 正文结构无效。');
    const ns=doc.documentElement.namespaceURI;
    const paragraphs=[...doc.getElementsByTagNameNS(ns,'p')];
    const text=paragraphs.map(paragraph=>[...paragraph.getElementsByTagNameNS(ns,'t')]
      .map(node=>node.textContent).join('')).join('\n');
    return limitText(text);
  }
  async function identify(file){
    const suffix=file.name.split('.').pop()?.toLowerCase()||'';
    const ext=Object.hasOwn(maxSize,suffix)?suffix:
      (/^image\/(png|jpeg)$/.test(file.type)&&!file.name.includes('.')?file.type.slice(6):'');
    if(!Object.hasOwn(maxSize,ext))throw new Error('该格式暂不支持。请选择 PNG、JPG、PDF、DOCX、TXT 或 Markdown。');
    if(!file.size||file.size>maxSize[ext])throw new Error(ext.toUpperCase()+' 文件为空或超过 '+maxSize[ext]/mb+' MB。');
    const head=new Uint8Array(await file.slice(0,1024).arrayBuffer());
    if(['png','jpg','jpeg'].includes(ext)){
      const png=[137,80,78,71,13,10,26,10].every((value,i)=>head[i]===value);
      const jpg=head[0]===255&&head[1]===216&&head[2]===255;
      if(ext==='png'&&!png||ext!=='png'&&!jpg)throw new Error('图片内容与文件格式不符。');
      return {ext,kind:'image',mime:png?'image/png':'image/jpeg'};
    }
    if(ext==='pdf'&&!new TextDecoder().decode(head).includes('%PDF-'))throw new Error('文件不含有效的 PDF 标头。');
    if(ext==='docx'&&(head[0]!==80||head[1]!==75||head[2]!==3||head[3]!==4))throw new Error('文件不是可读取的 DOCX 文档。');
    return {ext,kind:ext==='pdf'||ext==='docx'?'document':'text'};
  }
  async function read(entry){
    try{
      const info=await identify(entry.file);
      if(entry.removed)return;
      Object.assign(entry,info);
      if(entry.kind==='image'){
        entry.mode='image';
        const image=entry.file.slice(0,entry.file.size,entry.mime);
        const url=URL.createObjectURL(image);
        entry.url=url;
        const preview=new Image();
        preview.src=url;
        await preview.decode();
        if(entry.removed)return;
        if(preview.naturalWidth*preview.naturalHeight>30000000)throw new Error('图片像素过大，请缩小后再添加。');
      } else {
        entry.mode='text';
        if(entry.ext==='pdf')entry.rawAllowed=true;
        const data=entry.ext==='pdf'?await pdfText(entry.file,entry):
          entry.ext==='docx'?await wordText(entry.file,entry):await decodeText(entry.file);
        if(entry.removed)return;
        entry.text=data.text;
        if(!data.text)entry.hint='未提取到可用文字。扫描页可选择发送原件。';
        else if(data.shortened)entry.hint=entry.ext==='pdf'?'只显示前 30 页中的最多 12,000 字。请核对后保留需要的摘录。':'只显示开头最多 12,000 字。请核对后保留需要的摘录。';
      }
    }catch(error){
      if(entry.removed)return;
      entry.error=error instanceof Error?error.message:'无法读取附件。';
      if(entry.url){URL.revokeObjectURL(entry.url);entry.url=null;}
    }finally{
      if(!entry.removed){entry.loading=false;render();}
    }
  }

  function node(tag,text,className){
    const el=document.createElement(tag);
    if(text)el.textContent=text;
    if(className)el.className=className;
    return el;
  }
  function remove(entry){
    const index=entries.indexOf(entry);
    if(index<0)return;
    entry.removed=true;
    entry.stopRead?.();
    if(entry.url)URL.revokeObjectURL(entry.url);
    entries.splice(index,1);
    render();draw();
  }
  function clear(){
    for(const entry of entries.splice(0)){
      entry.removed=true;
      entry.stopRead?.();
      if(entry.url)URL.revokeObjectURL(entry.url);
    }
    render();
  }
  function itemCard(entry){
    const card=node('section',null,'attach-card');
    const header=node('div',null,'flex items-center justify-between attach-head');
    const title=node('b',entry.file.name||'截图');
    const removeButton=node('button','移除','flat');
    removeButton.type='button';removeButton.setAttribute('aria-label','移除 '+title.textContent);
    removeButton.onclick=()=>{remove(entry);id('attachChoose').focus();};
    header.append(title,removeButton);
    card.append(header);
    if(entry.loading){card.append(node('small','正在本机读取…'));return card;}
    if(entry.error)card.append(node('small',entry.error,'danger'));
    if(entry.url){
      const img=node('img',null,'attach-preview');img.src=entry.url;img.alt='已选图片的预览';
      card.append(img,node('small',deepseek(record)?'确认增强时发送图片。':'发送图片需要配置 DeepSeek 官方 deepseek-flash。'));
      return card;
    }
    if(entry.rawAllowed){
      const mode=node('select');
      mode.setAttribute('aria-label','发送方式 · '+title.textContent);
      mode.add(new Option('发送文字摘录','text'));mode.add(new Option('发送文档原件','file'));
      mode.options[1].disabled=!deepseek(record);
      mode.value=entry.mode;
      mode.onchange=()=>{entry.mode=mode.value;render();};
      card.append(mode);
    }
    if(entry.mode==='file'){
      card.append(node('small',deepseek(record)
        ?'确认增强后交给 DeepSeek 解析原件，并请求文件 1 小时后过期。'
        :'当前模型不支持此发送方式。请选择文字摘录。'));
      return card;
    }
    if(entry.mode==='text'&&(!entry.error||entry.rawAllowed)){
      if(entry.hint)card.append(node('small',entry.hint));
      const area=node('textarea',null,'library-text');
      area.setAttribute('aria-label','文字摘录 · '+title.textContent);
      area.rows=5;area.maxLength=textLimit;area.value=entry.text||'';
      area.placeholder='可编辑，只保留准备发送的段落';
      area.oninput=()=>{entry.text=area.value;};
      card.append(area);
    }
    return card;
  }
  function render(){
    id('attachLabel').textContent=entries.length?'附件 '+entries.length:'附件';
    id('attach').setAttribute('aria-label',entries.length?'查看 '+entries.length+' 个附件':'添加附件');
    id('attachClear').hidden=!entries.length;
    if(dialog.open)id('attachList').replaceChildren(...entries.map(itemCard));
  }
  function show(){
    if(pending)return;
    id('attachList').replaceChildren();
    status('');
    if(!dialog.open)dialog.showModal();
    render();id('attachChoose').focus();
  }
  function add(files){
    if(!files.length||pending)return;
    autoOff();
    if(!dialog.open)show();
    const room=3-entries.length;
    const added=files.slice(0,room).map(file=>({file,loading:true,text:'',rawAllowed:false,mode:'text'}));
    entries.push(...added);
    status(files.length>room?'本次最多添加 3 个附件。':'',files.length>room);
    render();draw();
    added.forEach(read);
  }
  function selectable(event){
    return [...(event.dataTransfer?.types||[])].includes('Files');
  }
  const blocksDrop=()=>pending||sheet.open||id('voice').open||id('library').open||id('changelog').open;
  function attachEvents(){
    id('attach').onclick=show;
    id('attachChoose').onclick=()=>id('attachPicker').click();
    id('attachPicker').onchange=e=>{
      const files=[...e.target.files];e.target.value='';add(files);
    };
    id('attachClose').onclick=id('attachDone').onclick=()=>dialog.close();
    id('attachClear').onclick=()=>{clear();draw();id('attachChoose').focus();};
    for(const zone of [input,id('attachDrop')]){
      zone.addEventListener('dragover',event=>{if(selectable(event))event.preventDefault();});
      zone.addEventListener('drop',event=>{
        if(!selectable(event))return;
        event.preventDefault();
        if(!blocksDrop())add([...event.dataTransfer.files]);
      });
      zone.addEventListener('paste',event=>{
        const files=[...(event.clipboardData?.files||[])].filter(file=>/^image\/(?:png|jpeg)$/.test(file.type));
        if(!files.length)return;
        event.preventDefault();
        if(!blocksDrop())add(files);
      });
    }
    storage?.onChanged.addListener((changes,area)=>{
      if(area==='local'&&changes.record&&dialog.open)queueMicrotask(render);
    });
    window.addEventListener('pagehide',()=>{
      for(const item of entries){
        item.removed=true;item.stopRead?.();
        if(item.url)URL.revokeObjectURL(item.url);
      }
      entries.length=0;
    });
  }
  document.addEventListener('DOMContentLoaded',attachEvents,{once:true});

  function selection(config){
    if(entries.some(item=>item.loading))throw new Error('正在读取附件，请稍候。');
    const selected=entries.map(item=>{
      if(item.mode==='text'&&item.text.trim())return {mode:'text',text:item.text.trim()};
      if((item.mode==='image'&&item.url||item.mode==='file'&&item.rawAllowed)&&deepseek(config)){
        return {mode:item.mode,file:item.file,mime:item.mime,ext:item.ext};
      }
      throw new Error('还有无法发送的附件。请核对摘录、调整发送方式或移除附件。');
    });
    const length=selected.reduce((total,item)=>total+(item.text?.length||0),0);
    if(length>textLimit)throw new Error('所有附件摘录合计最多 12,000 字。');
    return selected;
  }

  async function upload(config,token,item,signal){
    if(!deepseek(config))throw new Error('文档原件需要 DeepSeek 官方 deepseek-flash。');
    const form=new FormData();
    form.append('purpose','rich_layout_recognition');
    form.append('expires_after[anchor]','created_at');
    form.append('expires_after[seconds]','3600');
    form.append('file',item.file,'attachment.'+item.ext);
    const headers=token?{Authorization:'Bearer '+token}:{};
    let response;
    try{
      response=await fetch(new URL('/files',config.endpoint),{
        method:'POST',headers,body:form,signal,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'
      });
    }catch(error){
      if(signal.aborted)throw error;
      throw new Error('无法连接 DeepSeek 文件接口。可改用文字摘录。');
    }
    if(!response.ok)throw new Error('DeepSeek 文档上传或解析失败（HTTP '+response.status+'）。可改用文字摘录。');
    const result=await response.json().catch(()=>null);
    if(typeof result?.id!=='string'||!/^file-api-[a-zA-Z0-9_-]{1,160}$/.test(result.id))throw new Error('服务未返回有效的附件标识。');
    return {type:'file',file_id:result.id};
  }
  function inlineImage(item,signal){
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      if(signal?.aborted){reject(new DOMException('已停止处理','AbortError'));return;}
      const abort=()=>reader.abort();
      const cleanup=()=>signal?.removeEventListener('abort',abort);
      signal?.addEventListener('abort',abort,{once:true});
      reader.onload=()=>{cleanup();resolve({type:'image_url',image_url:{url:reader.result}});};
      reader.onerror=()=>{cleanup();reject(new Error('无法读取图片内容。'));};
      reader.onabort=()=>{cleanup();reject(new DOMException('已停止处理','AbortError'));};
      reader.readAsDataURL(item.file.slice(0,item.file.size,item.mime));
    });
  }
  async function remoteBlocks(config,token,selected,signal,uploads){
    const remote=selected.filter(item=>item.mode!=='text');
    if(remote.length&&!deepseek(config))throw new Error('当前模型只能接收本机提取的文字。');
    return Promise.all(remote.map(async item=>{
      if(item.mode==='image')return inlineImage(item,signal);
      const cached=uploads?.get(item.file);
      if(cached&&cached.until>Date.now())return cached.block;
      const block=await upload(config,token,item,signal);
      uploads?.set(item.file,{block,until:Date.now()+55*60*1000});
      return block;
    }));
  }
  return {dialog,deepseek,selection,clear,render,remoteBlocks,has:()=>entries.length>0};
})();
