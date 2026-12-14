# 给贡献者和 AI 编程助手

## 改一个功能

先看 [安全边界](SECURITY.md)。添加纯内容时，按 [内容包指南](plugin/README.md) 写 JSON，执行 `node plugin/check.cjs plugin/checklist.json`，用自己的文件名替换最后一项。无需重新构建。避免在游戏期间提供对手信息、实时决策、自动操作或热键脚本。

需要新功能时可以 Fork 仓库、建分支和提交 Pull Request。可以把下面这段交给 AI，再附上你的功能描述。

> 在现有 WinForms + WebView2 项目中增加一个赛后复盘工具。先检查 src/build.ps1、src/layout.js、src/beta.js、src/events.js、src/fairplay.js。沿用现有弹窗、搜索、按钮和尺寸规则。所有用户文本必须转义。不要引入远程脚本、动态代码执行、外部网址、游戏联动或任意文件访问。不要上传本地档案。实现后验证空数据、旧格式、800 × 570 小窗和游戏运行时的限制，列出改动与未验证部分。

- 主程序入口和消息接口在 `src/App.cs`。只有内嵌页面可调用。外部赛事窗口没有原生消息权限。
- 新增 JS、CSS 和 C# 文件需列入 `src/build.ps1`。全局脚本按顺序拼接，请避免名称冲突。地图和训练入口同时受 `src/fairplay.js` 和公开资源缺失检查约束。
- `src/Center.cs` 和 `src/center.js` 管理本次授权、插件存储及更新。`src/community.js` 校验内容包。不要给内容包开放原生消息或玩家档案。
- 只提交自有源码和去标识化测试。不要提交私人素材、服务密钥、SQLite 数据库、排行榜、配置、录屏、测试用户目录或二进制。
- `node plugin/check.cjs` 校验插件。构建后运行 `node check-public.cjs` 校验资源缺失处理。原有 `src/tests.js` 包含对有授权内部资料的回归测试，不属于公开构建的必需输入。

## 发布一个版本

1. 更新 `src/App.cs` 的四位 AssemblyVersion、AssemblyFileVersion，以及三位 AssemblyInformationalVersion。同步清单、界面和说明。
2. 在有推送权限的 GitHub 仓库下，以实际仓库名替换下列命令中的 owner/droplog。先运行本地构建验证。

```powershell
./src/build.ps1 -Repository owner/droplog
node ./check-public.cjs
./release.ps1 -Repository owner/droplog -Tag v4.1.0
```

3. 本地包及 SHA-256 位于 `dist/`。推送已测试提交后，创建与二进制对应的新版本标签。每个版本用一个唯一标签。

```powershell
git tag v4.1.0
git push origin v4.1.0
```

4. Actions 的普通构建为只读，只有正式标签的独立发布任务有写入 Release 的权限。确认 Actions 成功并核对 Release 的 ZIP 和 SHA-256。客户端使用公开正式版 `/releases/latest`，忽略草稿和预发布版。请妥善保护维护者账号和发布标签。

公开构建会生成本地背景、空目录和缺失提示，原始算法仍保留在源码中。请勿将第三方授权不明的素材塞入发布产物。
