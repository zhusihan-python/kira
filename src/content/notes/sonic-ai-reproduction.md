---
title: "重跑通过了，Bug 就真的消失了吗？"
date: "2026-12-27"
relatedProject: "sonic"
sourceNote: "下篇 · NVIDIA cuVS #2795"
summary: "搜索晚一步，旧代码也能通过。NVIDIA cuVS 团队用「定向复现」固定事件顺序，让旧版稳定报错，再用同样的条件验证修复。"
---

## cuVS 怎样让故障稳定出现

在 cuVS 的 Lucene 搜索测试里，后台正在合并几段数据，前台要搜 10 条结果。试试只改变**发出搜索请求的时机**。

<fieldset class="dr-card dr-merge">
<legend>哪种时机能区分新旧版本？</legend>
<input type="radio" name="dr-when" id="dr-during" checked><label for="dr-during">合并中途搜</label>
<input type="radio" name="dr-when" id="dr-after"><label for="dr-after">合并结束后搜</label>
<div class="dr-scene" aria-hidden="true">
<div class="dr-stages"><span>打开读取器</span><span class="dr-stop"><span class="dr-mid">暂停合并</span><span class="dr-end">继续合并</span></span><span>合并完成</span></div>
<div class="dr-axis"><i></i><i></i><i></i></div>
<span class="dr-query">发起搜索</span>
</div>
<div class="dr-out" aria-live="polite" aria-atomic="true">
<div class="dr-pair">
<div class="dr-before"><small>修复前</small><b class="dr-mid">找不到索引</b><b class="dr-end">返回 10 条</b></div>
<div><small>修复后</small><b>返回 10 条</b></div>
</div>
<div class="dr-mid">搜索赶上了合并。旧版报错，新版能搜到 10 条。这一轮能检验修复。</div>
<div class="dr-end">搜索错过了出错的那段时间。旧代码也能通过，这次结果分不出两个版本。</div>
</div>
<small>原理示意。暂停合并是测试里安排的动作。</small>
</fieldset>

**为什么早一步就报错？** 可以把搜索索引想成书的目录。[cuVS 团队排查发现](https://github.com/NVIDIA/cuvs/pull/2795)，后台合并数据时会打开一个读取器。合并用不到 GPU 搜索索引，读取器就没加载它。此时发起搜索，恰好复用了这个读取器，就会报「找不到索引」。

**怎样让搜索每次都赶上？** 团队在[回归测试](https://github.com/NVIDIA/cuvs/blob/73a4d897fc2d0ea4dc16ce05aff4edd3a381ebe4/java/cuvs-lucene/src/test/java/com/nvidia/cuvs/lucene/TestSearchSegmentsOpenedForMerge.java)里用了两个信号。

1. **读取器已打开**。后台发出这个信号，随即停下来等。测试收到信号才发起搜索，要求返回 10 条结果。
2. **可以继续合并**。测试无论成功还是报错，都会发出这个信号，放行后台。正常完成后，还要再搜一次。

这样就不用猜该等多少毫秒。机器快一点、慢一点，**打开读取器 → 搜索 → 继续合并**的顺序都一样。这就是定向复现。

**产品代码改了哪里？** 这类读取器第一次接到搜索请求时，会加载这次查询需要的索引。只用来合并数据的读取器，依然可以省掉这一步。

## 怎么知道修复真的起了作用

[cuVS 团队先缩小排查范围](https://github.com/NVIDIA/cuvs/issues/2783)，挑出容易出错的测试反复跑。找到触发顺序后，团队用上面的定向测试对照了修复前后两个版本。

<figure class="dr-evidence">
<figcaption>只看「找不到索引」这一处故障</figcaption>
<table>
<thead><tr><th scope="col">测试方式</th><th scope="col">修复前</th><th scope="col">修复后</th></tr></thead>
<tbody>
<tr><th scope="row">反复重跑<small>出现错误的轮数</small></th><td><b>17 / 853</b><small>约 2% 的轮次</small></td><td><b>0 / 809</b><small>本批未见</small></td></tr>
<tr><th scope="row">固定顺序<small>同一组测试任务</small></th><td><b>6 个都复现</b><span aria-hidden="true" class="dr-dots">● ● ● ● ● ●</span></td><td><b>6 个都通过</b><span aria-hidden="true" class="dr-dots">● ● ● ● ● ●</span></td></tr>
</tbody>
</table>
<small>第一行按轮数统计，第二行按任务统计。两行不能直接换算成提速倍数。<a href="https://github.com/NVIDIA/cuvs/pull/2795">查看修复记录与两次运行结果</a></small>
</figure>

修复前，853 轮里有 **836 轮没遇到这个错误**。单看某一次重跑，旧代码很容易过关。定向测试先证明了**它能稳定抓住旧版本的错误**，再用同一套条件验证修复，结果就更有说服力。

## 在 Sonic 里把旧请求留到最后

[上篇](/notes/sonic-ai-takeaways/)里有个怪现象。列表先预加载「七年级」，用户接着点开「四年级」。明明已经看到「四年级」，标题却又跳回了「七年级」。

我把 cuVS 团队的做法用在 Sonic 的 #296 受控实验里。先让新请求写好「四年级」，再放行旧请求。**等两个请求都处理完，标题还得是「四年级」。**

<section class="dr-card dr-lab" aria-labelledby="dr-lab-title" data-state="late">
<div class="dr-heading" id="dr-lab-title">只改返回顺序，哪次能测出问题？</div>
<div id="dr-controls" hidden>
<div class="dr-tools">
<button type="button" data-order="early">旧请求先到</button>
<button type="button" data-order="late">旧请求晚到</button>
</div>
<div class="dr-scale" aria-hidden="true"><span>0 ms</span><span>500 ms</span><span>1000 ms</span></div>
<div class="dr-track">
<label for="dr-old">旧请求 · 七年级</label><output for="dr-old" aria-live="off">800 ms</output>
<input id="dr-old" type="range" min="0" max="1000" step="10" value="800">
</div>
<div class="dr-track">
<label for="dr-new">新请求 · 四年级</label><output for="dr-new" aria-live="off">300 ms</output>
<input id="dr-new" type="range" min="0" max="1000" step="10" value="300">
</div>
</div>
<div class="dr-out" aria-live="polite" aria-atomic="true">
<div id="dr-order">四年级先到 → 七年级后到</div>
<div class="dr-pair">
<div class="dr-before"><small>原逻辑的最终标题</small><b id="dr-original">七年级 · 错</b></div>
<div><small>遵守检查后的标题</small><b id="dr-respect">四年级 · 对</b></div>
</div>
<div id="dr-reason">系统判定旧请求已过期，原逻辑却仍写入「七年级」。只要遵守这次拒绝，标题就不会被改回去。</div>
</div>
<small id="dr-caption">这是旧请求晚到时的对照。旧请求先到时，两种逻辑最终都显示「四年级」。</small>
</section>

**光看标题还差一条证据。** 假如程序把过期请求当成新请求，标题也会跳回去。要分清是哪一步出了错，得把「允许写入吗」和「实际写入了吗」两条记录放在一起。

这次复跑，记录显示「拒绝，仍写入」。输入和返回顺序都不变，只让程序在收到拒绝时跳过写入，标题就对了。**这个结果只在受控组件里验证过**，真实 App 的修复前后版本还没做过这组对照。

## 怎样写成一条回归用例

如果下次又有人改了页面加载逻辑，我希望测试能立刻发现旧毛病。我会把三个要点写进回归用例。

<div class="dr-recipe">
<div><b>触发条件</b><span>扣住七年级的回复，等四年级标题写好再放行。</span></div>
<div><b>检查时点</b><span>两个请求都处理完，再核对标题仍是四年级。</span></div>
<div><b>修复对照</b><span>旧版应复现，新版应通过。再交换顺序，确认正常流程也能过。</span></div>
</div>

写其他用例时，还有两件事容易拿不准。可以用下面的例子试一试。

<details class="dr-practice">
<summary>查什么才算真的通过？<span>MobileGym</span></summary>
<p>我从 MobileGym 借鉴了独立核对业务结果的做法。商品 100 元，用券减 20 元，没有其他费用。同一用户、同一订单，应该只扣一次 80 元。</p>
<fieldset class="dr-card dr-bill">
<legend>页面一直显示「支付成功」，换一份后台记录</legend>
<input type="radio" id="dr-one" name="dr-pay"><label for="dr-one">80 元一次</label>
<input type="radio" id="dr-full" name="dr-pay"><label for="dr-full">100 元一次</label>
<input type="radio" id="dr-twice" name="dr-pay" checked><label for="dr-twice">80 元两次</label>
<input type="radio" id="dr-unknown" name="dr-pay"><label for="dr-unknown">缺少回执</label>
<div class="dr-out" aria-live="polite">
<div class="dr-one"><b>通过</b>　只扣了一次，金额也对。</div>
<div class="dr-full"><b>失败</b>　多扣了 20 元，页面看不出来。</div>
<div class="dr-twice"><b>失败</b>　两笔共 160 元。只看单笔金额也会漏掉重复扣款。</div>
<div class="dr-unknown"><b>待核实</b>　证据不足，先查流水，避免重复提交。</div>
</div>
<small>教学模拟，未发生真实支付。</small>
</fieldset>
</details>
<details class="dr-practice">
<summary>两次超时是同一个问题吗？<span>BrowserStack</span></summary>
<p>从 BrowserStack 借鉴的历史对照方法，能帮我选择先复现哪个条件。Sonic 本机的报告 #211 找到 3 条同项目、同用例、第一处异常也相似的历史记录。它们提供排查线索，原因还得另行验证。</p>
<fieldset class="dr-card dr-hist">
<legend>最后都报「等待页面超时」，切换历史记录</legend>
<input type="radio" id="dr-offline" name="dr-past" checked><label for="dr-offline">记录 A</label>
<input type="radio" id="dr-slow" name="dr-past"><label for="dr-slow">记录 B</label>
<div class="dr-out" aria-live="polite">
<div class="dr-offline"><b>先出现设备断连</b><br>点击指令可能没送到。先查设备有没有收到点击。</div>
<div class="dr-slow"><b>先出现接口响应超时</b><br>点击已经送达。先查页面等的那条请求有没有返回。</div>
</div>
<small>两条记录为教学示例，与 #211 的原始日志无关。</small>
</fieldset>
</details>

> **把这条用例放回修复前的版本，它能稳定抓到原来的错吗？**

<style>
.prose:has(.dr-merge) {
  --dr-teal:#205b50;
  --dr-mint:#e1eee5;
  --dr-rust:#984222;
  --dr-peach:#fae7d9;
}
.wrap:has(.dr-merge) h1 { font-size:clamp(1.9rem,5vw,2.45rem); text-wrap:balance; }
.wrap:has(.dr-merge) .meta-row { column-gap:.7rem; }
.prose:has(.dr-merge) h2 { scroll-margin-top:1.2rem; text-wrap:balance; }
.prose:has(.dr-merge) h2:first-child { margin-top:0; }
.prose:has(.dr-merge) :is(p,li) strong { color:var(--ink); }
.dr-card, .dr-evidence, .dr-recipe {
  margin:1.5rem 0; padding:1.1rem; min-width:0; border:1px solid var(--line);
  border-radius:.7rem; background:var(--paper-soft); line-height:1.6;
}
.dr-card, .dr-tools, .dr-pair {
  display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.6rem;
}
.dr-card > :not(input,label) { grid-column:1/-1; }
.dr-card legend, .dr-heading, .dr-evidence figcaption { padding:0; font-size:1rem; font-weight:650; }
.dr-card legend { float:left; }
.dr-card small, .dr-evidence small { display:block; color:var(--ink-soft); font-size:.84rem; font-weight:400; }
.dr-card input[type=radio] { position:absolute; width:1px; height:1px; opacity:0; }
.dr-card input[type=radio] + label, .dr-tools button {
  display:grid; place-items:center; min-height:2.75rem; padding:.48rem .2rem;
  background:var(--paper); border:1px solid var(--line); border-radius:.4rem;
  color:var(--ink); font:550 .93rem/1.4 var(--sans); cursor:pointer; text-align:center;
}
.dr-card input[type=radio] + label:hover, .dr-tools button:hover { border-color:var(--dr-teal); }
.dr-card input:checked + label, .dr-tools button[aria-pressed=true] { background:var(--dr-teal); border-color:var(--dr-teal); color:white; }
.dr-card input:focus-visible + label, .dr-card input[type=range]:focus-visible, .dr-tools button:focus-visible {
  outline:2px solid var(--dr-teal); outline-offset:3px;
}
.dr-out { display:grid; gap:.72rem; padding:.85rem; background:var(--paper); border-radius:.48rem; font-size:.94rem; }
.dr-pair > div { display:grid; align-content:center; justify-items:center; gap:.14rem; text-align:center; padding:.65rem .2rem; background:var(--dr-mint); color:var(--dr-teal); border-radius:.4rem; }
.dr-pair b { font-size:1.08rem; }
.dr-merge:has(#dr-during:checked) .dr-before, .dr-lab[data-state=late] .dr-before { color:var(--dr-rust); background:var(--dr-peach); }
#dr-during:checked ~ * .dr-end, #dr-after:checked ~ * .dr-mid,
.dr-practice .dr-out > div { display:none; }
/* The first and third markers stay fixed as the search changes position. */
.dr-scene, .dr-stages, .dr-axis { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); text-align:center; }
.dr-scene { margin:.55rem 0 .3rem; font-size:.89rem; }
.dr-stages, .dr-axis { grid-column:1/-1; align-items:center; }
.dr-stop { font-weight:650; color:var(--dr-teal); }
.dr-axis { position:relative; height:1.6rem; }
.dr-axis::before { content:""; position:absolute; left:12.5%; right:3%; height:2px; background:linear-gradient(to right,var(--dr-teal) 59%,#b7b3a7 59%); }
.dr-axis::after { content:""; position:absolute; right:3%; width:.48rem; height:.48rem; border:solid #797365; border-width:2px 2px 0 0; transform:rotate(45deg); }
.dr-axis i { z-index:1; justify-self:center; width:.8rem; height:.8rem; background:var(--paper); border:3px solid var(--dr-teal); border-radius:50%; }
#dr-during:checked ~ .dr-scene .dr-stop { color:var(--dr-rust); }
#dr-during:checked ~ .dr-scene i:nth-child(2) {
  width:1.25rem; height:1.25rem; border:none; box-shadow:0 0 0 .18rem var(--paper-soft);
  background:linear-gradient(to right,var(--dr-rust) 30%,white 30% 44%,var(--dr-rust) 44% 56%,white 56% 70%,var(--dr-rust) 70%);
  outline:4px solid var(--dr-rust); outline-offset:-4px;
}
.dr-query {
  grid-column:2; position:relative; margin-top:.5rem; padding:.32rem 0;
  background:var(--dr-peach); color:var(--dr-rust); font-weight:650; border-radius:.3rem;
}
.dr-query::before { content:""; position:absolute; bottom:100%; height:1.36rem; left:50%; border-left:2px dashed currentColor; }
#dr-after:checked ~ .dr-scene .dr-query { grid-column:4; color:var(--dr-teal); background:var(--dr-mint); }
.dr-evidence { background:transparent; }
.prose .dr-evidence table { display:table; table-layout:fixed; margin:.85rem 0; }
.prose .dr-evidence :is(th,td) {
  padding:.6rem .3rem; font:550 .93rem/1.6 var(--sans); letter-spacing:normal; text-align:center;
  border:none; border-bottom:1px solid var(--line); vertical-align:middle; background:none;
}
.prose .dr-evidence th:first-child { width:36%; text-align:left; }
.prose .dr-evidence thead th { font-size:.84rem; padding-block:.25rem; color:var(--ink-soft); }
.dr-evidence b { font-variant-numeric:tabular-nums; font-size:1.02rem; }
.dr-evidence td:nth-child(2), .dr-twice b, .dr-full b { color:var(--dr-rust); }
.dr-evidence td:last-child, .dr-one b, .dr-hist b { color:var(--dr-teal); }
.dr-dots { display:block; font:.8rem/1.65 var(--mono); white-space:nowrap; }
.dr-lab [hidden] { display:none; }
.dr-scale, .dr-track { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; }
.dr-scale { font:.78rem var(--mono); color:var(--ink-soft); margin-top:1rem; padding-top:.6rem; border-top:1px solid var(--line); }
.dr-track { --track:var(--dr-rust); font-weight:550; font-size:.93rem; margin-top:.52rem; }
.dr-track:last-of-type { --track:var(--dr-teal); }
.dr-track output { font:600 .89rem var(--mono); color:var(--track); }
.dr-track input {
  appearance:none; width:100%; height:2.5rem; margin:0; cursor:pointer; accent-color:var(--track);
  background:linear-gradient(to right,var(--track) var(--pct),#d5cfbf var(--pct)) left center / 100% .34rem no-repeat;
}
.dr-track input::-webkit-slider-thumb {
  appearance:none; width:1.4rem; height:1.4rem; background:var(--paper); border-radius:50%; border:4px solid var(--track); box-shadow:0 1px 4px #0002;
}
.dr-track input::-moz-range-thumb {
  width:1rem; height:1rem; background:var(--paper); border-radius:50%; border:4px solid var(--track);
}
#dr-order { font-weight:650; text-align:center; }
.dr-lab[data-state=tie] .dr-pair > div { background:var(--paper-soft); color:var(--ink-soft); }
.dr-recipe { padding-block:.3rem; background:transparent; }
.dr-recipe div { display:grid; grid-template-columns:auto 1fr; padding:.8rem 0; gap:1rem; }
.dr-recipe div + div { border-top:1px solid var(--line); }
.dr-recipe b { color:var(--dr-teal); }
.dr-practice { border-block:1px solid var(--line); }
.dr-practice + .dr-practice { border-top:0; }
.dr-practice summary { font-weight:600; cursor:pointer; padding:.85rem 0; }
.dr-practice summary span { float:right; font-size:.9rem; color:var(--dr-teal); }
.dr-practice summary::marker { color:var(--dr-teal); }
.dr-practice .dr-card { margin:1rem 0; }
#dr-one:checked ~ .dr-out .dr-one, #dr-full:checked ~ .dr-out .dr-full,
#dr-twice:checked ~ .dr-out .dr-twice, #dr-unknown:checked ~ .dr-out .dr-unknown,
#dr-offline:checked ~ .dr-out .dr-offline, #dr-slow:checked ~ .dr-out .dr-slow { display:block; }
@media (min-width:38rem) {
  .dr-bill { grid-template-columns:repeat(4,minmax(0,1fr)); }
}
@media (max-width:30rem) {
  .wrap:has(.dr-merge) .meta-row { display:grid; grid-template-columns:6.8em 1fr; gap:.15rem .42rem; margin-top:.15rem; }
  .wrap:has(.dr-merge) .back-link { margin-bottom:1.25rem; }
  .dr-card, .dr-evidence { padding:.8rem; }
  .dr-out { padding:.65rem; }
  .dr-scene { font-size:.8rem; margin-inline:-.27rem; }
  .dr-pair b { font-size:.98rem; }
  .dr-pair small { font-size:.78rem; }
  .dr-practice summary span { display:block; float:none; margin-left:1.2rem; }
  .prose .dr-evidence :is(th,td) { padding-inline:.05rem; }
  .dr-evidence b { font-size:.92rem; }
  .dr-evidence table small { font-size:.73rem; }
  .dr-dots { font-size:.7rem; }
  .dr-recipe { padding-inline:.78rem; }
  .dr-recipe div { gap:.65rem; }
}
@media (forced-colors:active) {
  .dr-card input:checked + label, .dr-tools button[aria-pressed=true] { outline:3px solid Highlight; }
  .dr-track input { appearance:auto; }
}
</style>

<script>
(() => {
  const lab = document.querySelector('.dr-lab');
  const controls = lab.querySelector('#dr-controls');
  const oldRequest = lab.querySelector('#dr-old');
  const newRequest = lab.querySelector('#dr-new');
  const presets = controls.querySelectorAll('button');
  const show = (id, value) => { lab.querySelector('#dr-' + id).textContent = value; };
  function update() {
    for (const input of [oldRequest, newRequest]) {
      const time = input.valueAsNumber;
      input.style.setProperty('--pct', (time / Number(input.max) * 100) + '%');
      input.setAttribute('aria-valuetext', time + ' 毫秒');
      input.parentElement.querySelector('output').value = time + ' ms';
    }
    const delta = oldRequest.valueAsNumber - newRequest.valueAsNumber;
    const state = delta === 0 ? 'tie' : delta > 0 ? 'late' : 'early';
    for (const button of presets) {
      button.setAttribute('aria-pressed', String(button.dataset.order === state));
    }
    if (lab.dataset.state === state) return;
    lab.dataset.state = state;
    if (state === 'tie') {
      show('order', '两个回复落在同一时间刻度');
      show('original', '顺序待查');
      show('respect', '四年级 · 对');
      show('reason', '光看毫秒数分不出先后。原逻辑要查实际写入顺序。遵守检查时，两种顺序下最终标题都正确。');
    } else if (state === 'early') {
      show('order', '七年级先到 → 四年级后到');
      show('original', '四年级 · 对');
      show('respect', '四年级 · 对');
      show('reason', '新请求最后写入，两种逻辑都能通过。把旧请求拖到更晚，看看哪一种会覆盖用户的选择。');
    } else {
      show('order', '四年级先到 → 七年级后到');
      show('original', '七年级 · 错');
      show('respect', '四年级 · 对');
      show('reason', '系统判定旧请求已过期，原逻辑却仍写入「七年级」。只要遵守这次拒绝，标题就不会被改回去。');
    }
  }
  controls.addEventListener('input', update);
  for (const button of presets) {
    button.addEventListener('click', () => {
      const late = button.dataset.order === 'late';
      oldRequest.value = late ? '800' : '300';
      newRequest.value = late ? '300' : '800';
      update();
    });
  }
  update();
  show('caption', '拖动滑块，改变同一时间轴上的返回时刻。毫秒数是演示值，实验只控制先后顺序。');
  controls.hidden = false;
})();
</script>
