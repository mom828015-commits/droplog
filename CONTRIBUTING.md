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

## 训练器与对局识别

`trainer/` 是独立程序。`verify.mjs` 包括输入、跨帧短按、死区、曲线、训练项目、子弹和成绩测试。`test-window.ps1` 使用独立临时目录和合成手柄。窗口验收需要 Windows 交互桌面。详见[调校和构建方法](trainer/README.md)。

`tests/requeue.js` 覆盖中英文和繁体标签、开场个人栏、单局换模式、干扰项、跨局边界和分行净分。在添加别名时保留队友、挑战和昵称冲突的反例。

录像校准测试应使用合成画面或经许可的本地测试文件。保留稳定转速、换向、丢帧、静止和不同视野的回归检查，不要提交个人录像或本机路径。

修改控制器、瞄具或武器时，请在 [trainer/SOURCES.md](trainer/SOURCES.md) 更新证据与估算范围。保留旧版手感方案的迁移、两套档位、换镜切枪、交错输入、横纵比和校准的回归用例。仓库仅接收来源和再分发许可明确的美术资产，不加入游戏文件、账号信息或用户截图。更新训练器版本时也要更新主程序和发布脚本的版本、文件摘要检查。

## 逐局 RP 测试

以下用例在 Windows 交互式桌面运行。关闭游戏，使用隔离的 CHECK 构建即可，无需登录。

- `./test-profiles.ps1 -Suite sprint` 使用程序生成的测试窗口，实测两种性能模式下的快速切页。`SPRINT` 报告逐局写入数和其中的单帧数。调度延迟、显示器刷新率及 Windows OCR 版本都会影响结果。
- `./test-profiles.ps1 -Suite requeue` 检查相同分数分局、局中读数与大厅对账、单帧冲突、保存顺序、分段与多局缺分。
- `./test-profiles.ps1 -Suite inline` 生成净分与标签同一行的图片，并检查无符号数、标点、入场费和战斗分等干扰项。
- `QuickCorner.cs` 只比较同一捕获会话送达的小块画面。它不能写入战绩。`Capture.cs` 只在变化时请求额外识别，`recorder.js` 按采样时间处理证据。

- 运行 `./tests/test-badges.ps1 -Extended`，使用固定随机种子在 16 种高度下检查 240,000 个带分数的合成面板和 24,000 个干扰项。记录读对、拒读、错读、反号和误报。图形是离线测试用笔画，不包含游戏素材。
- 从 Windows 交互式桌面运行 `./test-profiles.ps1 -Suite continuity`，模拟结算闪现、读数冲突、存储忙、换局和关闭。该测试读写独立的 SQLite 测试档案。
- 运行 `./test-profiles.ps1 -Suite clarity` 验证近形字、标点、漏位与入场费。系统语言包、字体和 OCR 版本会影响结果。在真实游戏里仍要核对。

- `RankHud.cs` 从授权窗口的同一帧取数字，`RankLobby.cs` 复核大厅左下角的进度，`rankhud.js` 负责按档案暂存、分局和核对。`RankReplay.cs` 只在赛后处理选中的本机原片。
- 运行 `./tests/test-badges.ps1` 检查合成数字与干扰项。该检查也在 Windows CI 中运行。请保留检测不到和读错的区别。
- 从 Windows 交互式桌面运行 `./test-profiles.ps1 -Suite rankdraft` 检查秒排、同分、回大厅、单帧结算、手动核对和跨档案隔离。
- 运行 `./test-profiles.ps1 -Suite replayrank -FfmpegPath 'D:\tools\ffmpeg.exe'` 可在独立目录生成测试片段，检查变分定位、原片完整性和取消。请使用可信且支持 libx264 的 FFmpeg。
- 请提交可复现的合成样本。真实比赛截图、原始识别文本、个人录像和档案文件请保留在本机。

## 交叉选靶与换向复盘

用 `node --test ./trainer/verify.mjs` 检查离线逻辑。修改接触判定后，交换靶子顺序，并用每个身体的首次射线交点核对结果。留意遮挡、蹲姿和圆靶。改动换向测量时，覆盖提前、延迟、未持续推杆、断连及未采满的窗口。暂存数据只用于显示。禁用采样后用同样的输入重放，应得到相同的朝向、减速和在靶时间。

## 方向补偿与定速对照

调整手柄响应时请先运行 `node --test ./trainer/verify.mjs`。分别覆盖静止、同向、反向、纯升降和分轴满速，验证减速前实际增量与显示的系数一致。试跟从相同位置开始，切换姿态时应同时暂停靶子和计时，手柄断开时结束本轮。新增离线试验不应写入用户方案、个人纪录或课程进度。文档请标出实测像素、估计参数和合成测试的区别。

## 收杆时机与开镜过渡

修改水平转速时，请把收杆时机的估算与空场左右转角交叉验证。覆盖零输出、半杆、满杆、分镜、起转延迟与额外转向。过渡测试要同时包含开镜和退镜，比较不同步长下跨越距离边界的角度。显示用的最终接触状态必须保持独立，练习预览不能改写用户配置。

## 双杆轨迹与回中检测

修改视角积分、开镜过渡或补偿区时，使用 `node --test ./trainer/verify.mjs` 对照不同步长下的横移、转身、近距离绕靶和动作结束时刻。回中检测需覆盖帧间短脉冲、计时回绕、缓存覆盖、设备切换和稀疏读数。定角急停的图形抽样不应改变计分。测试仅使用合成数据，不提交个人曲线或本机设置。

## 操纵杆校准与转角测试

修改行程校正、变倍过渡或移动靶时，运行 `node --test ./trainer/verify.mjs`。重点核对校正前后的中心小幅输入、换倍中途反向、各帧率的进出区转角和有无开火时的同种子路线。只使用合成输入。设备行程按本机槽位保存，不进入分享方案和公开资料。

## 手柄计时

修改 `trainer/controls.js`、`trainer/simulation.js` 或 `trainer/contact.js` 时，用 `node --test ./trainer/verify.mjs` 验证起转、匀速、短按、断连和分镜校正。测试仅用合成输入。手柄时间戳不能增加训练时长，默认不更改键位或向游戏发送指令。变更导入项时要同步核对数值白名单、撤销和手动调整保护。

## 模型检视与图册

检视和训练共用 `trainer/foundry.js`、`trainer/rig.js` 及 `trainer/anatomy.js`。检视角度、姿势与瞄具的预览状态应保持独立。请为每种体型和姿势核对头部中心、胶囊体和释放资源的行为。图册只接受本项目模型的渲染图，更新后核对 `docs/atlas/SHA256.txt`。个人媒体和游戏文件请保留在本机。

## 脉场射击校验

调整武器数值时请同步更新 `trainer/SOURCES.md`。动作时间由 `handling.js` 提供，`actions.js` 负责枪机和手部姿态。`dynamics.js` 计算视角起跳和回正。`proof.js` 与离线练习复用发射时刻和动作节点。请覆盖普通与空仓换弹、切换解锁、逐发飞行、过热与变倍测试。变向对照只使用本地右杆和离线虚拟靶。

## 5.4 的入口

`src/motion.js` 统一处理系统减少动态效果、档案切换、游戏前台与窗口可见性。动效始终可跳过，关闭时结果仍须完整可用。不要用常驻的逐帧刷新制作装饰。`src/Experience.cs` 负责启动偏好与只读检查，`src/ledger.js` 负责逐局净分。`src/studio.js` 与 `src/Slice.cs` 负责本地回放、选段和取消导出。标记只经 `ClipBuffer.UserPins` 存取。

在 Windows 交互桌面使用 PowerShell 7，先构建一次，再分别运行 `./test-profiles.ps1 -Suite experience`、`touch`、`quiet`、`trial`、`netcards` 和 `signfield`。后面五个名称也作为 `-Suite` 的参数。`quiet` 从损坏的偏好启动，然后连续验证关闭、轻量与不播开场。OCR 测试依赖本地语言组件，记录错误数字、漏读和误收干扰图时需分开统计。

要复测视频，请先按 README 生成试飞样片，再运行以下命令。使用自备的可信编码器，把路径换成实际位置。测试仅在本机隔离的 CHECK 窗口创建合成片段，`gestures` 只向该测试页面发送拖动事件。`studio` 输出目录可以再交给 `python tests/check-cut.py <目录>` 检查选段帧边界、音轨和源文件，需将 ffprobe、ffmpeg 加到 PATH。

```powershell
foreach ($suite in 'studio','showcase','gestures','pinmarks') {
    ./test-profiles.ps1 -Suite $suite -FfmpegPath C:/ffmpeg/bin/ffmpeg.exe -SamplePath ./flight
}
```

## 5.2 的入口

在 Windows 桌面中，用 PowerShell 7 分别执行 `./test-profiles.ps1 -Suite memory` 和 `./test-profiles.ps1 -Suite guards`。前者重启程序验证本地恢复，后者检查识别边界和预填确认。两者均使用独立的测试档案。

- 记忆由 `src/Memory.cs` 校验字段、范围和档案代次，`src/memory.js` 只保存枚举和数值。换档和重置后必须拒绝迟到的写入。勿把使用记忆加入公开报告、分享卡或战绩备份。
- `src/FrameProbe.cs` 只判断所选画面是否近似静止、短数字是否截断。不能将历史读取作为新一帧的确认。修改识别时请覆盖任务、生涯页、同名队员、分行净分和互相冲突的读数。
- 试验使用新档案或 CHECK 隔离构建。重启后确认不会恢复游戏联动权限、录制或麦克风。

- 账号面板和快捷键由 `src/accounts.js`、`src/accounts.css` 管理。`src/Accounts.cs` 处理本机档案的资料、汇总、更正和重置。`src/GameClients.cs` 只接受两个预定义的官方程序，不把客户端路径或登录数据交给网页。
- 运行 `./test-profiles.ps1 -Suite roundtrip` 验证逐局写入，再运行 `-Suite combat` 验证提示、去重及标记。`rankgrid`、`rankplus`、`blindrp`、`stroke`、`split`、`split-live` 依赖简体中文 OCR，用内存生成的合成图测试多种尺寸。不同系统语言及 OCR 版本可能导致结果不同。请在隔离测试目录查看 trace.txt。
- 在 Windows 交互式桌面执行 `./test-profiles.ps1`，使用独立的测试目录覆盖切换、取消、权限、快捷键、恢复和改归属。测试版的跳转分支不启动官方客户端。测试日志在本次 check 目录下。请勿把该目录加入提交。

- `src/desk.js` 控制首页、菜单和设置。`src/session.js` 负责授权、等待游戏、撤销和状态提示。任何采集功能都需要在原生端保留相应的权限检查。
- `src/intake.js` 和 `src/Inbox.cs` 管理临时截图与文件夹。图片识别由 `src/visionJobs.js` 的本地工作线程和 Windows OCR 完成。不要把用户文件或内容包文本插入脚本。
- `src/review.js` 计算本次小结、核对、战报和截图对照。`src/clips.js` 和 `src/Clips.cs` 管理只读回放、时间点和需要确认的回收站操作。
- 改动时请检查 800 × 570 和 1440 × 900 两个尺寸，以及游戏存在、最小化、退出、切换本地档案、没有可用题库等状态。源代码检查不需要游戏、账号或真实截图。

## 发布一个版本

1. 更新 `src/App.cs` 的四位 AssemblyVersion、AssemblyFileVersion，以及三位 AssemblyInformationalVersion。同步清单、界面和说明。
2. 在有推送权限的 GitHub 仓库下，以实际仓库名替换下列命令中的 owner/droplog。先运行本地构建验证。

```powershell
node --test ./trainer/verify.mjs
./trainer/build.ps1 -Output .
./src/build.ps1 -WithTrainer -Repository owner/droplog
node ./check-public.cjs
./release.ps1 -Repository owner/droplog -Tag v5.4.20
```

3. 本地包及 SHA-256 位于 `dist/`。推送已测试提交后，创建与二进制对应的新版本标签。每个版本用一个唯一标签。

```powershell
git tag v5.4.20
git push origin v5.4.20
```

4. Actions 的普通构建为只读，只有正式标签的独立发布任务有写入 Release 的权限。确认 Actions 成功并核对 Release 的 ZIP 和 SHA-256。客户端使用公开正式版 `/releases/latest`，忽略草稿和预发布版。请妥善保护维护者账号和发布标签。

公开构建会生成本地背景、空目录和缺失提示，原始算法仍保留在源码中。请勿将第三方授权不明的素材塞入发布产物。
