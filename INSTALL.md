# 澄言 V1.0.5 安装指引

**使用在线增强前，请备好自己的大模型 API Key。** 想先看看效果，打开插件后可以直接体验离线示例。

## 从 GitHub 下载

1. 在 V1.0.5 发布页的 **Assets** 中下载 `chengyan-1.0.5.zip`。[直接下载 ZIP](https://github.com/Neo5093/chengyan/releases/download/v1.0.5/chengyan-1.0.5.zip) · [V1.0.5 Release](https://github.com/Neo5093/chengyan/releases/tag/v1.0.5)
2. 将 ZIP 解压到之后方便找到的位置。打开解压目录，确认同一层里可以看到 `manifest.json`、`index.html` 和 `assets`。
3. 若下载的是 GitHub 自动生成的源码压缩包，解压后选择其中的 `extension` 文件夹。[GitHub Releases 文档](https://docs.github.com/en/repositories/releasing-projects-on-github)

## 加载扩展

| 浏览器 | 在浏览器地址栏输入 |
| --- | --- |
| Chrome | `chrome://extensions/` |
| Microsoft Edge | `edge://extensions/` |
| 360 安全浏览器 | `se://extensions/`，也可以从扩展菜单打开管理页 |

1. 在扩展管理页打开「开发者模式」。
2. 点击「加载已解压的扩展程序」或「加载解压缩的扩展」，选择**直接包含 `manifest.json` 的文件夹**。
3. 在工具栏的扩展菜单中打开「澄言 · 提示词增强」，可按需固定到工具栏。弹窗底部显示版本号。开发者模式下的本地安装步骤可参考浏览器的官方说明。[Chrome 安装文档](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked) · [Edge 安装文档](https://learn.microsoft.com/microsoft-edge/extensions-chromium/getting-started/extension-sideloading)

## 先成功跑一次

1. 在「试试示例」中选一个职业分类和场景。只填入示例并直接点击「增强提示词」，可以查看、复制或收藏预置的离线结果，无需 API Key。
2. 使用在线增强时，从你选用的模型服务商获取自己的 API Key。在澄言的「模型设置」中填入接口地址、模型名称和该 Key，设置本机解锁口令，再点「加密保存」。使用 DeepSeek 官方接口时可填写 `https://api.deepseek.com/v1/chat/completions` 和模型 `deepseek-flash`，可用模型和费用以服务商为准。[DeepSeek API 文档](https://api-docs.deepseek.com/)
3. 回到输入区写下真实需求。需要时加入附件，检查确认框中要发送的内容。图片和文档原件需要 DeepSeek 官方 `deepseek-flash` 配置。文字摘录可以用现有的兼容文字模型增强。[DeepSeek 图片输入](https://api-docs.deepseek.com/guides/vision/) · [文档解析](https://api-docs.deepseek.com/guides/document_parsing/)

## 已经安装的用户怎样更新

1. 在收藏夹点击「导出收藏」，保存一份 JSON 备份。
2. 把新版 ZIP 内的文件覆盖到**原来加载的文件夹**，保持原安装目录和浏览器配置。保留扩展管理页里已有的澄言。
3. 在原澄言扩展卡片上点击「重载」，打开插件确认底部显示 **1.0.5**。点击版本号可查看更新记录。
4. 打开收藏夹确认原有收藏仍在，在线增强前用原本机口令解锁模型。[Chrome 重载说明](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#reload) · [Edge 更新说明](https://learn.microsoft.com/microsoft-edge/extensions-chromium/getting-started/extension-sideloading#locally-updating-an-extension-reload)

## 遇到问题时

- **提示找不到清单文件**。回到解压后的目录，重新选择直接包含 `manifest.json` 的文件夹。
- **工具栏看不到澄言**。打开工具栏的扩展菜单，找到澄言并固定。
- **模型显示已锁定**。点击底部模型名称，用此前设置的本机口令解锁。
- **公司电脑没有加载入口**。先核对组织的浏览器扩展策略，或向管理员申请本地加载权限。[Edge 开发者模式策略](https://learn.microsoft.com/deployedge/microsoft-edge-browser-policies/extensiondevelopermodesettings)
