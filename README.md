# 澄言 · 提示词增强

把零散需求整理成可直接交给 AI 的提示词，把常用写法收藏成下次能填空复用的模板。

**当前公开版本** V1.0.5　·　**作者** 该影

**使用在线增强，需要在「模型设置」中填入自己的大模型 API Key。** 离线示例可以直接试用。

[下载 V1.0.5 安装包](https://github.com/Neo5093/chengyan/releases/download/v1.0.5/chengyan-1.0.5.zip) · [安装与升级](INSTALL.md) · [版本更新](CHANGELOG.md)

## 20 秒看懂澄言 · HR 面试篇

同一个岗位，面试官各问各的？看看如何用澄言把面试问题、追问和评价依据写进提示词，再收藏成可复用的模板。

<p align="center">
  <a href="https://cdn.jsdelivr.net/gh/Neo5093/chengyan@2ded057/media/chengyan-hr-web.mp4">
    <img src="media/chengyan-hr-cover.png" width="300" alt="播放澄言 HR 面试篇，时长 20 秒"><br>
    ▶ 点击播放 HR 面试篇（20 秒）
  </a><br>
  <a href="https://raw.githubusercontent.com/Neo5093/chengyan/main/media/chengyan-hr-interview.mp4">下载 1080p 原片（14 MB）</a>
</p>

## 澄言能帮你做什么

| 日常问题 | 澄言的做法 |
| --- | --- |
| 一句话交代不清目标、读者或输出要求 | 把原话整理成结构化提示词。缺少关键信息时，先提供几个方向供选择，也可以自行补充。 |
| 同类任务反复写，之前好用的提示词找不到 | 本机收藏、分类和搜索。提取变量后，下次填写材料、对象或场景即可复用。支持 JSON 导入导出。 |
| 信息在语音、截图或文件里 | 可以先校对语音转写、编辑文档摘录，再参与增强。兼容的 DeepSeek 配置可在确认后发送图片或文档原件。 |

例如，输入「把这份会议记录整理一下，发给没参会的同事」，可以补清交付格式，把决策、风险和行动项写进同一条提示词，再将 `{{会议记录}}` 留作下次替换的变量。

「试试示例」内置通用办公、HR、行政、销售与客服、项目管理五类场景。写完一条好用的提示词，可以收藏成模板，下次从输入框旁搜索，填完变量即可使用。增强结果可以复制，也可以回填到原文继续编辑，回填后可撤销。

V1.0.5 会把已经填好的人名、日期、地点和任务等字段按原值放入提示词，同时尽量保留模型整理后的任务说明和输出结构。

## 下载和安装

从 V1.0.5 Release 的 Assets 下载 `chengyan-1.0.5.zip`。解压后，在浏览器的扩展管理页选择直接包含 `manifest.json` 的文件夹。[V1.0.5 Release](https://github.com/Neo5093/chengyan/releases/tag/v1.0.5)

- **Chrome** 在地址栏打开 `chrome://extensions/`。
- **Edge** 在地址栏打开 `edge://extensions/`。
- **360 安全浏览器** 在地址栏打开 `se://extensions/`，也可从浏览器的扩展菜单进入管理页。

首次安装时，打开开发者模式，点击「加载已解压的扩展程序」，然后在工具栏打开澄言。已安装的用户可先导出收藏备份，再将新版文件覆盖到原安装目录，在原扩展卡片上点击「重载」。沿用原扩展和浏览器配置即可继续使用原有收藏与模型配置。[安装指引](INSTALL.md) · [Chrome 官方安装文档](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked) · [Edge 官方安装文档](https://learn.microsoft.com/microsoft-edge/extensions-chromium/getting-started/extension-sideloading)

## 第一次试用

![澄言弹窗的离线增强示意，截图来自 V1.0.1](media/chengyan-popup.png)

1. 打开澄言，在「试试示例」中选一项并点击「增强提示词」。离线示例可以直接运行。
2. 使用在线模型时，打开「模型设置」，填写服务商的 Chat Completions 兼容接口、模型名称和**你自己的 API Key**。设置本机解锁口令，再点击「加密保存」。
3. 点击「复制提示词」带到常用 AI，或点「收藏」加入本机模板库。用到附件的提示词如果仍引用资料，记得在目标对话中提供对应材料。

## 数据与兼容性

- 收藏保存在当前浏览器配置中，可以导出 JSON 备份。API Key 加密保存在本机，调用时用来向配置的接口鉴权。
- 接入远程服务后，参与增强的文字和确认发送的附件会交给对应服务商。浏览器语音识别可能使用在线服务。澄言没有自建中转服务。详见 [隐私与数据说明](PRIVACY.md)。
- Windows 上的 360 安全浏览器已验证本地安装和原位升级。Chrome 和 Edge 使用 Chromium 的本地加载方式。语音识别、模型能力和扩展政策取决于各自环境。

## 开发

`extension/` 是可以直接加载的 Manifest V3 扩展目录。使用原生 HTML、CSS 和 JavaScript，依赖已随目录提供。修改后在扩展管理页点击重载即可检查效果。

遇到问题时，在仓库 Issues 中提供浏览器版本、澄言版本、复现步骤和已脱敏的提示或报错。版本变化见 [发布记录](CHANGELOG.md)。

## 许可与致谢

版权 © 2026 该影。由该影创作且有权授权的澄言原创代码采用 MIT 许可证。再分发这些代码或其主要部分时，请保留版权和许可声明。澄言名称、图标和宣传素材的使用按各自授权处理。[MIT 许可证](LICENSE) · [许可适用范围](LICENSE-SCOPE.txt)

- **提示词改编**　提示词策略参考并改编自姚金刚的 `yao-meta-prompt v2.0`。澄言将生成与改写思路转换为浏览器扩展中的结构化模型协议，并加入澄清、变量校验和本地示例。源自该作品的改编材料沿用 CC BY 4.0，并保留原作者署名。[原作](https://github.com/yaojingang/yao-meta-prompt) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **第三方组件**　随附的组件、库和素材继续适用各自的许可及版权声明。[第三方通知](extension/NOTICE.txt) · [PDF.js](extension/vendor/pdfjs/LICENSE) · [JSZip](extension/vendor/jszip/LICENSE.markdown) · [Lucide](extension/LUCIDE-LICENSE.txt) · [Tailwind CSS](extension/TAILWIND-LICENSE.txt)
