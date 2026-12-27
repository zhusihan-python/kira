---
title: "给 Sonic 加 AI，先防三种误判"
date: "2026-12-27"
relatedProject: "sonic"
sourceNote: "Sonic 本地增强版 · 本机验收与受控实验记录"
summary: "脚本只查「发出去没有」，发错照片也能次次通过。想让 Sonic 的结果可信，先得弄清它验了什么、点了哪里、凭什么判错。"
---

<nav class="sa-index" aria-label="三种误判与借鉴的机制">
<a href="#1-发送成功就算发对了吗"><b>漏测</b><span><strong>发错照片也能通过</strong><small>TestMu AI</small><em>找出漏掉的检查</em></span></a>
<a href="#2-找不到按钮该不该换"><b>误修</b><span><strong>点错按钮也能跑完</strong><small>Thunders</small><em>确认还是同一功能</em></span></a>
<a href="#3-什么时候才算回到顶部"><b>误报</b><span><strong>符合需求却被判错</strong><small>NVIDIA HEPH</small><em>先确认验收标准</em></span></a>
</nav>

<div id="testmu-ai-与断言审查"></div>

## 1 发送成功就算发对了吗

我在 Android 模拟器里故意让应用发出上一张照片。新消息气泡出现了，来源是相机，状态是「已发送」。原来的三项检查全过了。

<fieldset class="sa-case sa-photo">
<legend>试着换掉发出去的照片</legend>
<input type="radio" id="sa-old" name="sa-photo" checked><label for="sa-old">发成上一张</label>
<input type="radio" id="sa-new" name="sa-photo"><label for="sa-new">发对了</label>
<div class="sa-frame" aria-live="polite">
<div class="sa-pair">
<div><svg viewBox="0 0 152 88" role="img" aria-label="山峰示意图">
<defs>
<g id="sa-hills">
<rect width="152" height="88" fill="#cde0dc"/>
<circle cx="113" cy="22" r="13" fill="#fce7af"/>
<path d="M0 46L25 22L40 40L76 14L112 47L135 37L152 49V88H0Z" fill="#719a91"/>
<path d="M56 29L76 14L95 31L80 25L75 28L69 24Z" fill="#fbf6e9"/>
<path d="M0 38L27 47L44 43L101 63L152 46V88H0Z" fill="#376858"/>
<path d="M0 65Q28 54 56 66T152 61V88H0Z" fill="#9db36e"/>
<path d="M94 66Q75 72 111 88H81Q56 74 94 66Z" fill="#f8edca"/>
<path d="M14 73L20 62H16L22 50L28 62H24L31 73H24V78H21V73ZM29 72L37 56L45 72H39V77H36V72Z" fill="#224b40"/>
</g>
<g id="sa-sail">
<rect width="152" height="88" fill="#f3c39a"/>
<circle cx="40" cy="35" r="17" fill="#fff0ba"/>
<path d="M0 48Q39 41 66 49T152 41V88H0Z" fill="#548591"/>
<path d="M0 59Q38 54 66 60T152 54V88H0Z" fill="#2e6271"/>
<path d="M29 52H54M34 57H46M20 63H48M84 70H121M92 76H111" stroke="#fbe3b6" stroke-width="2" stroke-linecap="round"/>
<path d="M102 17V59" stroke="#414441" stroke-width="2"/>
<path d="M99 20L74 54H99ZM105 28L124 54H105Z" fill="#fff8e5"/>
<path d="M70 57H129L120 65H82Z" fill="#7b3828"/>
</g>
</defs>
<use href="#sa-hills"/>
</svg>这次拍的</div>
<span aria-hidden="true">→</span>
<div><svg viewBox="0 0 152 88" role="img" class="sa-if-old" aria-label="帆船示意图，上一张照片"><use href="#sa-sail"/></svg><svg viewBox="0 0 152 88" role="img" class="sa-if-new" aria-label="山峰示意图，刚拍的照片"><use href="#sa-hills"/></svg>消息里收到的</div>
</div>
<div class="sa-check"><span>只看发送状态</span><b>通过</b></div>
<div class="sa-check"><span>核对是不是同一张</span><b class="sa-if-old sa-warn">失败 · 发错了</b><b class="sa-if-new">通过 · 同一张</b></div>
</div>
<small>根据模拟器实验绘制，图片为示意。</small>
</fieldset>

**怎样发现漏测？** 我借鉴 TestMu AI 的断言审查。断言就是用例判断对错的条件。审查时我会反过来问，哪种错误能让脚本照样报「通过」？

**怎样补上这道检查？** 借鉴 MobileGym 的独立验证思路，我在发送前记下拍摄标识和像素，再和消息实际引用的照片比对。这样就能查出「发错了」，即使聊天页一直显示「已发送」。

<div id="thunders-与定位自愈"></div>

## 2 找不到按钮该不该换

每次按钮编号一变，就得手动改脚本。用例多了，维护很费时。但让脚本自动点名字最像的按钮，也可能测错功能。

比如要切换应用界面的语言。「应用语言」和「翻译语言」都列着英语和阿拉伯语，**只查列表，点错了也可能通过。**

<fieldset class="sa-case sa-buttons">
<legend>改版后，原来的按钮怎么了？</legend>
<input type="radio" id="sa-id" name="sa-button"><label for="sa-id">只换编号</label>
<input type="radio" id="sa-move" name="sa-button"><label for="sa-move">改名移位</label>
<input type="radio" id="sa-gone" name="sa-button" checked><label for="sa-gone">入口删除</label>
<div class="sa-frame" aria-live="polite">
<div class="sa-targets">
<div><small>原来要找</small><strong>应用语言</strong></div>
<span aria-hidden="true">→</span>
<div><small>改版后可见</small><strong class="sa-if-id">应用语言</strong><strong class="sa-if-move">菜单显示语种</strong><strong class="sa-if-gone">翻译语言</strong></div>
</div>
<div class="sa-response sa-if-id"><b>推荐原按钮</b>名称、位置和用途都没变。这组 6 例，规则全部找对。</div>
<div class="sa-response sa-if-move"><b>停下核对</b>功能还在，但名字和位置都变了。这组 6 例均未推荐。</div>
<div class="sa-response sa-if-gone"><b>保留失败</b>翻译消息无法改变界面语言。这组 6 例均未推荐，规则也没能确认功能已删除。</div>
</div>
<small>18 个模拟场景，仅验证离线规则推荐。未调用模型、操作真机或写回脚本。</small>
</fieldset>

借鉴 **Thunders**，我把自动修复分成几步。先回放原步骤，找不到按钮时比对名称、位置等特征，规则拿不准时再请 AI 推荐。

**按钮可以重新找，验收标准不能降。** 没有可靠候选就停下。即便找到候选，也要按原要求验证、经人审核后再更新脚本。Sonic 目前只验证了规则推荐。

<div id="nvidia-heph-与用例生成"></div>

## 3 什么时候才算回到顶部

用例 #13 要求每轮性能测量都从目录顶部开始。刚返回目录时如果偏了一点，允许滑动一次。可一旦 AI 把要求写成「返回时自动回顶」，同一次操作就会得到相反的结论。

<fieldset class="sa-case sa-timing">
<legend>操作完全相同，只换验收条件</legend>
<input type="radio" id="sa-now" name="sa-time" checked><label for="sa-now">返回时必须到顶</label>
<input type="radio" id="sa-later" name="sa-time"><label for="sa-later">测量前到顶即可</label>
<div class="sa-frame" aria-live="polite">
<div class="sa-timeline">
<div class="sa-first"><small>刚返回目录</small><strong>没在顶部</strong></div>
<span>滑动一次</span>
<div class="sa-last"><small>测量开始前</small><strong>回到顶部</strong></div>
</div>
<div class="sa-response sa-if-now"><b class="sa-warn">误报失败</b>检查得太早，把允许的那次滑动也判错了。</div>
<div class="sa-response sa-if-later"><b>符合要求</b>测量前已经到顶，可以从相同位置开始。</div>
</div>
<small>用例 #13 的验收示例，假设目录内容完整。</small>
</fieldset>

一个未经确认的条件，可能让整批用例误报。我从 **NVIDIA HEPH** 借鉴了「先定标准，再生成步骤」的做法。

Sonic 先列出现有检查，由测试人员（QA）确认**什么时候看、要看到什么、允许怎样补救**。确认只对当前版本有效，依据变了就重审。

<div id="从验证结果到复现故障"></div>

## 为什么重跑一次就好了

**先查是不是老问题。** 两份报告都以「超时」结束，出错的起点却可能不同。借鉴 TestMu AI，Sonic 先用规则找到第一处异常，再借鉴 **BrowserStack**，查同项目、同用例里有类似首错的记录。报告 #211 就找到了 3 条线索。没有进一步证据，原因仍然待查。

**再让故障稳定重现。** 比如先加载七年级，再点选四年级。网络快慢会影响哪条回复先到。我借鉴 **NVIDIA cuVS 团队**的做法，固定返回顺序，验证是不是旧请求覆盖了新标题。

<fieldset class="sa-case sa-order">
<legend>最后点了四年级，会显示什么？</legend>
<input type="radio" id="sa-late" name="sa-order" checked><label for="sa-late">旧请求晚到</label>
<input type="radio" id="sa-early" name="sa-order"><label for="sa-early">旧请求先到</label>
<div class="sa-frame" aria-live="polite">
<div class="sa-arrivals">
<div><small>先显示</small><strong class="sa-if-late">四年级</strong><strong class="sa-if-early">七年级</strong></div>
<span aria-hidden="true">→</span>
<div><small>最终标题</small><strong class="sa-if-late sa-warn">七年级</strong><strong class="sa-if-early">四年级</strong></div>
</div>
<div class="sa-response sa-if-late"><b class="sa-warn">复现错误</b>旧请求把刚写对的标题覆盖了。</div>
<div class="sa-response sa-if-early"><b>这次正常</b>新请求最后写入，错误没有暴露。</div>
</div>
<small>受控组件中，阻止旧请求写入后，标题恢复正确。真实版本仍待验证。</small>
</fieldset>

<div id="ai-多帮了多少忙"></div>

## AI 在哪里帮得上忙

在另一次审查中，AI 提议多做一步。**取消拍照后重新打开相机，旧预览会不会回来？** 我们据此在模拟器里注入故障。原检查漏掉了它，多走这一步就能发现。

另一场对照实验中，一名试用者做了 6 对诊断题。按「第一次检查就能排除错误解释」计分，**规则组和 AI 辅助组都是 5/6**。目前还不能证明 AI 能稳定节省排障时间或多发现线上缺陷。

> **让 AI 找反例、提建议，让 Sonic 按确认过的规则执行和判定，QA 掌握最终审核权。**

[Sonic 本地增强版](/notes/sonic-enhanced-guide/)已接入失败诊断、历史先例、断言审查和步骤说明签核。通用用例生成、生产级自愈和完整重试审计仍待实现。

<style>
/* Keep the controls and diagrams local to this article. */
.prose:has(.sa-index) {
  --sa-green: #215c4d;
  --sa-mint: #e4eee4;
  --sa-rust: #9e421d;
  --sa-warm: #f8e8dc;
}
.wrap:has(.sa-index) h1 { text-wrap:balance; }
.wrap:has(.sa-index) .meta-row { column-gap: .7rem; }
.sa-index { border-block: 1px solid var(--line); }
.sa-index a {
  display: grid; grid-template-columns: auto 1fr auto; align-items: center;
  gap: .85rem; text-decoration: none; padding: .78rem .65rem; color: var(--ink);
}
.sa-index a + a { border-top: 1px solid var(--line); }
.sa-index a::after { content: "↓"; font-size: 1.2rem; color: var(--sa-green); }
.sa-index a:hover, .sa-index a:focus-visible { background: var(--paper-soft); }
.sa-index b { color: var(--sa-rust); background: var(--sa-warm); font-size: .88rem; padding: .23rem .5rem; border-radius: .35rem; }
.sa-index span { display:grid; grid-template-columns: 1fr auto; align-items:center; }
.sa-index em { grid-column:2; grid-row:1 / 3; }
.sa-index small { display:block; color: var(--ink-soft); font-size: .85rem; }
.sa-index em { font-size: .94rem; color: var(--sa-green); font-weight: 600; font-style: normal; }
.prose:has(.sa-index) h2 { scroll-margin-top: 1.2rem; }
.prose:has(.sa-index) p strong, .prose:has(.sa-index) li strong { color: var(--ink); }
/* Each case keeps its question, selector and result together. */
.sa-case {
  min-width: 0; margin: 1.4rem 0; padding: 1.1rem; border: 1px solid var(--line);
  border-radius: .7rem; background: var(--paper-soft);
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem;
}
.sa-buttons { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.sa-case legend, .sa-case .sa-frame, .sa-case > small { grid-column: 1 / -1; }
.sa-case legend { float: left; padding: 0; font-weight: 650; }
.sa-case input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.sa-case label {
  padding: .58rem .25rem; background: var(--paper); font-size: .92rem; line-height: 1.4;
  min-height: 2.75rem; display: grid; align-items: center; text-align: center; border: 1px solid var(--line);
  border-radius: .4rem; cursor: pointer; font-weight: 550; text-wrap: balance;
}
.sa-case label:hover { border-color: var(--sa-green); }
.sa-case input:focus-visible + label { outline: 2px solid var(--sa-green); outline-offset: 2px; }
.sa-case input:checked + label { background: var(--sa-green); border-color: var(--sa-green); color: #fff; font-weight: 650; }
.sa-case small { font-size: .82rem; line-height: 1.6; color: var(--ink-soft); }
.sa-frame { margin-top: .2rem; border: 1px solid var(--line); border-radius: .5rem; padding: .9rem 1rem; background: var(--paper); font-size: .94rem; }
.sa-pair, .sa-targets, .sa-timeline, .sa-arrivals {
  display: grid; grid-template-columns: minmax(0,1fr) auto minmax(0,1fr);
  gap: .55rem; align-items: center; text-align: center; padding: .2rem 0 .85rem;
}
.sa-frame strong, .sa-frame b { color: var(--sa-green); }
.sa-frame .sa-warn, .sa-if-gone b, .sa-if-move b { color: var(--sa-rust); }
.sa-pair > span, .sa-targets > span, .sa-arrivals > span { color: var(--muted); font-size: 1.5rem; }
.sa-pair > span { padding-bottom: 1.6rem; }
.sa-pair > div { color: var(--ink-soft); font-size: .88rem; }
.sa-pair svg { display: block; border-radius: .45rem; width: 100%; max-width: 10rem; margin: 0 auto .25rem; }
.sa-check { display: flex; justify-content: space-between; align-items: baseline; gap: .5rem; border-top: 1px solid var(--line); padding-top: .55rem; }
.sa-check + .sa-check { margin-top: .55rem; }
.sa-targets small, .sa-arrivals small, .sa-timeline small { display: block; }
.sa-targets strong, .sa-arrivals strong, .sa-timeline strong { display: block; color: var(--ink); font-size: 1.08rem; }
.sa-targets div:last-child strong { color: var(--sa-green); }
.sa-targets div:last-child :is(.sa-if-gone, .sa-if-move) { color: var(--sa-rust); }
.sa-response { border-top: 1px solid var(--line); padding-top: .8rem; color: var(--ink-soft); }
.sa-response b { margin-right: .65rem; }
.sa-timeline > div { padding: .6rem .2rem; border: 1px solid var(--line); border-radius: .45rem; }
.sa-timeline > span { color: var(--ink-soft); font-size: .8rem; }
.sa-timeline > span::after { content: "⟶"; display: block; line-height: .9; font-size: 1.25rem; }
#sa-now:checked ~ .sa-frame .sa-first { border-color: var(--sa-rust); background: var(--sa-warm); }
#sa-later:checked ~ .sa-frame .sa-last { border-color: var(--sa-green); background: var(--sa-mint); }
/* All four comparisons also work with scripting turned off. */
#sa-old:checked ~ .sa-frame .sa-if-new, #sa-new:checked ~ .sa-frame .sa-if-old,
#sa-id:not(:checked) ~ .sa-frame .sa-if-id, #sa-move:not(:checked) ~ .sa-frame .sa-if-move,
#sa-gone:not(:checked) ~ .sa-frame .sa-if-gone, #sa-now:checked ~ .sa-frame .sa-if-later,
#sa-later:checked ~ .sa-frame .sa-if-now, #sa-early:checked ~ .sa-frame .sa-if-late,
#sa-late:checked ~ .sa-frame .sa-if-early { display: none; }
@media (max-width: 36rem) {
  .wrap:has(.sa-index) .back-link { margin-bottom: 1.1rem; }
  .wrap:has(.sa-index) .meta-row { display:grid; grid-template-columns:auto 1fr; gap:.2rem .7rem; margin:.3rem 0; font-size:.78rem; }
  .wrap:has(.sa-index) .meta-row:first-of-type { margin-top:.6rem; }
  .wrap:has(.sa-index) .lead { font-size:1rem; margin:.8rem 0; }
  .sa-index { margin-top:-1.1rem; }
  .sa-index a { padding: .6rem .1rem; gap: .5rem; }
  .sa-index span { display: block; line-height: 1.5; }
  .sa-index strong { display:block; font-size: .97rem; }
  .sa-index small, .sa-index em { display:inline; font-size:.8rem; }
  .sa-index em::before { content:" · "; color:var(--muted); }
  .sa-index b { font-size: .82rem; padding:.24rem .38rem; }
  .sa-case { padding: .8rem; gap: .5rem .35rem; }
  .sa-case label { font-size: .86rem; padding: .5rem .12rem; }
  .sa-frame { padding: .7rem; font-size: .9rem; }
  .sa-pair, .sa-targets, .sa-timeline, .sa-arrivals { gap: .25rem; }
  .sa-targets strong, .sa-arrivals strong, .sa-timeline strong { font-size: .97rem; }
  .sa-case small { font-size: .79rem; }
}
</style>
