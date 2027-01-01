# 脉场 2.13.0 的数据与素材

资料核对至 2027 年 1 月 1 日（北京时间）。数值随版本固定，平衡调整以游戏公告和实际靶场为准。练习不需要联网。

## 2.13.0　交叉选靶与换向复盘

- 录像测量优先从同一个 [VideoFrame](https://developer.mozilla.org/en-US/docs/Web/API/VideoFrame/VideoFrame) 读取画面与微秒时间戳，逐帧释放。播放回调提供的时间和实际画面有时相差一帧。播放器不支持、时间戳无效或偏差超过 100 毫秒时，本次测量改用 0.35 倍速取样。测量结果仍须通过稳定性检查并由用户确认。
- 仅处理训练场本地靶。命中时取准心射线先碰到的身体或圆靶，按实际交点的距离排序。准心没碰到实体时，三区模型优先选处于有效蓝区的目标。同一时间只计算一个目标的补偿。前方遮挡时，转火课程不会把后方目标记作已跟住。这个选择规则用于保持训练判定一致。未获得原游戏的多目标优先级或遮挡权重。
- 在 23,280 个专门安排交叉的合成画面中，有 14,126 个准心命中、3,645 个同时命中多个目标。以逐个测试全部碰撞体取第一次相交为基准，选到后排的次数从 3,312 降至 0，漏判从 626 降至 0。另一组 96,000 个带随机朝向、俯仰、蹲姿、圆靶或高差的画面中，47,799 个命中、12,627 个重叠命中，首个交点的选择与基准一致。两组共用相同的碰撞体，不能验证模型与原游戏的几何差异。
- 换向前后各采 300 毫秒，以 120 Hz 保存经过校准和死区处理、响应曲线之前的水平杆量。连续 5 点确认方向或在靶。起杆时间保留阈值跨越时的物理步位置。每侧预留约 42 毫秒用于确认，计时范围约 ±258 毫秒。早晚提示分界为 ±40 毫秒，仅作训练分档。每轮两段数组共 4,320 字节，静止靶和其他课程不分配。没有按键历史、设备编号或录像。判定只供复盘，不能改变后续转速。
- 用 30 至 360 Hz 的 9 种固定步频及一组不等步长输入，覆盖 7 个距离与速度组合、7 档已知反打时差，共 490 轮、5,110 次换向。模拟输入在每帧开始更新。时差绝对误差中位数 4 毫秒，第 95 百分位 19 毫秒，最大 33 毫秒。该值包含帧间等待，未测手柄、显示器或人类反应延迟。以上数字仅适用于离线合成样本。

## 2.12.0　方向补偿与定速横移

- [社区演示](https://www.bilibili.com/video/BV1zaZFBCEcg/)给出标准档、ALC 与绕靶差异。[EA 的说明](https://help.ea.com/en/articles/apex-legends/aim-assist/)可核对开关与靶场使用方式。以下是训练器里的可调近似。未获得原游戏内部的区域半径、响应曲线或同帧摇杆输入。
- 在 640 × 360、30 帧/秒的演示画面上，从 01:32、01:35、01:54、02:00 起各取 3 秒，按红色躯干估计水平中心，保留 90、75、87、88 帧。相对画面中线的像素偏移中位数分别为 −0.5、−2.0、+38.0、+33.5。若水平焦距取 190 至 220 像素，后两组用 atan(偏移 / 焦距) 换算约为 9.80–11.31° 和 8.66–10.00°。遮挡、颜色阈值、压缩与视野都会影响估算。
- 仅「录像对照」的 ALC 50/50 在假设 5.36 米半径、5.36 米/秒时，将腰射内圈横向宽度设为 230%。该组双向多帧率绕靶的偏移中位数约为 9.88°。这是按同一段素材拟合的结果，不能视作独立精度测试。常规 ALC 腰射仍是 100%，可调 75% 至 260%。黄区至少包住内圈的 1.15 倍。蓝区和垂直半径不变。完全开镜时回到 100%。不分发录像或截帧。
- 蓝区、内圈减速仍可由移动杆或视角杆触发。黄区的手动输入门槛只取视角杆校正、死区与外部阈值处理后的行程。3% 及以下无增益，3% 至 6% 平滑增加。水平取切向相对速度，垂直取靶心与视点的相对升降速度。只沿准心向内推杆的轴施加增益。静止时向内推杆有基础响应，松杆时没有主动跟随。
- PC 三区预设下，位置权重和杆量足够时，各轴上限为 0.30 × [0.60 + 0.40 t²(3−2t)]。t 为该轴速度与标定满效速度之比，限制在 0 至 1。默认 0、1.35、2.7 米/秒对应 0.18、0.24、0.30。先乘该轴手动基础转速，再一起减速。0.60 为静止基线假设。该规则替代下方 2.3 的参考转速换算，2.2 跟随对照另算。
- 4,800 个同输入合成样本，覆盖两种模式、双向、腰射和开镜、12 档相对速度、5 种距离和 10 种杆量。黄区内、减速区外的测试点中，实加水平转速超过基础转速 30% 的样本由 1,342 降至 0。另核对 2,800 个未满速样本，改变垂直速度不会填满水平增益。这些是模型内部约束检查。
- 靶子蹲起时，使用同一时刻的身体高度、准心与目标中心计算减速。移动经过内圈边缘时才额外细分。复测 2,400 组双杆动作，每组以相同算法每秒 7,200 步的结果为参照，改变高度取样与内圈细分后，最大终点角偏差由 0.03836° 降到 0.00494° 以下。此组用于选取细分参数，测的是帧率一致性。
- 定速试跟的中段保持匀速，两端按连续速度掉头。过线角速度为速度 / 距离 × 180 / π。角速度和减速区方向只取相对运动，不把镜头转速计入。每轮 12 秒，在靶按转向后的射线与人形靶求交计时，减速按实际生效时间统计。试跟不计入课程或个人纪录。

## 2.11.0　开镜过渡与收杆时机

- 开镜和退镜过程中，按各次角度计算的中点取目标距离与开镜进度。过渡范围扫过目标时增密采样。当前画面的距离提示仍用该时刻的目标位置。没有修改补偿强度、满效速度、三区尺寸和手柄轮询频率。
- 以各版自身 12,000 Hz 结果作为参考。对 1×、2×、3×、4×、6×、8×、10× 七种倍率，在 20、40、65、80、120、200 米进行左右两向、短开镜、退镜、持续开镜、横移切换四类测试。刷新节奏为 30、50、59.94、75、120、144、165、240、360 Hz 和一组不等间隔。共 3,360 组，准星相对靶心的终点角度偏差均值从 0.00344° 降到 0.00016°。这些数值仅描述步长导致的偏差。
- 收杆时机用空场试转的速度积分求出进入、到达和离开目标范围的时间。容差为 0.30° 和转角 5% 中的较大值。早松、晚松各 20 毫秒是便于比较的训练刻度，不代表设备延迟。测算不包含实物手柄回程、屏幕刷新和游戏内的目标补偿。
- 同步预览使用同一把枪和瞄具，保持已有的个人微调。两行依次计算只改变视野、再应用全部可读参数的结果。手感与游戏内部实现仍有差异，原生靶场用于核对实测。

## 2.10.0　双杆跟枪、急停复盘与回中检测

- 双杆轨迹按视角旋转和开镜进度在每个逻辑步内积分。近距离按玩家与靶子的相对方位和速度估计经过各补偿区的时间。补偿系数、区域形状和满效阈值仍是本训练器的近似参数。换弹、切枪、近战占用的时段不推进开镜。
- 复盘从第一次明显输入开始采样，保留松杆与回中后 100 毫秒两个时间点。每杆限长，长推杆时抽稀图形，计分使用原始计算结果。观察有无反向输入时，结合回中检测判断。
- 回中检测和校准只使用前台控制器读数。参考 [Microsoft XInput](https://learn.microsoft.com/en-us/windows/win32/xinput/getting-started-with-xinput) 和 [Gamepad API](https://www.w3.org/TR/gamepad/)。原生输入检查帧间样本和计时连续性。浏览器手柄接口只能看到页面实际读取的帧。采样间隔不能用来推断手柄硬件轮询率。
- 四向检测以本次静置均值为基准。沿指定方向至少推到 70%，连续保持 60 毫秒。回程降至 10% 以内或越过中心时开始计时，记录随后 100 毫秒内的最大反向行程。间隔超过 80 毫秒、缓存覆盖或观测不足时重测。以上均为工具的检测规则。
- 同一种子、相同摇杆序列，组合 4 套设置、4 个距离、2 条路线、左右两向、腰射与开镜，分别按 30、59.94、120、144、165、240、360 Hz 及一组不等间隔运行。1,024 个结果分别与各版自身 4,000 Hz 数值参考对照。靶心相对准星的终点角度偏差均值由 0.02505° 降至 0.00063°。该检查只衡量模拟步长造成的误差。没有测量游戏内的实际角速度、手柄延迟或硬件精度。

## 2.9.0　摇杆行程、变倍和移动靶

- 输入处理参考 [Microsoft XInput 文档](https://learn.microsoft.com/en-us/windows/win32/xinput/getting-started-with-xinput)和 [Hypersect 摇杆外圈测试](https://blog.hypersect.com/interpreting-analog-sticks/)。以中心校正后的物理行程为准，保留前 50% 输入，外半圈按方向平滑补足。可选实测外圈采用 16 个方向，每个方向须至少两次经过，中间需到过对侧，两次峰值之差不超过 5.5 个百分点。低于 78% 的输入不作为外圈样本。这些界限属于本训练器的设计。
- 合成中心偏移取 0%、1%、2.5%、5%、7.5%、10%、15%。4 档腰射、线性、无视野死角、无目标和额外微调。向右偏移 2.5% 时，原校正后右满杆约 238.78°/秒，修正后左右均为 460°/秒。此为输入回放，没有测量玩家的实体手柄。
- 每个计算步分别保留可见镜头的终点倍率和输入积分的中间倍率。细分开镜起速时刻。反复换倍时从当前镜头位置继续。连贯变倍、急反向变倍和开镜起速三项各跑 352 组。以相同设置的高频模拟为参照，急反向变倍最大转角偏差低于 0.001°。
- 仅在离线人形靶附近细分转角和补偿区相交的时间。保留原有手柄输入门槛、蓝区、向内加速及标准和高级视角的减速范围。固定站立靶、9 档距离、4 种推杆和瞄准组合、左右两侧、30 至 360 Hz 的 11 种节奏共 792 组。与每秒 12,000 步的同模型回放比较，平均绝对转角偏差约由 0.0377° 降至 0.0012°。这些数值只衡量离线模拟的时间步长误差，不表示与游戏的匹配率。
- 角色横移与普通靶的加速过程按时间积分。各条靶道独立使用随机序列，后坐与散布独立消耗射击序列。固定种子和靶型时，开火次数不会改变存活靶的下一次变向。击破和重生依然会改变场面。
- 定角急停仅以杆量门槛划分测量区间。回到 3.5% 以下持续 120 毫秒准备下一次，达到 5% 起计。回到 3.5% 以下后再观察 100 毫秒，以末端水平角度计分。全程保留实际杆量。仅展示当组结果，不额外记录或上传杆量时序。

## 2.8.0　转向、分镜与输入计时

- 标准档的基础速度、额外转速、启动延迟和加速时长参考[社区档位表与加速曲线](https://www.reddit.com/r/CompetitiveApex/comments/wvr1w8/values_for_standard_sensitivities_from_vpk_files/)。标准档以三段折线近似额外转速，对每段采样区间积分。4 档腰射水平满杆由 240°/s 在 300 ms 内升至 460°/s。忽略补偿和人工校正，起步到 180° 约需 480 ms，稳定后一圈约 783 ms。两者起算点不同。社区数据不能证明当前版本的内部算法。
- 从本机提供的 60 帧靶场片段读取指南针，选取两次转身中的退镜过程。按水平持续满杆回放，用第一帧作角度原点。4 倍退镜共 29 个读数，累计转角的平均绝对偏差从 5.19° 降到 1.25°。1 倍退镜共 17 个读数，从 5.80° 降到 1.37°。合计 46 点，按点加权为 5.41° 和 1.30°。录像没有同步摇杆读数，取样包含视觉读数误差。这里是两段调校样本的拟合，不代表其他玩家、按法或武器的误差。未将录像、截图和个人路径写入软件或仓库。
- 合成回放涵盖 30 至 360 Hz 的九种显示节奏、2 和 4 ms 两种轮询间隔、固定和抖动帧长、六个起点，以及短推、反向、正弦扫动和连续小幅反打。参考值为真实采样间隔内保持上一读数的角度积分。864 组水平输入的最终角度平均绝对偏差从 0.325° 降到 0.006°，最大偏差从 3.420° 降到 0.185°。这组数据描述训练器内部时序，不能换算成主机输入延迟或游戏匹配度。
- 空场测量的起点取有效水平杆量首次达到 5% 的采样，回到 3.5% 内持续 45 ms 完成一次。记录用时不含最后的回中等待。垂直分量超过 20%、明显反向或镜头变倍时放弃本次落点。门槛只用于读数，零死区时的小幅输入仍然转动视角。
- 仅识别已列入白名单的本机数字设置。次级 ADS 档位的 -1 沿用基础档。普通分镜与高级分镜可分别开关，倍率按千分位存储。显示表的起转数据按稳定镜头、瞬间推满、无目标补偿计算。实际手柄从中心推到边缘的时间会反映在实测中。
- 运行 `node --test ./trainer/verify.mjs` 可复核分段积分、不同帧率下的实际转身、扳机连按、断连和本机设置合并。所有训练和测试都在本机进行。程序不向外发送控制器输入。

## 2.7.1 模型检视与命中区

- 检视页使用训练器的实时模型。斜侧、左、右、上、前、后六个视角为正交投影。第一人称使用透视投影，按当前配置显示腰射与瞄准。外观自动取景，不能据图比较武器实际尺寸。
- `anatomy.js` 的 26 个关节点和 19 个胶囊体同时供命中测试与检视页使用。四套外观共用判定。头部为橙色，躯干与手臂为青色，腿部为蓝紫色。检视图不含弹丸半径、散布和运动外推，仅代表训练器的判定范围。
- 用提供的靶场录像核对 R-99 的后盖与 1 倍瞄准窗、哈沃克机瞄及弹药窗的高度、2–4 倍镜的框径和长弓上导轨的走向。镜框以 4∶3 拉伸后的画面为参考。未拍到的部分自行设计。取景变化不参与右摇杆转速、弹道和目标补偿计算。
- [多角度图册](https://github.com/mom828015-commits/droplog/tree/v5.4.20/docs/atlas)由本地训练模型渲染，检视功能离线可用。图册不含原始录像、第三方图片、游戏文件或账号资料。
- 对照资料可查看 [Ryan Lastimosa 的 R-99](https://brockhaurd.artstation.com/projects/1nX1wX)、[Dallas Doan 的作品展示](https://dallasdoan.artstation.com/projects/xJ4n4W)、[Mirco Bürger 的哈沃克](https://mircobrg.artstation.com/projects/GXWkV4)、[Stevo Chang 的长弓概念稿](https://stevochang.artstation.com/projects/oAPw9L)和[靶场设计展示](https://www.artstation.com/artwork/Xgdx9L)。这些作品各有版本和造型差异，只作参考链接。
- 关节动作、机体布局和动态持枪的参考资料包括 [Quaternius 的动作库](https://quaternius.com/packs/universalanimationlibrary.html)、[Atlas 机器人](https://bostondynamics.com/products/atlas)、[程序化第一人称动作](https://www.devunallocated.com/projects/project-killhouse/procedural-weapon-animations)。未打包上述作品的网格、贴图、绑定和动画文件。

## 2.7 射击校验的数据口径

本轮计算采用离线训练单位，未把网络资料换算成与当前客户端的相似率。原生手感请在游戏靶场核对。靶场录像由玩家在退出游戏后手动选择，程序不在游戏内自动量取弹着或发送摇杆输入。

### 后坐和回正

- 逐一核对 [TTKDB 数值口径](https://apex-legends.ttkdb.com/en/sources)和下方的单枪页面。19 个页面提供去掉起点的 508 个路径点。其中暴走强化与普通模式同形，扣除这 27 个重复点后，留下 18 条不同路径、481 个点，覆盖 16 件基础武器及两个变体。网站坐标用于比较相对走势。它们不是弹孔照片，也不保证一单位等于一度。
- 对累计路径的二阶差分做加权平滑，首尾增加约束，转为逐发变化并按 0.01 度量化。相同的 481 个参考点上，累计二维偏移的均方根误差由 0.2022 降至 0.0420，单位为参考图坐标。这是拟合样本内的误差。
- 用另一套[靶场采样](https://apexaimtrainer.com/)里 12 种武器的记录再比一次。略去首发原点，以两边较短的序列为限，保留 358 对。每把枪先对参考路径求一次统一比例，新旧模型用同一比例。均方根误差由 0.4502 降至 0.4375。分枪结果见下表。部分样本来自不同版本和配件状态，比例来自同一组数据，不作独立精度认证。
- 复仇女神缺少相同口径的新路径，使用[社区 28.2.1 版统计](https://desiresaregrey.com/misc/apex-weapon-stats/)中的 22 段趋势。参考 [Cipher 设计说明](https://www.ea.com/games/apex-legends/apex-legends/news/31-0-designers-notes)和当前字段，训练中纵向倍率取 1.15，循环起点暂取第 15 发，标记为「跨季估算」。另外 12 件基础武器只按参数和射击方式估算。
- 一段 60 fps 训练录像含 18 次哈沃克扣弹。选出连续、净位移清晰的 14 段纵向上扬，指数上升时间常数约 28 毫秒，逐一剔除重拟为 27.2 至 29.4 毫秒。离线试算只采用时间常数。样本没有同步的摇杆信号，末发后又发生退镜，未把全部位移算作后坐。其他武器的起跳、回正延迟和随机量均为训练估算。
- 首发在当时的瞄点离膛，随后才上扬。反向推杆已抵消的位移不在松开扳机时重复回正。水平转镜缓和取 1.75 至 5.75°/s 的连续过渡，中心约 3.75°/s，依据[社区转镜讨论](https://www.reddit.com/r/apexuniversity/comments/13lgs8u/)作近似。姿态、配件和随机散布仍有影响。设置里的缓和开关独立生效。
- 弹着回看以首发瞄准方向建立竖直靶面，使用每发初始速度、相对位置和重力投影。它不模拟沿途遮挡、触地或实际碰撞体表面。偏转至靶后或超出投影时限的弹丸单独列为未投影。多弹丸保留每颗位置，右侧显示平均值。

| 参考页 | 配对点数 | 上版偏差 | 本版偏差 |
| --- | ---: | ---: | ---: |
| [r-99](https://apex-legends.ttkdb.com/en/weapons/r-99) | 29 | 0.4244 | 0.4101 |
| [r-301](https://apex-legends.ttkdb.com/en/weapons/r-301) | 28 | 0.2111 | 0.1910 |
| [flatline](https://apex-legends.ttkdb.com/en/weapons/flatline) | 28 | 0.3987 | 0.3900 |
| [havoc](https://apex-legends.ttkdb.com/en/weapons/havoc) | 35 | 0.4389 | 0.4259 |
| [alternator](https://apex-legends.ttkdb.com/en/weapons/alternator) | 26 | 0.4928 | 0.4282 |
| [car](https://apex-legends.ttkdb.com/en/weapons/car) | 26 | 0.2988 | 0.2723 |
| [prowler](https://apex-legends.ttkdb.com/en/weapons/prowler) | 34 | 0.6311 | 0.6320 |
| [volt](https://apex-legends.ttkdb.com/en/weapons/volt) | 25 | 0.5135 | 0.5075 |
| [devotion](https://apex-legends.ttkdb.com/en/weapons/devotion) | 44 | 0.5572 | 0.5518 |
| [l-star](https://apex-legends.ttkdb.com/en/weapons/l-star) | 26 | 0.5929 | 0.5934 |
| [spitfire](https://apex-legends.ttkdb.com/en/weapons/spitfire) | 30 | 0.1523 | 0.1104 |
| [rampage](https://apex-legends.ttkdb.com/en/weapons/rampage) | 27 | 0.3123 | 0.2965 |

### 速度与阻力

初速以每单位 0.0254 米换算。阻力系数取自[社区统计表](https://desiresaregrey.com/misc/apex-weapon-stats/)，重力基准暂按 19.05 m/s²。自上次统计以来，部分武器射速、模式和弹种已更改。对比时没有把另一份转发同一统计的网址当作第二份样本。

从[50、100 和 150 米计时](https://www.reddit.com/r/apexlegends/comments/mxlftl/)中排除当时的即时命中型充能步枪，留下 60 条平均计时。另一份 [374 米测试](https://www.gtnprn.com/entry/projectile_speed_ranking)有 26 条有限平均速度。两个来源都按伤害出现计时，混有服务器、画面和帧率差。

估算时先按每个距离，用哈沃克、专注、L-STAR、电能、三重、长弓和哨兵这七种当前零阻力参照的「理论飞行时间减观察时间」中位数，消去同组公共偏移。下表只统计阻力字段为 0.0025 和 0.0033、有对应记录且非弓的武器，比较每组扣除公共偏移后的平均绝对时间差。初速取本版目录，样本是早期版本，短距不能解释单发微小差异。

| 距离 | 对照枪数 | 固定速度 | 加入估算阻力 |
| --- | ---: | ---: | ---: |
| 50 m | 12 | 16.5 ms | 16.4 ms |
| 100 m | 12 | 12.3 ms | 9.2 ms |
| 150 m | 12 | 39.4 ms | 14.8 ms |
| 374 m | 14 | 212.8 ms | 15.2 ms |

阻力换算是本次研究的假设。比较过常速、0.35、0.45、0.50 和 0.55 等比例后，取 `k = 0.50 × 系数` 每米。若初速为 `v`，则沿初始射向的飞行时间为 `expm1(k × 距离) / (k × v)`。经过 `t` 秒后，沿初始射向的速度按 `v / (1 + k × v × t)` 衰减，重力造成的垂直偏移另行积分。零阻力按匀速平射计算。弓按拉弦程度和分段重力计算，不另套阻力。这套近似未独立验证 0.001 的霰弹类和极小的充能步枪系数。374 米仅用于外部对照，软件练习上限 200 米。

有多阶段碰撞尺寸的武器按飞行时间插值。最后一个增量时段从上一阶段结束起算，使用游戏单位换算成训练半径。字段语义、随机弹丸形状、实际重力和枪口位置均有不确定性。弹道表按平射计算，不含扣动扳机前的动作、网络延迟、掩体和角色碰撞。

### 补偿与跟踪

- 既有三区的横向和纵向权重改用与画面一致的透视投影。站姿标准靶的胸线与指示椭圆中心相差约 40 厘米。评分仍取胸部，判定向内加速时改取椭圆中心。三种体型、站蹲和五种靶距共 71,739 个画面点与独立投影核对，圈权重偏差超过 0.05 的点从 13,884 降至 0。样本以边界为主，只表示训练器内的几何一致性。
- 三区模型保留手柄输入门槛、无 RC、速度门槛可调和 PC 0.30 的系数设定。数值取自用户提供的对照条件及社区演示。非公开的速度响应、区域形状、等级切换和逐帧更新顺序仍不能从录像单独确定。
- [社区演示](https://www.bilibili.com/video/BV1zaZFBCEcg/)的 ALC 50/50 段，按画面位移估算的偏差约 8.4 至 10.6°。在假设半径 5.36 米、移速 5.36 米/秒的离线绕靶试验中为约 4.1°，标准 1–2 组约 0.05 至 0.13°。原片缺少杆量和精确距离，不能按这一段统一扩大补偿区。
- 两段 R-99 靶场录像在有清晰目标的快速横移窗口里，水平角速中位约 60 和 43°/s。变向对照取 5.36 米/秒，5 米、7 米的过中线角速约为 61.4 和 43.9°/s。两轮路线不随帧数生成。只取右杆输入，提前反推单列。手柄输入覆盖少于 94% 或有效推杆不足 0.6 秒时不显示比较分数。

## 2.6 原生靶场、设备与离线练习

资料核对至 2026 年 12 月 31 日（北京时间）。离线输入模型、录像复盘和原生靶场互相独立。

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
4. 个人校准只在当前设备生效。后坐用「趋势拟合」「跨季估算」「参数估算」「个人描点」四种标签区分。物理和输入测试检查内部一致性，不能验证与在线游戏逐帧相同。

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
- PC 预设以 0.30 为减速及额外加速的系数上限。向内扫过静止靶仍可有基础加速。速度权重从 0.60 起，按平滑曲线升至 1。2.3 至 2.11 的旧算法中，顺向运动时参考角速度在视角杆当前转速的 0.5 到 2 倍之间过渡，逆向时以主动转速为参考。系数表示参考量权重，不能理解成固定增加 30% 角速度。叠加减速时加速量也会衰减。门槛、过渡带宽和速度权重属于训练假设。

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
| [复仇女神](https://apex-legends.ttkdb.com/en/weapons/nemesis) | 4 连发 | 787.4 | 1.15 | 16 | 跨季估算 |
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

- `catalog.js` 保存数值快照，`armory.js` 处理模式、配件和飞行时间，`simulation.js` 根据发射时间和发射方向计算弹丸位置。19.05 m/s² 为训练基准假设。远距命中还受弹道、飞行中目标移动与姿态变化影响。
- 参照[社区弓速测量](https://www.reddit.com/r/apexlegends/comments/n8qwxm)与公开满弓数据，弓从弱拉 254 到满弓 711.2 m/s 插值。满弓约 0.1 和 0.2 秒换重力段，弱拉分段为估算。爆炸箭只计直击。30-30 用约 0.685 秒射击间隔。双持、双管、连发、热量、散布与装填为独立近似，实际平衡改动可能与表中有差异。
- 16 件基础武器参考当前路径，1 件使用跨季估算，12 件采用参数估算。循环、随机偏差、移动缓和、回正、霰弹分布和配件效果均为训练模型。
- 截图校准按原画幅、当前视野和瞄具把相邻弹孔反投影为角度增量，只替换已描点的部分。每段每轴不超过 15 度。按模式分开保存，缺失后段回到内置参数。校准段保留原始配件对个人样本的影响，避免再次套用稳定器。单次数据包含散布、顺序与手部误差。建议使用同配置多次复核。

## 2.7 装填与换枪时间

本表用于离线练习，单位为秒，基准为无枪托、常规状态、两把武器都已捡起且备弹充足。按第 31 赛季 Cipher 的资料整理，TTKDB 页首的版本日期为 2026 年 12 月 9 日。共 29 件武器，包含 12 种额外练习状态。见 [版本说明](https://www.ea.com/games/apex-legends/apex-legends/news/cipher-patch-notes) 和 [12 月 9 日官方更新](https://store.steampowered.com/news/app/1172470/view/708916870625886401)。

### 读表

成功切枪须先把 A 收起，再把 B 拔至能接受射击或瞄准输入的位置。完整动作结束可以晚于允许射击的时刻。换枪条从按键时开始计时，A 收枪结束时切换手中武器和准星，B 解锁时可接受输入。拔枪、收枪和跑酷或使用道具后的抬枪、放低是四个独立字段。第一次拾取的检查动作不适用本表。

- **允许射击**取 A 的收枪时间加 B 的解锁时间，即 `swapTiming(A,B).readyAt`。已开火的射击冷却、蓄力、空仓与尚未完成的装填另算。
- **动作结束**取 A 的收枪时间加 B 的完整拔枪时间，即 `swapTiming(A,B).total`。如果在两者之间按下射击键，允许后坐动作覆盖拔枪收尾。
- **示例**为 R-301 切 R-99，按下换枪键后 0.55 秒开始拔枪，约 0.72 秒可开火，0.90 秒动作结束。反向切换约 0.59 秒可开火。P2020 切 R-301 约 0.47 秒，反向约 0.75 秒，与下述旧版实测两组结果相差不超过 0.01 秒。

### 证据与适用范围

1. 官方版本说明优先确定机制与明确公布的数值。版本说明只给方向时，保留不确定性。
2. 表中每个武器名链接到对应的 [TTKDB 公开资料](https://apex-legends.ttkdb.com/en/sources)。普通换弹、完整拔枪和收枪均直接采用各页基础数值。特殊状态的处理见表后。页面所列游戏数值属于第三方整理，未把这些数据视为官方逐帧测试。
3. **旧测**沿用 2023 年[社区计时实验](https://www.reddit.com/r/apexuniversity/comments/13rqafr/the_foundational_flaw_of_apex_legends/)记录的可开火时间。作者在 144 fps 录像中通过准星切换和首发确认取差，重复三次，组内差约 0.01 秒。我们从[首发时间统计图](https://preview.redd.it/c3vrfjh7432b1.png?width=2639&format=png&auto=webp&v=enabled&s=164dd521df1249da12e1890619010a2b097a0789)读出 28 列，并用[完整拔枪时间对照图](https://preview.redd.it/piv8o3ia432b1.png?width=3278&format=png&auto=webp&v=enabled&s=d8f3aea561b8ee937482caab90e08850fc58072b)核对。保留到约 0.01 秒。旧版同名武器的动作可能调整过，尤其是射击模式有改动的武器。
4. **比例**用于敖犬。2023 年的动画为 0.80 秒，首发约在 0.513 秒，当前表中完整拔枪为 0.50 秒。按原进度 64% 换算成 0.32 秒。另一个[历史百科版本](https://apexlegends.wiki.gg/wiki/Mastiff)写作 0.45 秒，故该项需要新录像再测。
5. **差分**使用 [2025 年同条件换枪对照](https://www.reddit.com/r/apexuniversity/comments/1o8tpy4/)及其[数据图](https://i.redd.it/lc9kr7bn6mvf1.jpeg)。以 R-99 为参照，分别比较无枪托和仅主武器带枪托两列。双持莫桑两组均多 0.167 秒，双持 P2020 多 0.234 和 0.267 秒。以 0.17 秒为基线，加上各自平均差值得 0.34 和 0.42 秒。不同年份、计时方式和动作版本会带来误差。
6. **估计**用于缺少首发记录的状态。双持辅助手枪取上述双持两项中点 0.38 秒。复合弓暂按完整拔出动作的 60% 解锁。两项均待实测，不能据此判断当前游戏帧级误差。

### 分武器与状态

战术列指弹匣仍有余弹，空仓列指剩余为零。逐发武器显示首轮耗时，后续每轮见下文。**解锁**从开始拔出目标武器算起。**从 R-99 切入**额外包含 0.30 秒收枪，R-99 自身的示例改用 R-301 作为起点。预热武器要再加预热时间才有首发，拉弓另需松开扳机。表内的星号标明采用历史、估算或特殊机制的装填项。

| 编号 | 武器及状态 | 战术 | 空仓 | 收枪 | 完整拔枪 | 解锁 | 从 R-99 切入 | 解锁依据 |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 0 | [R-99 冲锋枪](https://apex-legends.ttkdb.com/en/weapons/r-99) | 1.80 | 2.45 | 0.30 | 0.35 | 0.17 | 0.72（R-301） | 旧测 |
| 1 | [R-301 卡宾枪](https://apex-legends.ttkdb.com/en/weapons/r-301) | 2.40 | 3.20 | 0.55 | 0.60 | 0.29 | 0.59 | 旧测 |
| 1 | [R-301 卡宾枪 · 单发](https://apex-legends.ttkdb.com/en/weapons/r-301) | 2.40 | 3.20 | 0.55 | 0.60 | 0.29 | 0.59 | 旧测 |
| 2 | [和平捍卫者](https://apex-legends.ttkdb.com/en/weapons/peacekeeper) | 2.50 | 3.50 | 0.40 | 0.45 | 0.31 | 0.61 | 旧测 |
| 3 | [辅助手枪](https://apex-legends.ttkdb.com/en/weapons/wingman) | 2.10 | 2.10 | 0.36 | 0.40 | 0.28 | 0.58 | 旧测 |
| 3 | [辅助手枪 · 双持](https://apex-legends.ttkdb.com/en/weapons/wingman-akimbo) | 2.60 | 2.60 | 0.30 | 1.00 | 0.38 | 0.68 | 估计 |
| 4 | [VK-47 平行步枪](https://apex-legends.ttkdb.com/en/weapons/flatline) | 2.40 | 3.10 | 0.55 | 0.60 | 0.30 | 0.60 | 旧测 |
| 4 | [VK-47 平行步枪 · 单发](https://apex-legends.ttkdb.com/en/weapons/flatline) | 2.40 | 3.10 | 0.55 | 0.60 | 0.30 | 0.60 | 旧测 |
| 5 | [哈沃克步枪](https://apex-legends.ttkdb.com/en/weapons/havoc) | 3.20 | 3.20 | 0.55 | 0.60 | 0.38 | 0.68 | 旧测 |
| 6 | [赫姆洛克](https://apex-legends.ttkdb.com/en/weapons/hemlok) | 2.40 | 2.85 | 0.55 | 0.60 | 0.35 | 0.65 | 旧测 |
| 6 | [赫姆洛克 · 单发](https://apex-legends.ttkdb.com/en/weapons/hemlok) | 2.40 | 2.85 | 0.55 | 0.60 | 0.35 | 0.65 | 旧测 |
| 7 | [复仇女神](https://apex-legends.ttkdb.com/en/weapons/nemesis) | 2.70 | 3.00 | 0.55 | 0.60 | 0.57 | 0.87 | 旧测 |
| 8 | [转换者](https://apex-legends.ttkdb.com/en/weapons/alternator) | 1.90 | 2.23 | 0.30 | 0.35 | 0.22 | 0.52 | 旧测 |
| 8 | [转换者 · 双管](https://apex-legends.ttkdb.com/en/weapons/alternator-dual) | 1.90 | 2.23 | 0.30 | 0.35 | 0.22 | 0.52 | 旧测 |
| 9 | [C.A.R. 冲锋枪](https://apex-legends.ttkdb.com/en/weapons/car) | 1.80＊ | 2.20＊ | 0.30 | 0.40 | 0.27 | 0.57 | 旧测 |
| 10 | [猎兽冲锋枪](https://apex-legends.ttkdb.com/en/weapons/prowler) | 2.00 | 2.60 | 0.30 | 0.35 | 0.18 | 0.48 | 旧测 |
| 11 | [电能冲锋枪](https://apex-legends.ttkdb.com/en/weapons/volt) | 2.00 | 2.50 | 0.40 | 0.40 | 0.40 | 0.70 | 旧测 |
| 12 | [专注轻机枪](https://apex-legends.ttkdb.com/en/weapons/devotion) | 3.20 | 4.10 | 0.75 | 0.80 | 0.48 | 0.78 | 旧测 |
| 13 | [L-STAR 能量机枪](https://apex-legends.ttkdb.com/en/weapons/l-star) | 自动冷却 | 2.45＊ | 0.75 | 0.80 | 0.46 | 0.76 | 旧测 |
| 14 | [M600 喷火](https://apex-legends.ttkdb.com/en/weapons/spitfire) | 3.40 | 4.20 | 0.75 | 0.80 | 0.46 | 0.76 | 旧测 |
| 15 | [暴走轻机枪](https://apex-legends.ttkdb.com/en/weapons/rampage) | 3.10 | 4.00 | 0.75 | 0.80 | 0.38 | 0.68 | 旧测 |
| 15 | [暴走轻机枪 · 充能](https://apex-legends.ttkdb.com/en/weapons/rampage-energized) | 3.10 | 4.00 | 0.75 | 0.80 | 0.38 | 0.68 | 旧测 |
| 16 | [G7 侦察枪](https://apex-legends.ttkdb.com/en/weapons/g7-scout) | 2.40 | 3.00 | 0.50 | 0.60 | 0.35 | 0.65 | 旧测 |
| 17 | [三重式狙击枪](https://apex-legends.ttkdb.com/en/weapons/triple-take) | 2.60 | 3.40 | 0.55 | 0.65 | 0.36 | 0.66 | 旧测 |
| 18 | [30-30 连发枪](https://apex-legends.ttkdb.com/en/weapons/30-30-repeater) | 0.33 | 0.75 | 0.50 | 0.60 | 0.42 | 0.72 | 旧测 |
| 19 | [波塞克 2.0](https://apex-legends.ttkdb.com/en/weapons/bocek-max) | 搭箭＊ | 搭箭＊ | 0.50 | 1.00 | 0.60 | 0.90 | 估计 |
| 19 | [波塞克 2.0 · 爆炸箭](https://apex-legends.ttkdb.com/en/weapons/bocek-energized) | 搭箭＊ | 搭箭＊ | 0.50 | 1.00 | 0.60 | 0.90 | 估计 |
| 20 | [长弓精确步枪](https://apex-legends.ttkdb.com/en/weapons/longbow-dmr) | 2.66 | 3.66 | 0.60 | 0.70 | 0.43 | 0.73 | 旧测 |
| 21 | [哨兵狙击步枪](https://apex-legends.ttkdb.com/en/weapons/sentinel) | 3.00 | 4.00 | 0.70 | 1.00 | 0.40 | 0.70 | 旧测 |
| 21 | [哨兵狙击步枪 · 充能](https://apex-legends.ttkdb.com/en/weapons/sentinel-energized) | 3.00 | 4.00 | 0.70 | 1.00 | 0.40 | 0.70 | 旧测 |
| 22 | [充能步枪](https://apex-legends.ttkdb.com/en/weapons/charge-rifle) | 3.50 | 4.60 | 0.50 | 0.80 | 0.48 | 0.78 | 旧测 |
| 22 | [充能步枪 · 连射](https://apex-legends.ttkdb.com/en/weapons/charge-rifle-selectfire) | 3.50 | 4.60 | 0.50 | 0.80 | 0.48 | 0.78 | 旧测 |
| 23 | [克雷贝尔 .50](https://apex-legends.ttkdb.com/en/weapons/kraber) | 3.20 | 4.30 | 0.80 | 1.20 | 0.59 | 0.89 | 旧测 |
| 24 | [EVA-8 自动霰弹枪](https://apex-legends.ttkdb.com/en/weapons/eva-8) | 2.30 | 2.50 | 0.40 | 0.45 | 0.28 | 0.58 | 旧测 |
| 25 | [敖犬霰弹枪](https://apex-legends.ttkdb.com/en/weapons/mastiff) | 0.90 | 1.60 | 0.60 | 0.50 | 0.32 | 0.62 | 比例 |
| 26 | [莫桑比克 · 双持](https://apex-legends.ttkdb.com/en/weapons/mozambique-akimbo) | 1.84 | 2.16 | 0.30 | 1.00 | 0.34 | 0.64 | 差分 |
| 26 | [莫桑比克 · 单持练习](https://apexlegends.wiki.gg/wiki/Mozambique) | 2.10＊ | 2.60＊ | 0.20 | 0.25 | 0.21 | 0.51 | 旧测 |
| 27 | [P2020 手枪](https://apex-legends.ttkdb.com/en/weapons/p2020) | 1.25 | 1.25 | 0.18 | 0.225 | 0.20 | 0.50 | 旧测 |
| 27 | [P2020 手枪 · 双持](https://apex-legends.ttkdb.com/en/weapons/p2020-akimbo) | 2.10 | 2.60 | 0.30 | 1.00 | 0.42 | 0.72 | 差分 |
| 28 | [RE-45 连发枪](https://apex-legends.ttkdb.com/en/weapons/re-45-burst) | 1.90 | 2.30 | 0.27 | 0.315 | 0.28 | 0.58 | 旧测 |
| 28 | [RE-45 连发枪 · 全自动练习](https://apex-legends.ttkdb.com/en/weapons/re-45) | 1.50 | 1.95 | 0.27 | 0.315 | 0.28 | 0.58 | 旧测 |

### 装填和蓄力

#### 弹匣与单发装填

- **C.A.R.** 12 月 9 日官方只说明略微延长换弹，并延长捡枪后的首次启用时间。TTKDB 这两个换弹字段均为空。[旧版百科](https://apexlegends.wiki.gg/wiki/C.A.R._SMG)记录 1.70 / 2.10，训练暂各加 0.10，取 1.80 / 2.20。当前数值待复测。切回已捡起的武器不再重复首次检查。
- **敖犬** 首枚战术 0.90，空仓 1.60，连续后续每枚按[武器百科注释](https://apexlegends.wiki.gg/wiki/Weapons)取 0.51。空仓装满 5 发合计 3.64。第 29 赛季中期[已移除双发装填](https://www.ea.com/games/apex-legends/apex-legends/news/overclocked-midseason-patch-notes)。有弹时可中断，保留已经入膛的数量。取消后下一次重新计首枚时间。
- **30-30** 采用[第 30 赛季空投版说明](https://www.ea.com/games/apex-legends/apex-legends/news/marked-patch-notes)，已移除双发装填。每轮加 1 发，空仓首发 0.75，战术首发与连续后续为 0.33，6 发空仓补满 2.40 秒。开镜最多蓄力 0.25。独立射击周期 0.685，不将其叠加到装填时长。官方同时说明腰射为 7 枚散弹，单枚伤害 8，头部系数 1.25。早期[双发版](https://www.ea.com/inside-ea/news/hunted-patch-notes)仅供查阅历史变动。
- **莫桑比克** 默认采用当前空投双持数据。单持练习参考[过往单持记录](https://apexlegends.wiki.gg/wiki/Mozambique_Shotgun)，首轮 2.10 / 2.60，收 0.20、拔 0.25、抬 0.25、放 0.20。RE-45 全自动也作为历史练习状态保留。

#### 过热、拉弓与准备时间

- **L-STAR** [EA 公布的散热计时](https://www.ea.com/able/news/ascension-patch-notes)为未过热时从接近满热至冷却 1.15 秒，过热后 2.45 秒。[Liquipedia 的时间表](https://liquipedia.net/apexlegends/L-STAR_EMG)也给出无枪托的 2.45。[Cipher](https://www.ea.com/games/apex-legends/apex-legends/news/cipher-patch-notes)调成基础连续 22 发后过热，取消 Redline。普通停火只能散热，满热触发更换镜片。训练暂保留 0.28 秒的起冷延迟估计。TTKDB 的通用换弹字段写 3.26 / 3.26，缺乏该数值对应现行过热锁定的依据。背包补给的 18 秒也单独计算。
- **复合弓** 每次只搭一箭。[官方机制](https://www.ea.com/games/apex-legends/apex-legends/news/prodigy-patch-notes)为独立箭储备，破片手雷用于爆炸箭。TTKDB 通用换弹列 2.15 / 3.00 不用作两箭之间的硬锁。弓弦从开始拉至满蓄力用 0.45，松扳机出箭，重新搭箭沿用 0.16 的训练估值。数据库的 0.45 下一箭准备时间与 0.45 蓄力描述有重叠，不能再串联出额外的 0.45。旧版[活动说明](https://www.ea.com/games/apex-legends/apex-legends/news/wild-iron-event)曾写 0.35，后续[第 28 赛季补丁](https://www.ea.com/games/apex-legends/apex-legends/news/breach-patch-notes)和[开发者日志](https://www.ea.com/games/apex-legends/apex-legends/news/28-0-designers-notes)对变化方向表述相反。本表以更新的双页面数值作为练习基准。
- **一次性充能** 暴走 3.70，哨兵 5.00，爆炸箭 2.50。`prime` 用于主动进入充能状态，已充能的武器重新切入时不重复计算。单发后重新上膛的 `cycle` 分别为和平捍卫者 1.10、哨兵 1.60 或 1.28、克雷贝尔 1.60。已按射速实现的间隔无需再次相加。
- **冷启动** 哈沃克 0.42，充能步枪 0.85 或 0.30，RE-45 连发版 0.40。以 R-99 切充能步枪常规模式为例，0.78 接受扳机，持续按住至 1.63 左右完成首次充能。专注的 1.50 表示进入最大射速所需时间，第一发无需等待整个升速段。

### 对照与复测

`handlingFor(w)` 读取状态，`reloadTiming(w, ammo, continued)` 只规划下一轮装填，返回 `kind`、`duration` 和 `add`。应传入含真实弹匣容量的武器对象。仅在同次连续装填且上一轮已入弹时传入 `continued=true`。弹匣满或热量未满时请求更换镜片，均返回零。武器的弹匣等级和枪托等级独立，弹匣升级不会自动缩短切枪时间。

参数表已对照 37 个 TTKDB 武器页面，比对 316 项数值。覆盖 41 种状态之间的 1,681 种有序组合，并遍历四档弹匣与余弹状态，共 3,016 次装填检查。以上验证参数一致性和计算边界。当前版本实际帧点仍需同设置录像验证。

复测时记录按下换枪、准星变更、首发弹数减少和画面动作结束四个时点，先在无枪托、无加速状态下做三次，再分别改变两把枪的枪托等级。标注帧率、版本与模式。有预热的武器另测静止预热耗时。优先核查 C.A.R. 两种装填、双持三种拔枪、复合弓搭箭以及敖犬可开火时间。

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

- `rig.js` 按关节位置构建三种体型、四套外观和独立动作。`foundry.js` 分别构建 29 件离线练习器材。`hardware.js` 负责手套、瞄具和握点，`actions.js` 按装填节点、射击间隔和收放时间驱动活动部件。用户提供的画面用作部分配色、构图和节奏参照。素材中不含对照录像和游戏资源。外观变化不改变命中体积。
- [Three.js r180](https://github.com/mrdoob/three.js/tree/r180) 的两个模块按 [MIT 许可](THREE-LICENSE.txt)分发。WebView2 适用随包附带的 Microsoft 许可。Apex Legends 及武器名称用于说明对照关系。脉场为独立训练工具，与 EA、Respawn 及上述资料站无隶属关系。
