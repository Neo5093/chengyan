# 澄言 · 提示词增强

把零散需求整理成可直接交给 AI 的提示词，把常用写法收藏成下次能填空复用的模板。

**当前公开版本** v1.0.1　·　**作者** 该影

**使用在线增强，需要在「模型设置」中填入自己的大模型 API Key。** 离线示例可以直接试用。

![澄言 v1.0.1 弹窗的离线增强结果](media/chengyan-popup.png)

## 澄言能帮你做什么

| 日常问题 | 澄言的做法 |
| --- | --- |
| 一句话交代不清目标、读者或输出要求 | 把原话整理成结构化提示词。缺少关键信息时，先提供几个方向供选择，也可以自行补充。 |
| 同类任务反复写，之前好用的提示词找不到 | 本机收藏、分类和搜索。提取变量后，下次填写材料、对象或场景即可复用。支持 JSON 导入导出。 |
| 信息在语音、截图或文件里 | 可以先校对语音转写、编辑文档摘录，再参与增强。兼容的 DeepSeek 配置可在确认后发送图片或文档原件。 |

例如，输入「把这份会议记录整理一下，发给没参会的同事」，可以补清交付格式，把决策、风险和行动项写进同一条提示词，再将 `{{会议记录}}` 留作下次替换的变量。

生成后可以复制、重新生成、对比原文，也可以在当前结果上继续修改。把增强稿粘贴到你平时使用的 AI，就能继续原来的工作流程。

## 下载和安装

在 v1.0.1 的 Release 附件中下载「澄言-1.0.1.zip」。下载保存的文件名是 `chengyan-1.0.1.zip`。解压后从浏览器的扩展管理页加载直接包含 `manifest.json` 的文件夹。[下载 v1.0.1](https://github.com/Neo5093/chengyan/releases/tag/v1.0.1)

- **Chrome** 在地址栏打开 `chrome://extensions/`。
- **Edge** 在地址栏打开 `edge://extensions/`。
- **360 安全浏览器** 在地址栏打开 `se://extensions/`，也可从浏览器的扩展菜单进入管理页。

打开开发者模式，点击「加载已解压的扩展程序」，然后在工具栏打开澄言。安装、更新和首次使用的图文步骤见 [安装指引](INSTALL.md)。[Chrome 官方安装文档](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked) · [Edge 官方安装文档](https://learn.microsoft.com/microsoft-edge/extensions-chromium/getting-started/extension-sideloading)

## 第一次试用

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

版权 © 2026 该影。由该影创作且有权授权的澄言原创代码采用 MIT 许可证。再分发这些代码或其主要部分时，请保留版权和许可声明。澄言名称、图标和宣传素材的使用按各自授权处理。[MIT 许可证](LICENSE)

- **提示词改编**　提示词策略参考并改编自姚金刚的 `yao-meta-prompt v2.0`。澄言将生成与改写思路转换为浏览器扩展中的结构化模型协议，并加入澄清、变量校验和本地示例。源自该作品的改编材料沿用 CC BY 4.0，并保留原作者署名。[原作](https://github.com/yaojingang/yao-meta-prompt) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **第三方组件**　随附的组件、库和素材继续适用各自的许可及版权声明。[第三方通知](extension/NOTICE.txt) · [PDF.js](extension/vendor/pdfjs/LICENSE) · [JSZip](extension/vendor/jszip/LICENSE.markdown) · [Lucide](extension/LUCIDE-LICENSE.txt) · [Tailwind CSS](extension/TAILWIND-LICENSE.txt)
