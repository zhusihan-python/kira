---
title: "用 Sonic 追查多出的 37 MiB"
date: "2026-12-14"
relatedProject: "sonic"
sourceNote: "Sonic v2.7.2 增强版 · Redmi 真机采样归档与采集故障回放"
summary: "课程浏览的功能断言全部通过，主进程内存却多占了 37.22 MiB。给 Sonic 加上 Android 性能回归和只读诊断助手后，我用 40 轮实测验证了缩略图的效果，也找到了规则和大模型共同误判一次采样中断的原因。"
---

## 三张预览图的代价

我给 [MindForge](/projects/mindforge/) 做了一个实验版本。用户返回课程目录后，可以看到最近浏览的三门课，点一下预览图就能重新打开。为了让预览和离开时的页面一致，我保留了三个 WebView 视口的全尺寸截图。

自动化用例顺利跑完。每次进入课程，正文都对，按返回键也回到了目录顶部。可是同一台 Redmi 跑完五对测试，新版本主进程的内存占用（PSS）每次都比原版多出 35 MiB 以上。**只看功能报告里的「通过」，我就会漏掉这部分内存成本。**

## 怎样判断两次运行可比

我从开源的 Sonic v2.7.2 开始，沿用它的设备管理、套件调度、功能断言和报告。原版已有性能采集和曲线。做二次开发时，我想让报告能分别回答三个问题。

1. **操作做对了吗？**　仍由用例断言回答。比如打开了哪门课，返回后目录是否回到顶部。功能失败的轮次不进入基线。
2. **数据够用吗？**　我给 Android 用例加了「开始性能测量」和「结束性能测量」两个步骤。Agent 记录阶段边界，采集器 Sonic Android Supply（SAS）回传进程样本和采集状态。预热、浏览、退出各有边界，丢失的样本保留为缺失。
3. **变化值得处理吗？**　Server 先检查设备、阶段、时长和样本覆盖，再按轮配对计算。Web 报告保留基线、候选版本和每轮的证据，可以从结论回到原始报告。

举个例子，若一秒的 CPU 采样窗口有半秒落在预热期，我就舍弃这个窗口。哪怕这一秒恰好出现峰值，也没有依据把它全部算到浏览动作上。

<details class="sonic-evidence">
  <summary>查看这次实验的 CPU 和内存计算口径</summary>
  <p><strong>CPU</strong> 只取完整落入阶段的窗口。用目标进程消耗的 CPU 计数增量之和除以整机计数增量之和，再乘 100。至少有 3 个有效窗口，覆盖阶段时长的 80% 以上。两个版本相减的单位是百分点。</p>
  <p><strong>PSS</strong> 将共享内存按比例分摊到进程。每轮取阶段开始到结束前的有效 PSS 样本均值，换算为 MiB。至少有 3 个点，包括两端在内的最大采样间隔不能超过阶段时长的 40%。</p>
  <p>这两项都只测应用主进程。WebView 独立渲染进程不在本次统计内。CPU 真实读数为零时保留零，采集失败时不补零。</p>
</details>

## 先用同一个安装包测波动

怎样知道多出来的内存超过了手机自身的波动？我先把同一个 APK 当作 A 和 B，在 Redmi Note 10 Pro 5G 上交替运行。每组 5 对，做了两组。固定课程内容，等量预热三门课，正式计时只取 `browse` 阶段，依次完成三次进入详情和返回。

第一组第二对多了 **5.38 MiB**，下一对却少了 **4.79 MiB**。如果只跑一次，结论就取决于恰好碰到哪一轮。两组各自的配对差中位数为 +0.74 和 +0.90 MiB。

接下来，A 固定为原版，B 换成带预览的候选版。两版使用不同包名并排安装，每轮核对安装包摘要。看候选版数据前，我先定下判定规则。每对用 B 的阶段均值减去 A 的阶段均值，再取五个差值的中位数。PSS 增加 4 MiB 进入观察，增加 16 MiB 判为退化。两档都要求中位数达线，且至少 4 对达线。少于 5 个有效配对时不给结论。

<figure class="sonic-pairs" aria-label="主进程 PSS 实测配对差">
<figcaption>每一对，B 比 A 多占多少内存？<small>主进程 PSS · MiB</small></figcaption>
<fieldset><legend>选择实验组</legend>
<label><input type="radio" name="pair-set" value="0" checked>全尺寸预览</label>
<label><input type="radio" name="pair-set" value="1">缩略图</label>
<label><input type="radio" name="pair-set" value="2">同包对照 1</label>
<label><input type="radio" name="pair-set" value="3">同包对照 2</label>
</fieldset>
<label class="omit"><input type="checkbox">模拟缺少第 5 对</label>
<div aria-live="polite" aria-atomic="true">
<section data-run="0" aria-label="全尺寸预览">
<div class="verdict full"><strong>+37.22 MiB</strong><span>中位数 · 退化</span></div>
<div class="verdict short"><strong>暂不判定</strong><span>有效配对 4 / 5</span></div>
<div class="plot">
<div class="pair"><span>第 1 对</span><div class="track" aria-hidden="true"><i style="left:20.000%;width:71.619%;background:#ad4a2c"></i></div><b>+35.81</b></div>
<div class="pair"><span>第 2 对</span><div class="track" aria-hidden="true"><i style="left:20.000%;width:77.418%;background:#ad4a2c"></i></div><b>+38.71</b></div>
<div class="pair"><span>第 3 对</span><div class="track" aria-hidden="true"><i style="left:20.000%;width:71.414%;background:#ad4a2c"></i></div><b>+35.71</b></div>
<div class="pair"><span>第 4 对</span><div class="track" aria-hidden="true"><i style="left:20.000%;width:76.468%;background:#ad4a2c"></i></div><b>+38.23</b></div>
<div class="pair"><span>第 5 对</span><div class="track" aria-hidden="true"><i style="left:20.000%;width:74.436%;background:#ad4a2c"></i></div><b>+37.22</b></div>
<div class="axis" aria-hidden="true"><div><span style="left:20%">0</span><span style="left:28%">4</span><span style="left:52%">16</span><span style="left:100%">40</span></div></div></div>
<small class="full">达到观察线（+4）共 5 对，达到退化线（+16）共 5 对。</small>
<small class="short">本次规则要求 5 个完整配对。取消勾选可恢复实测数据。</small>
</section>
<section data-run="1" aria-label="缩略图">
<div class="verdict full"><strong>+9.93 MiB</strong><span>中位数 · 观察</span></div>
<div class="verdict short"><strong>暂不判定</strong><span>有效配对 4 / 5</span></div>
<div class="plot">
<div class="pair"><span>第 1 对</span><div class="track" aria-hidden="true"><i style="left:20.000%;width:19.866%;background:#946907"></i></div><b>+9.93</b></div>
<div class="pair"><span>第 2 对</span><div class="track" aria-hidden="true"><i style="left:20.000%;width:22.801%;background:#946907"></i></div><b>+11.40</b></div>
<div class="pair"><span>第 3 对</span><div class="track" aria-hidden="true"><i style="left:20.000%;width:9.771%;background:#946907"></i></div><b>+4.89</b></div>
<div class="pair"><span>第 4 对</span><div class="track" aria-hidden="true"><i style="left:20.000%;width:23.827%;background:#946907"></i></div><b>+11.91</b></div>
<div class="pair"><span>第 5 对</span><div class="track" aria-hidden="true"><i style="left:20.000%;width:14.941%;background:#946907"></i></div><b>+7.47</b></div>
<div class="axis" aria-hidden="true"><div><span style="left:20%">0</span><span style="left:28%">4</span><span style="left:52%">16</span><span style="left:100%">40</span></div></div></div>
<small class="full">达到观察线（+4）共 5 对，达到退化线（+16）共 0 对。</small>
<small class="short">本次规则要求 5 个完整配对。取消勾选可恢复实测数据。</small>
</section>
<section data-run="2" aria-label="同包对照 1">
<div class="verdict full"><strong>+0.74 MiB</strong><span>中位数 · 稳定</span></div>
<div class="verdict short"><strong>暂不判定</strong><span>有效配对 4 / 5</span></div>
<div class="plot">
<div class="pair"><span>第 1 对</span><div class="track" aria-hidden="true"><i style="left:20.000%;width:1.470%;background:#59721e"></i></div><b>+0.74</b></div>
<div class="pair"><span>第 2 对</span><div class="track" aria-hidden="true"><i style="left:20.000%;width:10.756%;background:#946907"></i></div><b>+5.38</b></div>
<div class="pair"><span>第 3 对</span><div class="track" aria-hidden="true"><i style="left:10.416%;width:9.584%;background:#59721e"></i></div><b>-4.79</b></div>
<div class="pair"><span>第 4 对</span><div class="track" aria-hidden="true"><i style="left:20.000%;width:7.148%;background:#59721e"></i></div><b>+3.57</b></div>
<div class="pair"><span>第 5 对</span><div class="track" aria-hidden="true"><i style="left:11.987%;width:8.013%;background:#59721e"></i></div><b>-4.01</b></div>
<div class="axis" aria-hidden="true"><div><span style="left:20%">0</span><span style="left:28%">4</span><span style="left:52%">16</span><span style="left:100%">40</span></div></div></div>
<small class="full">达到观察线（+4）共 1 对，达到退化线（+16）共 0 对。</small>
<small class="short">本次规则要求 5 个完整配对。取消勾选可恢复实测数据。</small>
</section>
<section data-run="3" aria-label="同包对照 2">
<div class="verdict full"><strong>+0.90 MiB</strong><span>中位数 · 稳定</span></div>
<div class="verdict short"><strong>暂不判定</strong><span>有效配对 4 / 5</span></div>
<div class="plot">
<div class="pair"><span>第 1 对</span><div class="track" aria-hidden="true"><i style="left:20.000%;width:1.802%;background:#59721e"></i></div><b>+0.90</b></div>
<div class="pair"><span>第 2 对</span><div class="track" aria-hidden="true"><i style="left:16.738%;width:3.262%;background:#59721e"></i></div><b>-1.63</b></div>
<div class="pair"><span>第 3 对</span><div class="track" aria-hidden="true"><i style="left:12.634%;width:7.366%;background:#59721e"></i></div><b>-3.68</b></div>
<div class="pair"><span>第 4 对</span><div class="track" aria-hidden="true"><i style="left:20.000%;width:3.616%;background:#59721e"></i></div><b>+1.81</b></div>
<div class="pair"><span>第 5 对</span><div class="track" aria-hidden="true"><i style="left:20.000%;width:11.155%;background:#946907"></i></div><b>+5.58</b></div>
<div class="axis" aria-hidden="true"><div><span style="left:20%">0</span><span style="left:28%">4</span><span style="left:52%">16</span><span style="left:100%">40</span></div></div></div>
<small class="full">达到观察线（+4）共 1 对，达到退化线（+16）共 0 对。</small>
<small class="short">本次规则要求 5 个完整配对。取消勾选可恢复实测数据。</small>
</section>
</div>
</figure>

接着打开全尺寸预览，五对全部越过退化线。为了验证位图尺寸的影响，我在同一个候选 APK 里把预览图的宽和高各缩到四分之一，重新和原版跑了五对。像素数降到了原来的十六分之一，主进程 PSS 增量从 **37.22 MiB 降到 9.93 MiB**。五对都低于退化线，也都还在观察线以上。

两组增量相差 27.29 MiB。按实际视口尺寸、每像素 4 字节和三张图估算，两种尺寸的像素分配相差约 26.19 MiB。这个量级给了我优先改预览图的理由。PSS 还受内存回收、缓存和共享页影响，无法把每个字节都归给位图，更不能据此认定内存泄漏。

两组 CPU 配对差分别为 +0.086 和 +0.050 个百分点，均低于 1 个百分点的观察线。我的选择是**保留最近浏览功能，改用缩略图，继续跟踪剩下的内存开销**。这些阈值只用于本次实验。基线和候选包名不同，运行顺序固定，结论也只覆盖这台手机和这条路线。

## 采样中断近九秒的误判

要让性能结论可信，还得能解释为什么没采到数据。我用同一台手机和独立运行的真实采集器做故障注入。实验单独保存，诊断时隐藏注入动作，只给规则和模型看当时能拿到的证据。

其中一次，应用采样中断了 8.986 秒，同时独立探针成功了 12 次。旧规则推断采集器输出阻塞。GLM-5.4 同意，GLM-5.3-Flash 保留未知。揭开实验记录，延迟其实加在采集请求使用的本地转发路径上。**探针走得通，只能证明探针那条路通。**

于是我在 SAS 里把一条命令的耗时拆开记录。用同样的故障设计重新跑了一轮，四个阶段的峰值有了明显区别。

<dl class="sonic-stages" aria-label="新一轮采集命令各阶段的独立峰值">
  <div><dt>建立请求</dt><dd>7,978 ms</dd></div>
  <div><dt>读取响应</dt><dd>166 ms</dd></div>
  <div><dt>本地解析</dt><dd>0.46 ms</dd></div>
  <div><dt>写出结果</dt><dd>0.34 ms</dd></div>
</dl>

请求等待与无样本区间重叠了约 7.91 秒。把这轮的分段计时遮掉，保留其他输入重放，新规则回到「未知」。四个峰值可能来自不同命令，不能相加。建立请求还包含传输和 shell 确认，单凭这组数字也无法认定手机本身慢。

### 让 LLM 提出能验证的问题

在另一条记录里，进程退出码是 137。旧规则没有归因，两个模型都提示检查进程退出。其中一个追问却默认进程「被强制终止」。实验进程实际是自己返回了 137。我又补了一轮信号终止的对照，两者的退出码相同，信号记录不同。

现在，读报告的人可以按需让 LLM 提出复核问题。助手拿到的是匿名的结构化证据。对这条记录，我希望它先问「有没有记录终止信号？Agent 当时是否主动收尾？」证据不足时，过滤掉带有预设结论的问题。即使模型限流、超时或关闭，功能结果和性能判定仍由代码给出。

<details class="sonic-evidence">
  <summary>展开查看两批故障实验的成绩和局限</summary>
  <p>第一批有 6 条单因、2 条混合故障和 4 条对照。只看 6 条单因的分类，旧规则命中 2 条，GLM-5.4 命中 3 条，GLM-5.3-Flash 命中 2 条。两个模型都补对了规则无法归因的两条退出案例，但它们属于同一种机制。</p>
  <p>共发出 24 次请求，收到 23 条回答。用后续的过滤规则重放，7 条不再展示，其中也包含正确猜测。保守过滤会损失一些有用的提示。</p>
  <p>增加分段计时后，新一批已知注入样本中，规则识别了 9 条单因和 2 条混合故障，4 条对照均未误报。这批没有重新调用模型。它检验的是采集与规则能否区分已知故障，无法推算线上准确率。</p>
</details>

## 第二台手机仍然超时

换到另一组独立的合成负载，Redmi 完成了 3 对测试，同批的 RMX5010 超时。单机复测时，空闲状态下 40 次 shell 探测全部成功。任务执行中连续三次检查，ADB 都显示 `device`，但 shell 在 3 秒内没有回应，已转发的自动化驱动状态接口也在 2 秒内没有回应。

我给批量调度加了设备独占和 shell 预检。首次超时只再探一次，仍无回应就跳过该设备、释放锁，其他设备继续。报告按设备分开保存，RMX5010 的有效配对为 0/3，保留失败记录。我用历史数据复现了超时，并离线验证了预检逻辑，**任务中途失联的原因仍待真机复测**。预检通过也无法保证整轮执行都在线。

## 发版评审用哪几条证据

我把性能任务接到本地构建后的观察流程。上传或选择构建后核对安装包身份，调度同机 A/B，保存版本快照和趋势。另一次缩略图构建实测里，10 轮共得到 180 个 CPU 窗口、192 个 PSS 样本。独立复算与归档一致，内存增量为 +7.24 MiB，仍然值得观察。

如果今天要评审这个改动，我会带上三条记录。全尺寸预览的五对数据说明为什么要改，缩略图复测说明改动减少了多少开销，第二台手机的失败记录提醒团队还有哪部分风险没有覆盖。模型给出的排查建议单独列在旁边。

目前这套流程只在本地生成观察结果和告警，没有接入生产发布门禁。下一步要在更多设备上交换 A、B 的执行顺序，补测渲染进程，再决定哪些阈值值得用于拦截发布。

数据复核基于实验时归档的原始采样和故障记录。上图展示四组共 40 轮的配对结果，切换选项只影响本页显示。

延伸阅读 · [Sonic 架构课](/sonic/) · [Mac 源码部署](/notes/sonic-macos-deploy/) · [双端真机回归](/notes/sonic-device-testing/)

<style>
.sonic-pairs { margin: 1.8rem 0; padding: clamp(.8rem, 3vw, 1.55rem); background: #fffdf8; border: 1px solid var(--line); }
.sonic-pairs figcaption, .sonic-pairs .verdict { display: flex; flex-wrap: wrap; gap: .35rem 1rem; justify-content: space-between; align-items: baseline; }
.sonic-pairs figcaption { font-weight: 650; }
.sonic-pairs small, .sonic-pairs .omit { color: var(--ink-soft); font-size: .82rem; font-weight: 400; }
.sonic-pairs fieldset { display: flex; flex-wrap: wrap; gap: .4rem; min-width: 0; padding: 0; border: 0; margin: .95rem 0 .5rem; }
.sonic-pairs legend, .sonic-pairs fieldset input { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); }
.sonic-pairs label { display: inline-flex; align-items: center; cursor: pointer; font-size: .85rem; }
.sonic-pairs fieldset label { padding: .4rem .65rem; border: 1px solid var(--line); }
.sonic-pairs label:has(:checked[type=radio]) { color: var(--paper); background: var(--ink); border-color: var(--ink); }
.sonic-pairs label:has(:focus-visible) { outline: 2px solid var(--accent-deep); outline-offset: 2px; }
.sonic-pairs .omit input { margin: 0 .45rem 0 0; accent-color: var(--accent-deep); }
.sonic-pairs .verdict { margin: .85rem 0 .6rem; font-size: .92rem; }
.sonic-pairs strong { font: 600 clamp(1.1rem, 4vw, 1.65rem)/1.3 var(--mono); }
.sonic-pairs .pair, .sonic-pairs .axis { display: grid; grid-template-columns: 3.1rem 1fr 3.65rem; align-items: center; font-size: .8rem; }
.sonic-pairs b { text-align: right; font: 600 .84rem var(--mono); }
.sonic-pairs .track { position: relative; height: 2rem; background: linear-gradient(to right, transparent 20%, #a9a797 20%, #a9a797 calc(20% + 1px), transparent calc(20% + 1px), transparent 28%, #e1c583 28%, #e1c583 calc(28% + 1px), transparent calc(28% + 1px), transparent 52%, #d8aa9a 52%, #d8aa9a calc(52% + 1px), transparent calc(52% + 1px)); }
.sonic-pairs i { position: absolute; top: 25%; height: 50%; }
.sonic-pairs .axis div { position: relative; grid-column: 2; height: 1.7rem; }
.sonic-pairs .axis span { position: absolute; transform: translateX(-50%); font: .72rem/1.6 var(--mono); }
.sonic-pairs section, .sonic-pairs .short, .sonic-pairs:has(.omit :checked) .full { display: none; }
.sonic-pairs:has(.omit :checked) .verdict.short { display: flex; }
.sonic-pairs:has(.omit :checked) small.short { display: block; }
.sonic-pairs:has(.omit :checked) .pair:nth-child(5) { visibility: hidden; }
.sonic-pairs:has([value="0"]:checked) [data-run="0"], .sonic-pairs:has([value="1"]:checked) [data-run="1"], .sonic-pairs:has([value="2"]:checked) [data-run="2"], .sonic-pairs:has([value="3"]:checked) [data-run="3"] { display: block; }
.sonic-evidence { border-block: 1px solid var(--line); padding: .85rem 0; font-size: .94rem; }
.sonic-evidence summary { color: var(--accent-deep); font-weight: 600; cursor: pointer; }
.sonic-stages { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1px; background: var(--line); border: 1px solid var(--line); }
.sonic-stages div { padding: .9rem .65rem; background: var(--paper-soft); }
.sonic-stages div:first-child { color: var(--dark-ink); background: var(--dark); }
.sonic-stages dt { font-size: .8rem; }
.sonic-stages dd { font: 600 1rem/1.6 var(--mono); margin: .25rem 0 0; }
.sonic-stages div:first-child dd { color: #cee585; }
@media (max-width: 40rem) { .sonic-stages { grid-template-columns: 1fr 1fr; } }
@media (max-width: 36rem) { .sonic-pairs fieldset { display: grid; grid-template-columns: 1fr 1fr; } .sonic-pairs fieldset label { justify-content: center; } }
</style>
