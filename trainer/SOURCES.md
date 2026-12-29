# 脉场 2.6.0 的数据与素材

武器资料核对日期为 2026 年 12 月 28 日，训练模型核对日期为 12 月 29 日（北京时间）。此版本在本机独立运行，不读游戏进程，不从网络同步平衡性改动。下表列出实际用于练习的数值。后续更新应先看公告，再对照对应模式和自己的靶场记录。

## 2.6 原生靶场、设备与离线练习

资料核对至 2026 年 12 月 30 日（北京时间）。离线输入模型、录像复盘和原生靶场互相独立。

- [EA 目标补偿说明](https://help.ea.com/en/articles/apex-legends/aim-assist/)确认游戏靶场沿用玩家开启的补偿。[EA 靶场介绍](https://forums.ea.com/blog/apex-legends-game-info-hub-en/new-updates-coming-with-apex-legends%E2%84%A2-arsenal/9466209)说明动态统计、重置与假人设置。启动入口使用 [Steam App 1172470](https://store.steampowered.com/app/1172470/Apex_Legends/) 或 EA app，玩家在游戏中选模式并操作。
- [EA Shockwave 公告](https://www.ea.com/games/apex-legends/apex-legends/news/shockwave-patch-notes)提供历史调整幅度。[2026 年调整报道](https://apexranked.com/apex-legends-aim-assist-nerf-anti-cheat)中的群体命中率变化不等同于补偿系数。[三区演示](https://www.bilibili.com/video/BV1zaZFBCEcg)和[相对速度演示](https://www.youtube.com/watch?v=Te0bpjClJZ0)仅供观察。不能据此反推出当前引擎曲线、精确边界或满效速度。
- 离线三区模型在蓝区抑制满杆额外转向，黄区仅增加手动向内推杆的响应。标准半区与高级视角整区减速分别计算。默认系数 0.30，速度权重默认在 2.7 m/s 取满，可调。静止时无独立镜头追踪。远距离、低速推杆和非标准视野请与当前游戏直接对照。
- [Verhulst 靶场练习](https://www.youtube.com/watch?v=6LmWg92wEJg)与[手柄社区训练讨论](https://www.reddit.com/r/ApexConsole/comments/1490mku/)用于对照横移、转火和连续射击训练。六个项目的距离、组数和复盘标准由脉场编排。成绩只代表本次设置和区间，不能用于判定排位段位。
- 录像复盘识别顶部的累计射击数、伤害、爆头、击杀和命中率。自动分段要求时间分开的稳定读数，先还原起止命中发数，再分别相减。单帧异常、低置信度、整数解不唯一或计数冲突时要求复核。扫描上限为 58 个采样时间，不能据此保证识别每一梭或每次重置。
- R-99、哈沃克、长弓的轮廓、护板与持枪细节按用户提供的画面重新建模。安装包不含游戏模型、原声、对照录像或游戏贴图。个人声源仅播放由用户本地导入的对应 PCM WAV。`foley.js` 为另行启用的训练音效。
- 两份新增表面法线来自 [Poly Haven](https://polyhaven.com/license)，CC0。下表分别给出下载 JPEG 和内嵌 WebP 的 SHA-256。

| 材质 | 下载文件 | 内嵌文件 |
| --- | --- | --- |
| [metal_plate_02](https://polyhaven.com/a/metal_plate_02) · [下载输入](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate_02/metal_plate_02_nor_gl_1k.jpg) | `58736fbb8aa4fc6690cf8152b174db65caf22a766375b625fb0087e1bc955bc7` | `8ca626d90a509b7ebb5f13d49acd9072795509aa2249975e9da2e7f86e6f4551` |
| [fabric_leather_01](https://polyhaven.com/a/fabric_leather_01) · [下载输入](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/fabric_leather_01/fabric_leather_01_nor_gl_1k.jpg) | `a6ce4658c551d6c1576b9e0253791322ac02fc1ccf5c836d7e7e8d168ea30e51` | `a1359b7cccdbc8f60260b22d2e57131aef451a4936ca2bf5188c29dd571005dd` |

### Windows 手柄设备表

`controls.js` 采用 [SDL_GameControllerDB](https://github.com/mdqinc/SDL_GameControllerDB/tree/ad9777100860e892d4970b7061e0efddd08f9f8a) 的 Windows 子集。下述内容已修改，仅保留 515 个设备标识与 114 种轴和按钮组合。XInput 与标准映射优先。扩展表来自设备描述，无法覆盖各厂商驱动的实际轴顺序。模拟扳机需先释放。接入后请在校准页确认按键和行程。许可全文如下。

```text
Copyright (C) 1997-2025 Sam Lantinga <slouken@libsdl.org>

This software is provided 'as-is', without any express or implied
warranty.  In no event will the authors be held liable for any damages
arising from the use of this software.

Permission is granted to anyone to use this software for any purpose,
including commercial applications, and to alter it and redistribute it
freely, subject to the following restrictions:

1. The origin of this software must not be misrepresented; you must not
   claim that you wrote the original software. If you use this software
   in a product, an acknowledgment in the product documentation would be
   appreciated but is not required.
2. Altered source versions must be plainly marked as such, and must not be
   misrepresented as being the original software.
3. This notice may not be removed or altered from any source distribution.
```

## 核对顺序

1. [EA 枪支和武器指南](https://help.ea.com/zh/articles/apex-legends/guns-and-weapons/)用于核对枪名、基本类别和双持组合。按独立武器计 29 件，额外 12 种练习模式包含双持、单发、充能和历史配置。它们的获取方式、装备和赛季可用性在训练中简化。
2. 以 [EA Cipher 更新说明](https://www.ea.com/games/apex-legends/apex-legends/news/cipher-patch-notes)和 [12 月 9 日更新](https://store.steampowered.com/news/app/1172470/view/708916870625886401)核对平衡调整。C.A.R. 直击基值用 13，复仇女神四档弹匣用 16、20、24、28。[12 月 15 日更新](https://store.steampowered.com/news/app/1172470/view/675140507765047307)说明排位分段和季中平衡补丁时间各自独立。
3. 逐枪页面链接到 [TTKDB 武器资料](https://apex-legends.ttkdb.com/en/armory)。[字段说明](https://apex-legends.ttkdb.com/en/sources)用于区分连发内射速、轮次间隔、初速和重力等。另参考[社区中文数据库](https://tools.skycraft.cn/apex/zh-Hant/database)。社区数据可能滞后或单位不同。这里只取数值与独立计算结果，未包含网站页面、贴图、游戏文件、弹孔图或原始轨迹。
4. 个人校准只在当前设备生效。后坐用「趋势拟合」「参数估算」「个人描点」三种标签区分。物理和输入测试检查内部一致性，不能验证与在线游戏逐帧相同。

## 2.4 控杆复盘的测量范围

- 复盘只读取本训练器自己的模拟步。以每秒 60 个时刻为目标，每次取越过采样时刻的第一个模拟步，记录处理后的两杆、胸口偏差、遮挡、换弹、开镜和补偿权重。实际手柄报告率和屏幕刷新率各自独立。逐帧在这里指逐个训练样本。样本之间更短的动作可能看不到。约 58 KiB 是 45 秒轨迹的定长数值区，另有分段摘要和出枪标记。
- 准星偏差在手动视角输入生效后、开火后坐之前取值，胸线内用横向 0.19 米和纵向 0.238 米乘相应体型比例构成的椭圆近似。后坐和弹道在后续独立计算，子弹命中仍以实际碰撞为准。手柄断开或切换会暂停，短练不会造成新的正式成绩。
- 一段由相邻完整动作组成。收尾少于 220 ms 的残段不计入停点、过冲或回正时间统计。完整路线的胸线内时间仍包含收尾。推荐片段按动作中的偏离时间、过冲、稳定、横移、射击或提示完成情况选取。取平均损失与最差动作损失的加权值，权重为 62% 和 38%。各项目的诊断由训练规则生成，不能据此断定真实操作意图。
- 同一段短练重复 3 次，重置武器和站位。换路线复测保留当前档位和配置，首发转火必须改变亮靶顺序，探身回掩必须改变左右提示顺序。两次完整成绩的分差也可能来自路线难度不同。以上时长、权重与晋级门槛由本项目设计，未经职业段位预测验证。

## 2.3 三区模型

[EA 关于目标补偿的说明](https://help.ea.com/en/articles/apex-legends/aim-assist/)可核对手柄、靶场和开关。以下形状、速度、评分和触发条件来自社区演示与本地近似。未取得游戏的内部曲线或每帧输入记录。游戏更新、平台与设备差异都会改变体感。

- [社区原理演示和档位对照](https://www.bilibili.com/video/BV1zaZFBCEcg/)中，00:12–01:12 讲区域，01:25–02:16 对比绕靶，02:36–03:16 展示门槛。标准档位表也参考[社区按档位测量](https://www.reddit.com/r/CompetitiveApex/comments/wvr1w8/)。保留 2.2 的另一个模型作独立对照，二者不会叠加。
- 在提供的 640 × 360、30 帧视频中，对 01:32–01:35 与 01:54–01:57 两个片段各取 90 帧，提取准星附近红色靶身并排除歧义帧。可用帧各 86 和 90。以画面中线为零，水平包围框中心偏移的中位数约 −0.5 和 +35.5 像素。两段设置和移动条件有差别。这组数据只用来检验偏移趋势，不能据此反推精确角速度、世界距离或因果关系。发布包不包含录像或截帧。
- 标准 1–2 和 ALC 50/50 用作视频组，另设 2.8 米的标准 2–1 与 ALC 50/30 近身组。前四组使用训练默认体型、线性、零视角死区和标准补偿幅度。圆周约束只用于独立实验，摄像机方向由手柄控制。2.8 米半径以 5.36 米/秒绕行约需 110°/秒。ALC 50/30 且无额外速度时，满推移动杆会跟丢。请试约六成行程并查看实际相对速度。
- 以白模投影椭圆为内圈。由示意图量取的宽度比例给出蓝、黄区域的水平半径倍数 3.55 和 2.17，竖直比例估为 1.87 和 1.23。蓝区切断摇杆边缘的额外横纵转向，离开后重新计时。黄区只给朝向中心的手动分量加速，松开视角杆无旋转补偿。内圈按姿态、距离和用户设置衰减。用相对横向速度除以平面距离再换算为有符号的度/秒，只用它控制左右减速范围。
- PC 预设以 0.30 为减速及额外加速的系数上限。向内扫过静止靶仍可有基础加速。速度权重从 0.60 起，按平滑曲线升至 1。顺向运动时参考角速度在视角杆当前转速的 0.5 到 2 倍之间过渡，逆向时以主动转速为参考。系数表示参考量权重，不能理解成固定增加 30% 角速度。叠加减速时加速量也会衰减。门槛、过渡带宽和速度权重属于训练假设。

| 档位 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 腰射 °/s | 20 | 30 | 50 | 55 | 60 | 60 | 60 | — |
| ADS °/s | 20 | 20 | 30 | 35 | 50 | — | — | — |

表中横线对应演示中的负值。训练中没有明确门槛时保留整区，普通第 8 档延续关闭该姿态补偿的假设。ALC 不切半。开镜按对应普通分镜档位，普通分镜关时按全局 ADS 档位。相对横移 5.36 米/秒时，20 与 30°/秒的理论距离分别约 15.36 和 10.24 米。它们只适用于纯横向运动，不能当成固定生效距离。角速度门槛按 40% 到 200% 可调，独立于加速权重的满效速度。

## 猎杀专项的练法和计分依据

- [Verhulst 的日常靶场教程](https://www.youtube.com/watch?v=S6VpGzsU2lE)、[中文平台转载](https://www.bilibili.com/video/BV1UL4y1H7vX/)、[后续 20 项训练](https://www.youtube.com/watch?v=6LmWg92wEJg)、[社区逐项笔记](https://www.reddit.com/r/ApexConsole/comments/1490mku/)和[日文转靶整理](https://kuroseru11.com/apex-legends/prokunren.html)启发了首发转火、连射和掩体练习。参考 [CHEEKY 无补偿片段](https://www.youtube.com/watch?v=tusRzXKZ9rM)设计同轨对照，不要求长期关闭补偿。
- [Voltaic 的 Apex 训练安排](https://voltaic.gg/resources/apex-enhanced)区分稳定跟踪、变向反应和切靶。固定路线检查动作，换路线检查迁移。[运动学习综述](https://pubmed.ncbi.nlm.nih.gov/39205981/)在实验与应用环境中观察到不同效果。这些资料没有验证本软件的训练时长、晋级门槛或游戏段位效果。
- 路线按种子和时间生成。满 45 秒、有效手柄时间至少 95%、视角杆有效动作累计至少 0.35 秒才计分。用随体型缩放的胸口椭圆，基准水平和垂直半径分别为 0.19、0.238 米。停稳需连续在内 90 毫秒。变向课先让靶体加速 90 毫秒。中位和 P90 只统计成功段。过冲指停稳前主动推过胸线、越过另一侧阈值的段数占比。
- 急停和变向看胸线内时间、停稳段占比与过冲。双杆按移动中压准的时间占整轮比例和停稳段占比计分，要有至少 12% 的移动时间。压枪看胸线内时间、真实弹道命中率和停稳段占比，按连射段前 3 发与后续分列。
- 转火按开火时的指定目标和弹丸实际命中计算。霰弹同一发只记一次。总分考虑首发、有效命中、完成率和首中用时。掩体采用连续线段检测，挡板会拦截子弹并暂停被挡目标的补偿。需在提示侧命中后退回中央约 90 毫秒，才记为一次回掩。露头时间按命中轮累计可见时间。两项实战每个提示内超过 5 发会降低评分。

## 2.2 跟随对照的依据与假设

**已公开的改动**　[EA Shockwave 更新说明](https://www.ea.com/games/apex-legends/apex-legends/news/shockwave-patch-notes)列出的 PC 手柄降幅为 25%，主机跨入 PC 对局的降幅另列。[官方关于 RC 滤波与抖动的公告](https://store.steampowered.com/news/posts/?appids=1172470&enddate=1783965170&feed=steam_community_announcements)明确禁止用这类手段操纵辅瞄或后坐。脉场只消费当前窗口的输入，计算本地白模与训练视角的相对运动，不向其他程序发送输入，也无法检查手柄固件。

**社区观察**　[PC 与主机横移对照](https://www.reddit.com/r/apexlegends/comments/1ymg6ay/proof_that_120hz_console_aimassist_is_neither_04/)与[手柄社区讨论](https://forum.gamer.com.tw/Co.php?bsn=36072&sn=61843)为 0.30 的 PC 训练上限提供参考。[社区分项测试](https://www.reddit.com/r/CompetitiveApex/comments/14xwg5y)和[中文跟动演示](https://www.bilibili.com/video/BV1fC4y1c7Ej/)把转向减速与旋转跟随分开。[相对运动演示说明](https://www.youtube.com/watch?v=Te0bpjClJZ0)讨论同向走位与距离。测试版本、平台和方法不同，不能由此确定当前版本完整的内部曲线。

**脉场的近似**　PC 训练预设把手动减速和旋转跟随分开。气泡中心的开镜基础转速最多减慢 30%，旋转部分最多补上目标角速度的 0.30。主机、跨平台、自定义预设单独保留。手柄两杆经过中心校正、死区与外部阈值处理后，取较大的有效行程。3% 以内不启用目标补偿，3% 到 6% 平滑过渡。这段范围用于避免中位小幅噪声误触发，保留原手动视角输入。

相对速度取垂直于双方水平连线的横向速度差与实际升降速度差的合量，单位是米/秒。同向等速会抵消，反向横移会叠加。沿连线靠近不会单独触发跟随，走路的装饰性起伏也不计入。用目标角速度决定跟随方向，距离和倍率不会直接变成满效速度。仍需满足视野、距离、瞄具和当前输入条件。气泡边缘与主动反拉会削弱跟随。没有位置吸附或运动预测。

公开资料未给出满效速度。默认 2.7 米/秒取自训练场基础横移速度 5.36 的约一半，可在 0.5 到 10.0 间调整。把当前速度与所设满效速度之比限制到 0 到 1 之间，记作 t。训练曲线取 t²(3−2t)。例如 PC 预设下，输入充分且无其他衰减时，1.35 米/秒对应 0.15，2.7 米/秒以上对应 0.30。试跟三档标称速度 1.35、3.00、5.36 米/秒与滑块相互独立，变向时靶子减速后折返。

## 2.1 水平转速与开镜校准

依据一组用户提供的控制器设置和靶场实录做数值校准。只列用于回归的汇总数值。素材、个人标识与本机路径均不随包分发。训练器的镜框、分划和过渡以程序绘制。

对照条件为 4–2 线性、普通分镜关闭、高级分镜开启、自定义视角控制关闭。1×、2×、3×、4×、6×、8×、10× 分别为 2.1、2.3、2.3、2.3、2.8、2.8、2.8，输入视野 119°，4∶3。训练器使用默认校正，满杆且额外转向完成。角度栏通过展开录像画面中可见的水平角读数，按帧时间做线性拟合。读数取绝对值。

| 镜头 | 有效角度帧 | 录像角度（度/秒） | 训练器（度/秒） |
|---|---:|---:|---:|
| 1× 开放式 | 122 | 118.72 | 118.69 |
| 2–4× 的 2× 端 | 210 | 66.90 | 66.57 |
| 3× | 322 | 42.58 | 42.43 |
| 2–4× 的 4× 端 | 380 | 31.38 | 31.34 |
| 4–8× 的 4× 端 | 217 | 31.32 | 31.34 |
| 4–8× 的 8× 端 | 682 | 18.20 | 18.12 |

- 此表用于检查同一组校准数据上的拟合。腰射只有短时接近 460 度/秒的证据，沿用档位表。6× 和 10× 缺少同条件片段，使用推算。另一段 8× 约为 17.91 度/秒，表明换片段也会有差别。无法从视频恢复实际摇杆行程、纵向曲线、设备延迟或游戏内部目标补偿。
- 默认「录像标定」在普通单持开镜下将基础速度乘分镜倍率，另加当时的额外转向。再乘以 `0.597 × tan(119° / 2) × tan(镜头水平角 / 2) ÷ tan(输入视野 / 2)` 和个人校正。0.597 是经验系数。其他档位和视野从这条关系推算。2–4× 与 4–8× 两端切换分别约用 155 和 185 毫秒。放大和角速度连续变化，切镜中途可反向。
- 进入训练人形靶中心时，普通镜的额外转向逐渐减弱，完全进入后按配置的减速量计算。离开后重新加速。模型区分腰射与开镜、相向运动、过快扫过、鼠标和控制器。近距离、边缘形状及跟随比例仍为训练假设。
- 软件的录像测量独立于画面上的角度显示。它通过局部纹理位移拟合相机转角，使用媒体时间戳，按约 0.2 秒的窗口筛出同向稳定片段。输入视野、倍率和原始比例必须正确。测量仅在本机按需进行，确认后只更新腰射校正或单一镜头校正。过大的偏差或不稳定片段不自动写入。
- `verify.mjs` 以合成旋转画面、稳定/反转片段、各档手柄和瞄具验证计算。测量不能证明其他设备、所有角度或所有帧率的误差相同。训练场不与游戏连接。

## 控制器

- [EA 关于目标补偿的说明](https://help.ea.com/zh/articles/apex-legends/aim-assist/)提供控制器、高级控制、目标补偿和近战目标补偿的操作关系。[EA Shockwave 公告](https://www.ea.com/games/apex-legends/apex-legends/news/shockwave-patch-notes)说明平台环境能影响强度。软件的 PC、主机、跨平台和轻量数值都是对比训练用的预设。
- 普通档位参考[社区整理的转速表](https://www.reddit.com/r/CompetitiveApex/comments/wvr1w8/values_for_standard_sensitivities_from_vpk_files/)。以 4–3 为例，腰射水平和纵向基础角速度为 240、200 度每秒，满杆额外水平速度 220，渐进 300 毫秒。开镜基础为 110、75，额外为 30、30，延迟 250 毫秒，渐进 1 秒，再应用镜间换算和个人校正。普通 8 档停用该姿态的目标补偿参考[手柄社区反馈](https://www.reddit.com/r/ApexConsole/comments/1jf6qe9)和[另一组讨论](https://www.reddit.com/r/FPSAimTrainer/comments/z6az7a)。分腰射和分镜处理的细节为练习假设。
- [社区视野换算](https://github.com/laborlaboratory-ops/apex-sens-calibrator/blob/main/docs/CALCULATION.md)用于核对基准角与视野缩放。游戏菜单刻度用 `70 × (1 + (刻度 − 70) × 0.01375)` 近似为 4∶3 水平参考角，本机读取到的 `cl_fovScale` 直接乘 70。1× 基准取 60 度，部分长枪机瞄用 55 度。腰射取整，上限为 115°。开镜使用取整和腰射限制之前的角度，训练器将输入上限设为 119°。高视野的取整与分离参考[社区实测说明](https://apexlegends-leaksnews.com/aid7rgm/)，普通档外部阈值参考[中文社区设置资料](https://www.bilibili.com/opus/798742898028838914)。倍率组、死区、曲线、加速、切镜插值和配置编号均可随版本或设备有差异。
- [社区距离测试](https://www.reddit.com/r/CompetitiveApex/comments/s8d0bp)用于设定初值。气泡由靶子身形、姿势、距离、瞄具、输入和双方相对运动共同决定。狙击类 6×、4–8×、4–10×、6–10× 在完全开镜后停用目标补偿。高倍许可可影响过渡段。2–4× 属普通镜。没有摇杆输入时不驱动跟随。摇杆和键盘同时使用时暂时停用。
- 姿态、动画、命中区域、追枪缓和、振动和动作时序均由训练器独立实现。想贴近个人习惯，先确认曲线、分镜和视野，再用同一地标测腰射和各镜满杆转速。一次只改一个参数，保留对照方案。

## 逐枪参考

速度以米每秒计，弓取满弓。重力列为无量纲系数，弓另采用分段模型。基础弹量为初始容量或热容量。备用练习模式与基础模式共用部分参数，表内链接指向最接近的公开条目。莫桑比克单持和 RE-45 全自动仅作为练习变体。

| 武器及模式 | 动作 | 弹速 | 重力 | 基础容量 | 后坐 |
| --- | --- | ---: | ---: | ---: | --- |
| [R-99 冲锋枪](https://apex-legends.ttkdb.com/en/weapons/r-99) | 全自动 | 482.6 | 1.2 | 18 | 趋势拟合 |
| [R-301 卡宾枪](https://apex-legends.ttkdb.com/en/weapons/r-301) | 全自动 | 736.6 | 1.3 | 21 | 趋势拟合 |
| [R-301 卡宾枪 · 单发](https://apex-legends.ttkdb.com/en/weapons/r-301) | 单发 | 736.6 | 1.3 | 21 | 趋势拟合 |
| [和平捍卫者](https://apex-legends.ttkdb.com/en/weapons/peacekeeper) | 单发 | 508.0 | 1 | 5 | 参数估算 |
| [辅助手枪](https://apex-legends.ttkdb.com/en/weapons/wingman) | 单发 | 457.2 | 1.2 | 5 | 参数估算 |
| [辅助手枪 · 双持](https://apex-legends.ttkdb.com/en/weapons/wingman-akimbo) | 2 连发 | 457.2 | 1.2 | 10 | 参数估算 |
| [VK-47 平行步枪](https://apex-legends.ttkdb.com/en/weapons/flatline) | 全自动 | 609.6 | 1.3 | 19 | 趋势拟合 |
| [VK-47 平行步枪 · 单发](https://apex-legends.ttkdb.com/en/weapons/flatline) | 单发 | 609.6 | 1.3 | 19 | 趋势拟合 |
| [哈沃克步枪](https://apex-legends.ttkdb.com/en/weapons/havoc) | 预热 | 774.7 | 1.15 | 18 | 趋势拟合 |
| [赫姆洛克](https://apex-legends.ttkdb.com/en/weapons/hemlok) | 3 连发 | 698.5 | 1.3 | 21 | 趋势拟合 |
| [赫姆洛克 · 单发](https://apex-legends.ttkdb.com/en/weapons/hemlok) | 单发 | 698.5 | 1.3 | 21 | 趋势拟合 |
| [复仇女神](https://apex-legends.ttkdb.com/en/weapons/nemesis) | 4 连发 | 787.4 | 1.15 | 16 | 参数估算 |
| [转换者](https://apex-legends.ttkdb.com/en/weapons/alternator) | 全自动 | 482.6 | 1.2 | 18 | 趋势拟合 |
| [转换者 · 双管](https://apex-legends.ttkdb.com/en/weapons/alternator-dual) | 双管 | 482.6 | 1.2 | 18 | 趋势拟合 |
| [C.A.R. 冲锋枪](https://apex-legends.ttkdb.com/en/weapons/car) | 全自动 | 457.2 | 1.15 | 20 | 趋势拟合 |
| [猎兽冲锋枪](https://apex-legends.ttkdb.com/en/weapons/prowler) | 5 连发 | 457.2 | 1.2 | 20 | 趋势拟合 |
| [电能冲锋枪](https://apex-legends.ttkdb.com/en/weapons/volt) | 全自动 | 508.0 | 1.05 | 20 | 趋势拟合 |
| [专注轻机枪](https://apex-legends.ttkdb.com/en/weapons/devotion) | 渐速 | 850.9 | 1.4 | 36 | 趋势拟合 |
| [L-STAR 能量机枪](https://apex-legends.ttkdb.com/en/weapons/l-star) | 过热 | 609.6 | 0.5 | 22 | 趋势拟合 |
| [M600 喷火](https://apex-legends.ttkdb.com/en/weapons/spitfire) | 全自动 | 698.5 | 1.4 | 35 | 趋势拟合 |
| [暴走轻机枪](https://apex-legends.ttkdb.com/en/weapons/rampage) | 全自动 | 673.1 | 1.4 | 28 | 趋势拟合 |
| [暴走轻机枪 · 充能](https://apex-legends.ttkdb.com/en/weapons/rampage-energized) | 全自动 | 673.1 | 1.4 | 28 | 趋势拟合 |
| [G7 侦察枪](https://apex-legends.ttkdb.com/en/weapons/g7-scout) | 单发 | 736.6 | 1.4 | 10 | 趋势拟合 |
| [三重式狙击枪](https://apex-legends.ttkdb.com/en/weapons/triple-take) | 单发 | 787.4 | 1.4 | 6 | 参数估算 |
| [30-30 连发枪](https://apex-legends.ttkdb.com/en/weapons/30-30-repeater) | 单发 | 711.2 | 1.4 | 6 | 趋势拟合 |
| [波塞克 2.0](https://apex-legends.ttkdb.com/en/weapons/bocek-max) | 蓄力松开 | 711.2 | 1.5 | 1 | 参数估算 |
| [波塞克 2.0 · 爆炸箭](https://apex-legends.ttkdb.com/en/weapons/bocek-energized) | 蓄力松开 | 711.2 | 1.5 | 1 | 参数估算 |
| [长弓精确步枪](https://apex-legends.ttkdb.com/en/weapons/longbow-dmr) | 单发 | 787.4 | 1.3 | 6 | 参数估算 |
| [哨兵狙击步枪](https://apex-legends.ttkdb.com/en/weapons/sentinel) | 单发 | 787.4 | 1.4 | 4 | 参数估算 |
| [哨兵狙击步枪 · 充能](https://apex-legends.ttkdb.com/en/weapons/sentinel-energized) | 单发 | 787.4 | 1.4 | 4 | 参数估算 |
| [充能步枪](https://apex-legends.ttkdb.com/en/weapons/charge-rifle) | 蓄能击发 | 863.6 | 1.15 | 6 | 参数估算 |
| [充能步枪 · 连射](https://apex-legends.ttkdb.com/en/weapons/charge-rifle-selectfire) | 蓄能击发 | 863.6 | 1.15 | 6 | 参数估算 |
| [克雷贝尔 .50](https://apex-legends.ttkdb.com/en/weapons/kraber) | 单发 | 749.3 | 1.4 | 4 | 参数估算 |
| [EVA-8 自动霰弹枪](https://apex-legends.ttkdb.com/en/weapons/eva-8) | 全自动 | 406.4 | 1 | 8 | 参数估算 |
| [敖犬霰弹枪](https://apex-legends.ttkdb.com/en/weapons/mastiff) | 单发 | 406.4 | 1 | 5 | 参数估算 |
| [莫桑比克 · 双持](https://apex-legends.ttkdb.com/en/weapons/mozambique-akimbo) | 双持 | 254.0 | 1 | 10 | 参数估算 |
| [莫桑比克 · 单持练习](https://apex-legends.ttkdb.com/en/weapons/mozambique-akimbo) | 全自动 | 254.0 | 1 | 5 | 参数估算 |
| [P2020 手枪](https://apex-legends.ttkdb.com/en/weapons/p2020) | 单发 | 469.9 | 1 | 9 | 参数估算 |
| [P2020 手枪 · 双持](https://apex-legends.ttkdb.com/en/weapons/p2020-akimbo) | 双持 | 469.9 | 1 | 18 | 参数估算 |
| [RE-45 连发枪](https://apex-legends.ttkdb.com/en/weapons/re-45-burst) | 3 连发 | 558.8 | 1.05 | 15 | 趋势拟合 |
| [RE-45 连发枪 · 全自动练习](https://apex-legends.ttkdb.com/en/weapons/re-45) | 全自动 | 495.3 | 1 | 20 | 趋势拟合 |

## 模型与限制

- `catalog.js` 保存版本快照，`armory.js` 补足模式和配件差异，`simulation.js` 计算真实经过的训练时间、动作与弹丸运动。参考速度以每单位 0.0254 米换算。平射飞行时间约为距离除以初速，下坠约为 `0.5 × 19.05 × 重力系数 × 秒数²`。19.05 m/s² 是本项目的基准假设。远距命中还受枪口方向、飞行中靶子移动和姿态改变影响。
- 参照[社区弓速测量](https://www.reddit.com/r/apexlegends/comments/n8qwxm)与公开满弓数据，弓从弱拉 254 到满弓 711.2 m/s 插值。满弓约 0.1 和 0.2 秒换重力段，弱拉分段为估算。爆炸箭只计直击。30-30 用约 0.685 秒射击间隔。双持、双管、连发、热量、散布与装填为独立近似，实际平衡改动可能与表中有差异。
- 16 件基础武器的中心走势按公开参考路径，以低维分段线性基拟合角度变化，联合约束累计位移、局部方向与末端偏移。其余 13 件使用基础反冲、波动范围、射击动作及独立参数估算。循环、随机偏差、缓和、回正、霰弹分布和配件效果均为模拟。弹着图不代表每一枪的实际落点。
- 截图校准按原画幅、当前视野和瞄具把相邻弹孔反投影为角度增量，只替换已描点的部分。每段每轴不超过 15 度。按模式分开保存，缺失后段回到内置参数。校准段保留原始配件对个人样本的影响，避免再次套用稳定器。单次数据包含散布、顺序与手部误差。建议使用同配置多次复核。

## 2.5 设置、瞄具与音频依据

- 设置名称和顺序参考使用者提供的六张控制器截图。可用操作范围另参见 [EA 手柄设置](https://help.ea.com/en/articles/apex-legends/pc-and-controller-settings/)与[目标补偿说明](https://help.ea.com/zh/articles/apex-legends/aim-assist/)。普通与高级分镜分开保存。高级倍率在普通模式下的传递效果沿用下文的训练假设。右侧说明、电平、指针与实测转速为本地训练功能。
- 对照一段 2560 × 1440、60 帧、横向拉伸的用户靶场实录。还原到 4∶3 参考画幅后，按静止帧估计开放 1 倍镜的腰射双柱中心约在屏宽 66.5%、屏高 52.8%，双柱间距约为屏宽 7.8%，开镜后约为 12.8%。回归检查使用容差，手臂摆动、后坐和个人显示会改变画面。机位、机匣、镜架和护具用程序构建，瞄具画面与碰撞计算分开。
- 录像里的哈沃克弹量从连续 18 次变化拟合到约 87.65 毫秒间隔。[社区数据表](https://apexlegends.wiki.gg/wiki/HAVOC_Rifle)与 [Fyba](https://www.fyba.app/apex/weapons/havoc-rifle)给出 672 RPM，即约 89.29 毫秒。差异小于单帧，不足以据此改变标称射速。混合录音开枪窗口约 −19.2 dBFS，前一背景窗口约 −27.3 dBFS。它们只用于相对响度核对，不用于还原或分发原声。录像无法推断每支枪的绝对响度、手柄输出全过程或官方补偿公式。
- [EA 音频说明](https://www.ea.com/games/apex-legends/apex-legends/news/showdown-audio-update)提到混音选择、脚步优先级和动态让位。训练器采用自己的参数。手动开启训练音效并选择专注模式后，近处目标落脚后约 104 毫秒内将本机枪声音量系数调到 0.79，自身移动调到 0.64，然后平滑恢复。其他混音和目标脚步静音时停用。脚步方向用目标相对镜头的左右位置估计，不做房间声学和耳廓建模。
- `foley.js` 收录 62 个声音片段，采用每秒 48000 样本的单声道对数压扩编码。每把武器有单独的开火声，另有 33 个交互、运动、机件、命中和界面反馈。使用三份原创合成音效素材、独立合成层与以下 33 份 CC0 样本混音。仅在播放时解码，最多同时保留 24 个声部。离开音频设置即断开双声道分析支路。没有语音、背景音乐、实录素材或游戏资源。
- `surface.js` 内含六份 [Poly Haven CC0](https://polyhaven.com/license) 数据的离线 WebP 版本。材质宽度为 512，天空宽度为 2048。用于材料粗糙度、地面明暗、山岩细节和环境反光。没有外部运行时请求。

### 素材校验

以下校验值对应下载的原始 CC0 文件。转换后文件的校验值单独列在表尾。公开音效索引和署名见 [Open Game SFX Index](https://github.com/Mcamento8/open-game-sfx-index/blob/main/ATTRIBUTION.md)。Kenney 的 [Sci-Fi Sounds](https://kenney.nl/assets/sci-fi-sounds)、[Impact Sounds](https://kenney.nl/assets/impact-sounds) 和 [Interface Sounds](https://kenney.nl/assets/interface-sounds)，以及 Ogrebane 的 [Battle Sound Effects](https://opengameart.org/content/battle-sound-effects) 使用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。

| 资料 | SHA-256 |
|---|---|
| [metal_plate_02](https://polyhaven.com/a/metal_plate_02) · [下载输入](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate_02/metal_plate_02_rough_1k.jpg) | `73a6bd6393f6de7be42058584c2d382f2a3e9148ceabc2d02e748e2c860e74d1` |
| [concrete_floor_02](https://polyhaven.com/a/concrete_floor_02) · [下载输入](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_02/concrete_floor_02_diff_1k.jpg) | `6db84a6d87dc50508b9d134d6fbd2b7e876b8081a5f43a118a249ca18de73af5` |
| [rocky_terrain_02](https://polyhaven.com/a/rocky_terrain_02) · [下载输入](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rocky_terrain_02/rocky_terrain_02_nor_gl_1k.jpg) | `f4f9d9671c660f4e509e96d5da3091887dfd557e1353e313fa2d1dc789499ffd` |
| [kloofendal_48d_partly_cloudy_puresky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) · [下载输入](https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/kloofendal_48d_partly_cloudy_puresky_2k.hdr) | `5244534e9cf5b606f2ff513aa00ddb161b0a4826ffd88a0d3bd03ac29247d198` |
| `audio/sci-fi-sounds/explosionCrunch_000.ogg` | `4b597d658d0ae101f0a030fbeea5fc3a4292ab85f017470a8254a8e7959cbd69` |
| `audio/sci-fi-sounds/explosionCrunch_001.ogg` | `fdd04d6f0032d4d57c134ad37f3587d2d00e58c9572715275bd8cf4f43593576` |
| `audio/sci-fi-sounds/laserLarge_000.ogg` | `a56d95794cd732d6c2d66ce488c14cf557fe526c282897c9a77675c2bd9b77e6` |
| `audio/sci-fi-sounds/laserLarge_001.ogg` | `e678aca631495b7dfef4ac625f0349875ccac81a60f538d530e072241af3e4bd` |
| `audio/sci-fi-sounds/lowFrequency_explosion_000.ogg` | `3cb48d86dab63140cfb9aaeea4d4a6846abaca5831d157d8adbec0490da26343` |
| `audio/sci-fi-sounds/impactMetal_000.ogg` | `956c6612a256aa1a67a2327fffe2454f6b1d82e4c1c2be28fd66916335d5b1d6` |
| `audio/sci-fi-sounds/thrusterFire_000.ogg` | `0fdc474d93f209debf1fc4ea77765a669dcb7676db31b4d8a0a509685bccf374` |
| `audio/impact-sounds/footstep_concrete_000.ogg` | `d7267e183067757c92c169de2a379abea592cfca6b39bb2e8feea15221ad79fe` |
| `audio/impact-sounds/footstep_concrete_001.ogg` | `507a75eb19b897087855a3be3cf11a12d7fa37d143ad535eeebe0b8031c7325d` |
| `audio/impact-sounds/footstep_concrete_002.ogg` | `b21fa546d74941196b25da8a20b7010abd8c05c4fcf93545d1f344e66a664e13` |
| `audio/impact-sounds/footstep_concrete_003.ogg` | `8b513c2f0316324060b9174b8f28df6c2147418c506e6a53b77f18e149a5547b` |
| `audio/impact-sounds/footstep_carpet_000.ogg` | `b9524658b52a99a20590f8feefc103088637fd13ea8ec35811aee785e1f2f330` |
| `audio/impact-sounds/footstep_carpet_001.ogg` | `9af3c3f76705107339e72036e4053bdca3eaa50ad31c8c929f42ce8d40e5d781` |
| `audio/impact-sounds/impactMetal_light_000.ogg` | `33b5e6e37c6e9d54e07bf5a89b12c76e879f40c1ea83cdd82714df1d6f9fec6d` |
| `audio/impact-sounds/impactMetal_light_001.ogg` | `fba69c467ddd85da7b1d82e259f936b876d9ba6a3d6f1b24bdd10468e46bfe08` |
| `audio/impact-sounds/impactMetal_light_002.ogg` | `25a96f90a9a1f88a531e824e126f0519504625e5635e65a72e4f31611428db29` |
| `audio/impact-sounds/impactMetal_medium_000.ogg` | `a96f879fec0864a8938e0c745b6996a6c5679c16a234ce31a01cc995e8401003` |
| `audio/impact-sounds/impactMetal_medium_001.ogg` | `e8a9eaba7c4d27422e4eeb3e6c7100d5d7dc0f83e005efc98c960adcc5265337` |
| `audio/impact-sounds/impactPlate_light_000.ogg` | `6e797cf8a5bfc52d7ed5eb47c227974c1cf2a674954fec5b539cea7d62c7282c` |
| `audio/impact-sounds/impactPunch_heavy_000.ogg` | `b33a8f14068aec24ec69ba85e5e87fdc41228975f6a1a3e44a6e7d6fc3d9f8d8` |
| `audio/impact-sounds/impactPunch_heavy_001.ogg` | `f92f5cb6ba4ff2766497292ffd90865654317eeca976f5652e0708dbdcdc0dd9` |
| `audio/impact-sounds/impactGlass_medium_000.ogg` | `9252d50bfb85edb17d6073c4a7806e10cdb9de56d3dbfc93a4b9727146d2df6d` |
| `audio/impact-sounds/impactGlass_light_000.ogg` | `d750cf88097d0c3e69920e6e14496e1444e1a9da01aa4cca8f5ec8cb44c57b4f` |
| `audio/impact-sounds/impactSoft_medium_000.ogg` | `7d3ba0bb5e60a11b5d3e558c141303dcf494256675fbf753c0d252d2cf0481e3` |
| `audio/impact-sounds/impactSoft_medium_001.ogg` | `7642a4fd43e547afe4f7adfadb3dabb681c0ff512f52c1674bae30a726841faf` |
| `audio/impact-sounds/impactGeneric_light_000.ogg` | `f0e982611e97512fee5f777986b67e8b435434b601f94992ec044f7e89fb5acb` |
| `audio/impact-sounds/impactGeneric_light_001.ogg` | `c3cd1c073d186ae8fa35788ba94de581f1826e7427a7bb26490b2695fac18efa` |
| `audio/interface-sounds/click_001.ogg` | `ccfb7fa0cccdd9faec0eb16033c732b1e308d139d80f799161495d58f7adcdb9` |
| `audio/interface-sounds/toggle_001.ogg` | `ca1d2dde5f0b286abac4f070e23edab8f30927c8a533665cdf2ac6492a415e49` |
| `audio/interface-sounds/select_001.ogg` | `aec0c31ea934a35936ae0d2ab8fac8123c93aa5647f935853a58dbaf90278b7a` |
| `audio/interface-sounds/scroll_001.ogg` | `320c6aafb2c7a503eae508dc443b72d7f7c0a317bfd16813157ed400cd04cf16` |
| `audio/oga-battle/battle_sound_effects/Bow.wav` | `0dc8cf132cf583563936ac3a4d776e196210d5f6703b4ebdd7c68e8f35b9f3e3` |
| `audio/oga-battle/battle_sound_effects/swish_2.wav` | `690725fd44a99a4abd32d59c0efe8e28486afb564d3f5710cca75a2c786cf0f1` |
| 本版打包 `surface.js` | `1f3c2b15c3ec4626f567c0a37a2bb45c30ce387f6810af261ad6cac10221341a` |
| 本版打包 `foley.js` | `eca1fe906fd4521045dfcb232efa286bf9279a395a958a030575ff8ad5d82f41` |

## 美术和代码许可

- 训练人体使用 Quaternius 的 [Universal Base Characters](https://quaternius.com/packs/universalbasecharacters) 免费 Standard 版中两份基础几何，作者标明 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。从 [CanvasPro 的同名素材目录](https://github.com/olccamy/CanvasPro/tree/master/assets/characters/quaternius/universal-base)核对 glTF 与二进制文件，仅取几何和骨骼。`figure.js` 合并手指等关节，量化顶点、法线、权重和索引。训练服、护甲、遮面头盔、动作、命中胶囊、武器外形和场地在训练器中制作。未引入游戏角色、模型、材质或语音。
- 用于复核的 Git blob 标识如下。女性基模 glTF 为 `804aa3d3bbbd1977d31ec25c7dbf9a00705be49d`，bin 为 `6e6507c85a4993e97d31f187b4d0715af300400d`。男性基模 glTF 为 `7e4b5b57dca66cced9127b25a6f111a0919da00a`，bin 为 `54309de6c6ccad823a8ced11056f4013b197b1c6`。
- [Three.js r180](https://github.com/mrdoob/three.js/tree/r180) 的两个模块按 [MIT 许可](THREE-LICENSE.txt)分发。WebView2 适用随包附带的 Microsoft 许可。Apex Legends 及武器名称用于说明对照关系。脉场为独立训练工具，与 EA、Respawn 及上述资料站无隶属关系。
