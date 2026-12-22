---
title: "用 IDEA 调试 Sonic Agent：从真机点击到断言失败"
date: "2026-12-22"
relatedProject: "sonic"
sourceNote: "Sonic v2.7.2 · Android 真机演练 · 本文使用示例数据"
summary: "在 Sonic 点运行，让 IDEA 停在手机点击之前。用两个 Java 断点观察一次联系人搜索，再改一个字符，看看同一条用例为什么会得到两种结果。"
---

<figure class="dbg-map">
<figcaption>一次搜索，两个断点</figcaption>
<div class="dbg-rail">
<a href="#2-用-debug-启动-agent"><small>01　分配任务</small><strong>Sonic Server</strong><span>选择单设备套件</span></a>
<a href="#4-观察两个断点"><small>02　执行步骤</small><strong>IDEA · Agent</strong><span>在点击之前暂停</span></a>
<a href="#5-只改一个字符"><small>03　比较结果</small><strong>文本断言</strong><span>对照实际值与期望值</span></a>
</div>
</figure>

**用例通过也能触发断点。** 条件有两个。负责这台手机的 Agent 必须在 IDEA 调试器控制下运行，用例也必须走到断点对应的 Java 语句。

Sonic Server 负责分配任务。真正查找控件、点击搜索框、读取联系人名称的代码，运行在连接手机的 Agent 进程里。只打开 Java 源码，正在运行的普通 Agent 仍会照常执行。

第一次操作，按第 1 至 4 节走一遍，停两次就可以去 [第 6 节恢复环境](#6-恢复原来的-agent)。想再练习如何定位断言失败，可以接着做 [第 5 节的对照实验](#5-只改一个字符)。

## 1 准备一条搜索用例

选一个可控的 Android 测试应用，预先创建名为 `Sample User` 的模拟联系人，保证只有一条匹配记录。准备一台已解锁、允许 USB 调试的测试手机。

在 Sonic 建一个独立调试套件，**只绑定这台 Android 手机，只放一条搜索用例**。这样第一次暂停就能看到要演示的点击。已有类似用例时，复制一份再修改，避免影响共享套件。

| 顺序 | Sonic 操作 | 预期现象 |
| --- | --- | --- |
| 1 | 启动测试应用，确认首页可见 | 找得到搜索框 |
| 2 | 用原生 `click` 点击搜索框 | **命中断点 A** |
| 3 | 输入 `Sample User`，等待结果 | 出现一条匹配记录 |
| 4 | 对搜索结果截图 | 保存页面证据 |
| 5 | 用 `assertText` 校验联系人名称，选择 `equal` | **命中断点 B** |

**最后一步要选中搜索结果中的姓名控件。** 如果读的是输入框，哪怕搜索列表为空，也可能因为输入框里还留着刚才的文字而通过。

## 2 用 Debug 启动 Agent

先打开已配置好的 Sonic Agent 工程，找到 `AndroidStepHandler.java`。本次演练使用 JDK 17，主类为 `org.cloud.sonic.agent.AgentApplication`。按方法名和代码定位，行号会随版本和补丁变化。

<div class="dbg-stop"><strong>断点 A　·　点击前</strong><span>click</span><code>findEle(selector, pathValue).click();</code></div>
<div class="dbg-stop"><strong>断点 B　·　相等断言</strong><span>getElementTextAndAssertWithOperation</span><code>case "equal" -&gt; assertEquals(realValue, expect);</code></div>

1. 点击两行代码左侧的行号栏设置断点。右键打开断点设置，将 **Suspend 设为 Thread**，只暂停当前执行线程。确认没有开启 Mute Breakpoints。
2. 等现有测试结束，退出远控。记下普通 Agent 的启动方式和工作目录。确认设备空闲后，正常停止这个 Agent，保留 Sonic Server 和网络连接。
3. 在 IDEA 选择 `AgentApplication`，点击 **Debug**。工作目录应能找到原有的配置与插件，运行环境要能访问 Android 工具。
4. 等启动完成，在 Sonic 设备中心确认目标 Agent 已上线、手机显示 **ONLINE** 且空闲。确认只有一个 Agent 接管这台手机，再提交任务。

<details class="dbg-more">
<summary>手里只有编译好的 JAR，为什么还能看源码？</summary>

Java 调试器可以利用编译时保留的行号信息，把实际运行的字节码映射回源码。演练时，IDEA 从同一构建的编译类和依赖启动 Agent，匹配的源码用于阅读和定位。要查看局部变量，还需有相应的调试信息。

如果有补丁，先核对实际运行的类和正在看的源码是否对应。尤其要检查项目输出目录里有没有旧的同名类。运行配置究竟需要先构建，取决于你使用的是源码工程还是已经准备好的编译产物。

</details>

## 3 从 Sonic 运行一次

在测试套件列表选择刚才准备的单设备套件，点击一次「运行」。把 IDEA 和手机画面并排放好。留意用例进度，看到应用启动后，切到 IDEA 的 Debug 窗口。

> 手机停在搜索页时，先看 IDEA 有没有高亮点击语句。命中断点后，执行线程正在等你继续。重复点击「运行」会再提交一次任务。

## 4 观察两个断点

### A　点击之前先看目标

当前行还没有执行，手机上的搜索框还没被点到。在 Variables 面板检查三个变量。

| 变量 | 含义 | 要确认的事 |
| --- | --- | --- |
| `des` | 元素名称 | 指向搜索框 |
| `selector` | 定位方式 | 与用例一致，例如 id |
| `pathValue` | 定位值 | 对应搜索框的资源 ID |

点 **Resume Program**，默认快捷键为 **F9**。观察搜索框获得焦点、文字被输入、搜索结果出现。用例随后截图。

### B　读完文本再看期望

第二次停下时，Agent 已经从页面取到了文本。先读 `realValue`，再读 `expect`，最后看 `operation`。这一轮前两项应当都是 `Sample User`，操作为 `equal`。

**先预测结果，再按 F9**，然后在 Sonic 报告中核对这条断言。正常执行时，两个断点都能命中，报告仍然会通过。

## 5 只改一个字符

等首轮结束。在调试副本中保留搜索内容和定位方式，只把最后一步的期望值改成 `Sample UserX`，保存后重新运行。到断点 B 时，正文末尾的差异就能直接看出来。

<fieldset class="dbg-compare">
<legend>Variables　/　示例数据</legend>
<input type="radio" id="dbg-fail" name="dbg-report" checked><label for="dbg-fail">多写一个 X</label>
<input type="radio" id="dbg-pass" name="dbg-report"><label for="dbg-pass">恢复期望</label>
<div class="dbg-values">
<div><span>realValue</span><code>Sample User</code></div>
<div><span>expect</span><code>Sample User<mark class="dbg-x">X</mark></code></div>
<div><span>operation</span><code>equal</code></div>
<p class="dbg-red"><strong>FAIL</strong>　手机读到的姓名末尾没有 X。</p>
<p class="dbg-green"><strong>PASS</strong>　恢复原期望后，两边的姓名完全一致。</p>
</div>
</fieldset>

上方切换只演示变量变化。实际排查时，按 F9 让失败报告生成，再把报告中的截图、实际值和期望值放在一起看。

- **截图里找不到联系人**，先查搜索输入、测试数据和结果加载时机。
- **截图里姓名正确，读出的值却不同**，先查元素定位和读取的属性。
- **截图和读值都符合需求，只有期望多了 X**，这时才能判断是测试数据写错了。

把调试副本的期望恢复为 `Sample User`，保存并复跑。确认两次暂停时定位的控件相同，最终断言通过。不要把人工停在断点上的时间计入应用响应时间。

## 6 恢复原来的 Agent

先让所有暂停的线程继续执行，等报告结束、手机空闲。回到 IDEA 停止 Debug，确认调试进程已退出，再按原来的工作目录和启动方式恢复普通 Agent。逐项检查收尾状态。

<div class="dbg-list">
<label><input type="checkbox">调试会话已结束，只有一个 Agent 接管手机。</label>
<label><input type="checkbox">Sonic 显示设备在线、空闲，没有运行中的套件。</label>
<label><input type="checkbox">调试用例的期望值已恢复，复跑结果符合预期。</label>
</div>

## 7 按现象排查

<details class="dbg-more">
<summary>手机在跑，IDEA 没有暂停</summary>
<p>核对实际接收任务的 Agent、设备平台和调试会话。确认点击使用了原生 click 步骤，断点处于启用状态，并且源码与运行中的构建一致。iOS 使用另一套步骤处理代码。</p>
</details>
<details class="dbg-more">
<summary>点击能停，文本断言却没停</summary>
<p>先看前一步是否已经失败。读取文本时报错可能导致方法提前返回。再检查操作是否为 equal。包含断言、普通变量比较和脚本内部断言走其他分支。</p>
</details>
<details class="dbg-more">
<summary>每点一个按钮都暂停</summary>
<p>多个按钮共用 click 方法。右键打开断点设置，在 Condition 中按实际元素名限制命中范围。假设搜索框在元素库中命名为 searchBox，可使用下面的条件。</p>
<div data-copy-code>
<pre data-language="java"><code>"searchBox".equals(des)</code></pre>
</div>
<p>如果要观察其他按钮，记得修改或移除条件。</p>
</details>
<details class="dbg-more">
<summary>切换后启动失败，或者手机一直离线</summary>
<p>先确认旧进程已退出，再检查运行目录、服务连接、USB 授权与锁屏状态。遇到未知进程占用端口时不要强停。如果现场无法恢复调试，先按第 6 节交还设备。</p>
</details>

<style>
.prose:has(.dbg-map){min-width:0;overflow-wrap:anywhere}
.prose:has(.dbg-map) h2{scroll-margin-top:1.5rem}
.dbg-map,.dbg-compare,.dbg-list{margin:1.35rem 0;padding:1rem;border:1px solid var(--line);border-radius:8px;background:var(--paper-soft);min-width:0}
.dbg-map{margin-top:0}
.dbg-map figcaption,.dbg-compare legend{font-weight:650;font-size:.9rem}
.dbg-rail{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:.75rem}
.dbg-rail a{display:grid;gap:3px;padding:.8rem;background:var(--paper);border:1px solid var(--line);border-radius:5px;text-decoration:none;color:var(--ink)}
.dbg-rail a:hover,.dbg-rail a:focus-visible{border-color:var(--accent-deep)}
.dbg-rail small{color:var(--accent-deep);font:600 .78rem/1.5 var(--mono)}
.dbg-rail span{font-size:.83rem;color:var(--ink-soft)}
.dbg-stop{margin:1.5rem 0 1rem;padding:1rem 1.15rem;background:var(--dark);border-radius:6px;color:var(--dark-ink);display:flex;flex-wrap:wrap;align-items:center;gap:.7rem}
.dbg-stop strong:before{content:"";display:inline-block;width:10px;height:10px;border-radius:50%;background:#ff816d;margin-right:10px}
.dbg-stop span{margin-left:auto;color:#ddd4bf;font:.78rem/1.5 var(--mono)}
.prose .dbg-stop code{width:100%;color:#d9f49b;border:0;background:#35352c;padding:.55rem .75rem}
.dbg-more{border-top:1px solid var(--line);padding:.8rem 0}
.dbg-more summary{color:var(--accent-deep);font-weight:600;cursor:pointer}
.dbg-more[open] summary{margin-bottom:.75rem}
.dbg-more summary:hover{text-decoration:underline}
.dbg-compare input,.dbg-list input{accent-color:var(--accent-deep);margin:0 .45rem 0 0}
.dbg-compare label{font-size:.92rem;cursor:pointer;padding:.35rem .45rem;margin-right:.5rem;border-radius:4px}
.dbg-compare input:checked+label{background:var(--ink);color:var(--paper)}
.dbg-values{background:var(--paper);padding:.8rem 1rem;margin-top:1rem;border-radius:5px}
.dbg-values>div{font: .9rem/2 var(--mono);display:grid;grid-template-columns: minmax(6rem,34%) 1fr;align-items:center}
.prose .dbg-values code{border:0;background:none;font-size:1em;padding:0}
.dbg-values mark{background:#ffd4c6;color:#8f230a;font-weight:bold}
.dbg-values p{border-top:1px solid var(--line);padding-top:.65rem;margin:.6rem 0 0}
.dbg-values .dbg-red{color:#983020}
.dbg-values .dbg-green{color:#42550c}
#dbg-fail:checked~.dbg-values .dbg-green,#dbg-pass:checked~.dbg-values .dbg-red,#dbg-pass:checked~.dbg-values .dbg-x{display:none}
.dbg-list label{cursor:pointer;display:flex;align-items:baseline;gap:.25rem;padding:.3rem 0}
.dbg-list label:has(:checked){color:var(--accent-deep)}
.prose:has(.dbg-map) pre code{white-space:pre-wrap;overflow-wrap:anywhere}
@media(max-width:40rem){.dbg-rail{grid-template-columns:1fr}.dbg-rail a{grid-template-columns:6.6rem 1fr;align-items:center;padding:.55rem}.dbg-rail span{grid-column:2}.dbg-stop span{width:100%;margin-left:0}.dbg-compare{padding:.8rem .55rem}.dbg-compare label{font-size:.82rem;margin-right:.2rem}.dbg-values{padding:.75rem}.dbg-values>div{font-size:.8rem}.prose:has(.dbg-map) td,.prose:has(.dbg-map) th{padding:.4rem;font-size:.83rem}}
@media print{.dbg-stop,.dbg-map,.dbg-compare,.dbg-more,.dbg-list{break-inside:avoid}.prose:has(.dbg-map) .snippet-bar{display:none}}
</style>
