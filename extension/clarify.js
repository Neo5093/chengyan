'use strict';

const taskQuestion = {
  question:'你希望 AI 先完成哪类任务？',
  options:['起草一份可以直接使用的文稿','整理材料、提炼重点','制定可执行的计划','修改已有内容']
};

function localQuestions(source) {
  const intent=source.trim().replace(/[。！？.!?]+$/,'').replace(/^(?:(?:请|帮我|麻烦你|给我|我想|我需要|能不能)\s*)+/,'');
  if (/^(写个|写一段|写|做个|做|来个|改|优化|增强)?(提示词|一下|这个)?$/.test(intent)) return [taskQuestion];
  if (/^(写|起草)(一封|个)?(邮件|电邮|信)$/.test(intent)) return [{
    question:'这封邮件主要想完成什么？',options:['通知进展或结果','请求对方确认或提供信息','约定会议或沟通时间','跟进未完成的事项']
  }];
  if (/^(写|做|制定|出|拟定)(一个|一份|个)?(方案|计划)$/.test(intent)) return [{
    question:'这份计划主要用于什么场景？',options:['工作或项目推进','学习或备考','活动组织','个人目标']
  }];
  if (/^(写|起草)(一篇|篇)?(文章|文案|稿子)$/.test(intent)) return [{
    question:'你想写哪种内容？',options:['介绍一个主题或产品','表达一个观点','分享一次经历','宣传一项活动']
  }];
  return [];
}

function validateQuestions(raw) {
  if(!Array.isArray(raw))return [];
  return raw.slice(0,2).flatMap(item=>{
    const question=typeof item?.question==='string'?item.question.trim():'';
    const options=Array.isArray(item?.options)
      ?[...new Set(item.options.filter(x=>typeof x==='string').map(x=>x.trim()).filter(x=>x&&x.length<=100&&!sensitive(x)))].slice(0,4):[];
    return question&&question.length<=180&&!sensitive(question)&&options.length>=3?[{question,options}]:[];
  });
}

function clarificationQuestions(raw,source) {
  const valid=validateQuestions(raw);
  if(valid.length)return valid;
  const local=localQuestions(source);
  if(local.length)return local;
  return [{
    question:'这次最需要明确哪项要求？',
    options:['先明确任务目标和交付内容','优先明确给谁看、用在哪里','优先明确格式、篇幅和语气','按现有信息先生成一稿']
  }];
}

function structuredDraft(source, clarification) {
  const details=clarification.answers.map(({question,answer})=>'- '+question+' '+answer).join('\n');
  return {
    status:'ok',kind:'新建',
    prompt:'【任务】\n根据以下原始需求完成任务：\n'+source+'\n\n【补充要求】\n'+details+
      '\n\n【交付与约束】\n按已明确的目标、对象和格式交付。保持原有限制，只使用用户给出的事实。缺失的材料用 {{待补充资料}} 标记，说明它影响的部分，其余部分照常完成。',
    note:'已按你的补充生成结构化提示词。本次使用本地规则。',checks:[]
  };
}
