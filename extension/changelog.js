'use strict';

(() => {
  const releaseHistory = [
    ['1.0.5','保留增强结构和已填信息',[
      ['调整','把已填字段的原始值直接填进模型整理的提示词，保留模型优化后的任务说明、结构和交付要求。'],
      ['修复','行政通知等包含日期、地点和报名要求的示例，已填字段无需由模型重新抄写。']
    ]],
    ['1.0.4','增强时保留已填信息',[
      ['修复','增强时保留原文已填写的人名、时间、地点和任务等信息，只有确实缺失的必要信息才用占位符。'],
      ['修复','对显式填写的字段做原文校验。模型改动或遗漏时，使用包含原文的增强提示词。']
    ]],
    ['1.0.3','示例按职业分类',[
      ['新增','「试试示例」支持通用办公、HR 人力资源、行政、销售与客服、项目管理五类，共 15 个可填入原文的示例。'],
      ['新增','加入岗位说明、面试提纲、新人入职、活动通知、办公采购、访客接待等常用场景。']
    ]],
    ['1.0.2','模板快捷调用与回填',[
      ['新增','从原文旁的模板入口搜索收藏。常用模板可直接填入，带变量的模板先填写再预览。'],
      ['新增','一键把增强结果填回原文。回填后可撤销，恢复原文和回填前的增强版本。']
    ]],
    ['1.0.1','交互反馈',[
      ['调整','增强和复制按钮按下时收紧阴影，松手平滑复位。'],
      ['调整','生成中显示轻量声纹，结果淡入，复制成功后平滑切换图标和文字。'],
      ['调整','窄屏生成时可用键盘继续操作。系统启用减少动态效果后，仍会显示等待和复制状态。']
    ]],
    ['1.0.0','首次正式发布',[
      ['提示词增强','按需求生成结构化提示词，支持一键复制、重新生成、对比原文和继续修改。可查看文字增删、切回旧版，并保留模板变量。'],
      ['需求澄清','当需求需要补充时，提供三到四个可选方向，也可以自行填写，再生成结构化提示词。'],
      ['收藏与模板','支持本机收藏、分类搜索、智能提取变量、模板一键填写，以及 JSON 导入导出。导入前可预览新增和重复条目。'],
      ['语音输入','支持浏览器语音识别、自定义语音转写接口和音频导入。识别文字可先校对，再插入原文或直接增强。'],
      ['附件增强','支持粘贴截图、拖入文件和添加 PDF、Word、TXT、Markdown。文档可在本机提取和编辑摘录，使用 DeepSeek Flash 可在确认后发送图片或文档原件。'],
      ['模型配置','可自行配置接口地址、模型和 API Key。密钥在本机加密保存，初次体验可使用离线示例。'],
      ['使用体验','支持轻量弹窗、并排查看原文和结果的展开工作区、深浅色外观。底部版本号可打开发布记录。'],
      ['修复','修复部分 Chromium 环境中录音转 WAV 的兼容问题。']
    ]]
  ];
  const dialog = $('changelog');
  const list = $('releaseList');
  const current = installed ? chrome.runtime.getManifest().version : releaseHistory[0][0];
  const tagStyle = {'新增':'added', '删减':'removed', '修复':'fixed', '调整':'adjusted'};

  const choices=document.createElement('nav');
  choices.className='release-picker';
  choices.setAttribute('aria-label','选择版本');
  const release=document.createElement('section');
  release.className='release';
  release.setAttribute('aria-live','polite');
  if(releaseHistory.length>1)list.append(choices);
  list.append(release);

  function showRelease([version,title,changes]) {
    for(const choice of choices.querySelectorAll('button')){
      choice.setAttribute('aria-pressed',String(choice.dataset.version===version));
    }
    release.replaceChildren();
    const summary=document.createElement('div');
    summary.className='release-title';
    const heading=document.createElement('strong');
    heading.textContent='v'+version+' · '+title;
    summary.append(heading);
    if(version===current){
      const badge=document.createElement('span');
      badge.className='release-current';
      badge.textContent='当前版本';
      summary.append(badge);
    }
    const rows=document.createElement('ul');
    for (const [kind,description] of changes) {
      const row=document.createElement('li');
      const tag=document.createElement(tagStyle[kind]?'span':'strong');
      tag.className=tagStyle[kind]?'release-tag release-'+tagStyle[kind]:'release-feature';
      tag.textContent=kind;
      const body=document.createElement('span');
      body.textContent=description;
      row.append(tag,body);
      rows.append(row);
    }
    release.append(summary,rows);
  }
  if(releaseHistory.length>1){
    for(const entry of releaseHistory){
      const version=entry[0];
      const choice=document.createElement('button');
      choice.type='button';
      choice.dataset.version=version;
      choice.textContent='v'+version;
      choice.onclick=()=>showRelease(entry);
      choices.append(choice);
    }
  }
  $('versionHistory').onclick=()=>{
    clearTimeout(typing);
    showRelease(releaseHistory.find(entry=>entry[0]===current)||releaseHistory[0]);
    dialog.showModal();
    dialog.scrollTop=0;
    $('changelogClose').focus();
  };
  $('changelogClose').onclick=()=>dialog.close();
})();
