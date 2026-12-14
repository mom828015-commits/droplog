# 跃点 · Droplog

Windows x64 上的 Apex 玩家复盘工具。可以把一晚的排位记在本地、核对每局净分、整理片段、回看历史趋势，也能把队友约定做成一张可勾选的复盘清单。

**第一次使用**　从 Releases 下载 ZIP，核对 SHA-256 后解压，打开 `Droplog.exe`。推荐 Windows 11、WebView2 和简体中文 OCR 语言组件。无需提供 EA 登录凭据。按 Ctrl + K 搜索功能。点左上角「跃点」可查看安全设置、联系邮箱和更新。

**每次启动都仅限复盘**　默认禁止录制、实时识别、游戏悬浮窗和对应快捷键。检测到游戏窗口时暂停战术训练和社区插件。窗口匹配可能有遗漏。第三方工具没有零封号保证，参加比赛时请先核对赛事规则。详见 [使用边界和隐私](SECURITY.md)。

## 社区插件

进入「全部工具 → 社区插件」，点「预览示例」。用 AI 制作时可以复制软件内的提示，或者让模型根据 [格式文件](plugin/community.schema.json) 和 [示例](plugin/README.md) 输出 JSON。先预览再导入。

| 想做的功能 | 从哪里开始 |
| --- | --- |
| 散队前勾选今天要复盘的事 | [清单](plugin/checklist.json) |
| 帮新人记住关键概念 | [文字指南](plugin/guide.json) |
| 折叠答案的自测题 | [训练](plugin/training.json) |
| 新增交互、统计页面或图表 | [源码贡献指南](CONTRIBUTING.md) |

插件仅提供声明式内容，不能执行脚本、申请原生权限、读取账号或接收游戏画面。需要额外交互时可以修改源码并提交 Pull Request。

## Windows 本地构建

使用 PowerShell 7、.NET Framework 4.8、Windows 系统元数据和 Node.js 18 或更高版本。首次构建会从 NuGet 下载 WebView2 SDK 并检查 SHA-256。

```powershell
node ./plugin/check.cjs
./src/build.ps1
node ./check-public.cjs
./Droplog.exe
```

仓库包含桌面客户端、页面、识别与录像、悬浮窗、复盘和地图算法、插件、测试代码及构建流程。**公开构建未附第三方地图、游戏原图、点位和历史圈型库、榜单快照、FFmpeg、个人录屏、声音模型及宣传片素材**。缺少相应资源时，地图训练显示说明，录像需要另备受信任且兼容的 FFmpeg。参考数据生成脚本和完整素材测试依赖对应资料。公开构建不会生成虚构的地图数据。私人测试版用户请先备份，保留原有资源包。

## 发版与升级

4.0 没有更新客户端，需要先手动解压新版一次。档案和录像仍在 `%LOCALAPPDATA%\DroplogApex-Beta`，请先分别备份。仅运行一个版本。4.1 起可在「安全与更新」订阅 GitHub Releases。固定仓库的构建默认每天在游戏外检查，可关。未绑定仓库的本地构建可手动填写可信的 `用户名/仓库名`。发现新版会在左上角提示，打开发布页后由你核对和安装。网络不可达时仍可手动升级。

发布自己的分支请阅读 [构建、验证和发布](CONTRIBUTING.md)。自有软件代码按 [MIT](LICENSE) 提供。WebView2 适用[独立许可](third_party/WebView2/LICENSE.txt)和[声明](third_party/WebView2/NOTICE.txt)。Apex Legends 商标和其他第三方内容归各自权利人所有。

反馈和安全报告可发送至 **3569162221@qq.com**。请勿附带账号凭据、原始用户档案或未打码的个人信息。

This project is not endorsed by or affiliated with EA or its licensors.
