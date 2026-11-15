# LibrioX 插件市场

[LibrioX](https://libriox.com) 的社区插件仓库。插件代码直接住在这里，
开发者以 Pull Request 提交或更新（Raycast 模式）。

应用里「设置 → 插件 → 市场」读的就是本仓库根目录的 `registry.json`，
安装时按索引里的 id 去 `plugins/<id>/` 取文件。读取走
`raw.githubusercontent.com`，取不到时回退 jsDelivr 镜像（约 12 小时缓存）。

## 仓库结构

```
registry.json            市场索引：{ "plugins": [ … ] }
plugins/<id>/manifest.json   插件清单（id 必须与索引里的 id 一致）
plugins/<id>/main.js         入口模块（或 manifest.main 指定的文件）
plugins/<id>/…               manifest 声明之外的附加文件，需列进索引的 files
```

`registry.json` 里每个条目：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `id` | ✅ | 小写字母、数字、连字符，≤64 字符；同时是目录名 |
| `name` | ✅ | 展示名 |
| `version` | ✅ | 语义化版本，须与 manifest 一致 |
| `description` | | 一句话说明 |
| `author` | | 作者 |
| `minAppVersion` | | 支持的最低 LibrioX 版本，如 `0.4.0` |
| `permissions` | | 权限列表，须与 manifest 一致 |
| `files` | | 入口之外还需要下载的文件，相对插件目录 |

索引是**声明**，`plugins/<id>/manifest.json` 才是**权威**：应用安装前会
重新校验清单，id 对不上直接拒绝。

## 权限

只接受以下权限，安装前会在同意对话框里逐条展示给用户：

`ui:themes`、`shelf:read`、`shelf:write`、
`annotations:read`、`annotations:write`、`conversations:read`、
`agent:tools`、`service:network`、`service:llm`、`service:clipboard`、`service:tts`

按最小够用申请。多要一条就少一批愿意点「安装」的人。

## 提交一个插件

1. Fork 本仓库，新建 `plugins/<你的插件 id>/`，放进 `manifest.json` 与入口模块。
2. 在 `registry.json` 的 `plugins` 数组里追加对应条目。
3. 本地跑一遍 `node scripts/validate.mjs`，全绿再提 PR。
4. PR 会自动跑同一套校验：索引与清单一致、id 形状、权限白名单、文件存在。

插件写法与可用 API 见 LibrioX 的插件系统文档。

## 索引签名与交付

客户端先验证索引签名，再解析 `registry.json`。维护者使用独立于 app
自动更新密钥的市场密钥，为最终索引的精确字节生成 `registry.json.sig`；
公开的 `marketplace.pub` 与签名可以提交，私钥及密码不得进入仓库。
索引任何字节变化（包括格式化和换行）后都需重新签名。

使用 minisign 的维护者可在最终索引准备好后执行（私钥路径由维护者填写）：

```bash
minisign -Sm registry.json -s /安全目录/marketplace.key -x registry.json.sig
minisign -Vm registry.json -p marketplace.pub -x registry.json.sig
node scripts/verify-signature.mjs
```

签名检查默认读取仓库根的公开文件，也支持显式的 `--registry`、
`--signature`、`--key` 参数。`--key` 可以是公开文件路径或公钥行，
不得传入私钥。检查支持 raw minisign 和整体 base64 包装的签名，
拒绝缺失、失配、legacy 签名以及无效编码。

现有 validate workflow 先运行声明与签名检查的测试，再对正式索引执行
验签。缺少正式公钥或签名时该检查会失败；测试 fixture 不能代替生产输入。
PR 修改索引后应由有权限的维护者完成签名，不能通过跳过验签来合入。
客户端还必须嵌入相同市场公钥；仅提交签名文件不能修复携带空公钥的旧版 app。

## 不收什么

- 需要绕过 DRM 或从付费源抓取正版内容的插件。
- 把用户的书、标注或对话往第三方服务外传而不明说的插件。
- 打包压缩后无法审阅的产物（提交可读的源码；构建产物请一并提供构建脚本）。

## TypeScript API 声明

公共 API 1.2.0 的独立类型声明位于 [`types/plugin-api.d.ts`](types/plugin-api.d.ts)，
仅提供类型，请使用 `import type`。来源映射、同步步骤与边界见
[`types/README.md`](types/README.md)。

本地检查：`bun install --frozen-lockfile`、`bun run typecheck`、
`bun run test`、`node scripts/validate.mjs`。
