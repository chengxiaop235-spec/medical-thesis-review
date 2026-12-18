# 研墨 · 医学学位论文审阅室

[Cloudflare 主站](https://yanmo-med.pages.dev/) · [直接进入 AI 审阅](https://yanmo-med.pages.dev/review) · [GitHub 备用站](https://chengxiaop235-spec.github.io/medical-thesis-review/) · [纯本地审阅](https://chengxiaop235-spec.github.io/medical-thesis-review/local.html)

从标题、中文摘要、前言到后续章节，按段对照原文、建议修改稿和修改理由。可以编辑或确认建议、标记问题、跟踪状态、核对跨章节证据、提炼中心内容，并导出 Word 和 JSON 备份。

## 开始审阅

1. 在主页点击「进入 AI 审阅室」，打开「模型设置」。优先提供 [DeepSeek](https://api-docs.deepseek.com/zh-cn/) 和 [通义千问](https://help.aliyun.com/zh/model-studio/what-is-model-studio)，也可选择其他预设服务或自定义 OpenAI 兼容的 HTTPS 地址。核对服务商、模型 ID 和区域。百炼业务空间请使用控制台提供的专属兼容地址。
2. 在个人设备上填写自己的限额 API 密钥，点击「测试并启用」。测试只发送格式验证请求。刷新或关闭页面后需要重新连接。测试和审阅均可能产生服务商费用。
3. 可先用示例稿体验。录入自己的内容前，请先移除身份信息，确认有权将稿件交给所选服务商处理。导入文稿后核对章节、研究类型和需要保护的术语。
4. 选择「AI 审阅本段」「AI 审阅本章」「全文逐段审阅」或「全文逻辑审查与提炼」。即使只审一段，也可能发送全文。确认前请检查接收地址、上下文和预计请求次数。长文先分块提取证据，再结合相关原句审阅。
5. 对照原文复核每条意见，尤其是数字、统计方法、时间点、医学术语、参考文献及推论边界。模型可能出错。批量审阅跳过已确认段落，可以中断并保留已经完成的批次。

## 下载与备份

- 在任一主页选择「下载 AI 版」，保存单个 HTML 文件，用浏览器打开。进入审阅室无需访问托管站点，使用 AI 时需要联网直连模型。服务商必须允许当前来源的浏览器跨域请求。连接失败时，先核对服务商、模型、网络和区域，或从网页打开再试。
- 选择「下载纯本地版」可以断网使用规则检查、编辑和导出。此版不调用模型。
- 稿件和修订记录保存在当前浏览器。主站、备用站、各下载文件与旧版之间不会自动同步。更换站点、浏览器、设备或清理浏览器数据前，请先导出 JSON 备份，再在目标版本中导入。请妥善保管备份、Word 原件和含敏感内容的导出文件。
- Word 导入导出以文本审阅为主。图表、公式、域和版式请在原始文件中复核。该工具仅用于学术写作。

## 数据流

主站和备用站只提供静态网页，无需登录。页面打开时不会请求模型。浏览器直接向用户选择的 API 发送请求，站点没有模型中转服务。应用只在当前页面的内存中使用密钥，不把密钥写入浏览器存储、论文或备份。请仅使用可信接口，避免在共享设备上处理稿件。模型服务的数据处理和保留规则由相应服务商决定。请勿在公开仓库、问题反馈或聊天中提供真实论文、患者信息或 API 密钥。

## 开发、测试与发布

使用 Node.js 24 或更高版本，无需安装第三方运行依赖。

```sh
node scripts/build-pages.mjs
node scripts/test.mjs
node scripts/test-pages.mjs
node scripts/preview.mjs
```

本地预览地址为 [127.0.0.1](http://127.0.0.1:8825/)。测试模拟模型响应，不需要真实密钥。预览时主动测试连接或发起审阅会访问真实服务。

- `web/` 包含编辑器、文稿处理、审阅逻辑和模型适配器。构建脚本将代码、样式、图标和许可打包到 `docs/review.html` 和 `docs/local.html`。
- `docs/index.html` 是共用主页。`docs/_headers` 配置 Cloudflare 响应头。仅发布 `docs/` 目录，发布时无需配置模型密钥、数据库或后端。
- GitHub Pages 从 `main` 分支的 `/docs` 发布。Cloudflare Pages 主站使用直接上传，更新后需另行从仓库根目录运行 `wrangler pages deploy docs --project-name yanmo-med --branch main`。自托管时请改为自己的项目和站点地址。

图标使用 [Lucide](https://lucide.dev/)，许可见 [lucide-license.txt](web/lucide-license.txt)。
