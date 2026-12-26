---
title: "我的思维方式，从三条支路讲起"
date: "2026-12-26"
relatedProject: "学习与思考"
sourceNote: "个人思维笔记 · 数学结构、知识重构与实践验证"
summary: "三条支路，为什么两个数就够了？我喜欢从这样的小问题出发，先动手试，再找规律，最后换一道题检验自己。"
---

## 从三条支路说起

想象水在 A 和 B 之间循环。没有外来的水，水也不会在两头积起来。上路每秒送到 B 两升，下路再送三升。**中路每秒要送回多少水？**

<figure class="flow-lab mt-figure" id="flow-lab">
<figcaption><strong>水从哪儿来，又往哪儿去</strong><small>升 / 秒</small></figcaption>
<svg viewBox="0 0 360 185" class="mt-map" aria-hidden="true">
<defs>
<path id="pipe-up" d="M33 92V47Q33 24 56 24H304Q327 24 327 47V92"/>
<path id="pipe-down" d="M33 92V137Q33 160 56 160H304Q327 160 327 137V92"/>
<path id="pipe-middle" d="M327 92H33"/>
<path id="arrow-right" d="M-9 -7L2 0L-9 7Z"/>
</defs>
<g class="mt-channel" data-channel="up">
<use href="#pipe-up"/><use href="#pipe-up" class="mt-trace"/>
<use href="#arrow-right" transform="translate(275 24)" class="mt-point"/>
<rect x="125" y="7" width="110" height="34" rx="17"/>
<text x="180" y="30">上路　<tspan data-num="up">2</tspan></text>
</g>
<g class="mt-channel" data-channel="down">
<use href="#pipe-down"/><use href="#pipe-down" class="mt-trace"/>
<use href="#arrow-right" transform="translate(275 160)" class="mt-point"/>
<rect x="125" y="143" width="110" height="34" rx="17"/>
<text x="180" y="166">下路　<tspan data-num="down">3</tspan></text>
</g>
<g class="mt-channel mt-back" data-channel="back">
<use href="#pipe-middle"/><use href="#pipe-middle" class="mt-trace"/>
<use href="#arrow-right" transform="translate(85 92) rotate(180)" class="mt-point"/>
<rect x="125" y="75" width="110" height="34" rx="17"/>
<text x="180" y="98">中路　<tspan data-num="back">5</tspan></text>
</g>
<g fill="var(--ink)"><circle cx="33" cy="92" r="18"/><circle cx="327" cy="92" r="18"/></g>
<g fill="var(--paper)"><text x="33" y="98">A</text><text x="327" y="98">B</text></g>
</svg>
<div class="mt-controls" hidden>
<label>上路<input type="range" id="flow-up" min="0" max="5" value="2"><b aria-hidden="true" data-num="up">2</b></label>
<label>下路<input type="range" id="flow-down" min="0" max="5" value="3"><b aria-hidden="true" data-num="down">3</b></label>
</div>
<div class="mt-result" role="status" aria-atomic="true"><strong><span data-num="up">2</span> + <span data-num="down">3</span> = <span data-num="back">5</span></strong><span id="flow-reading">中路每秒送回 5 升</span></div>
<div class="mt-hint" hidden><span>上路调到 4，中路会怎样？</span><button type="button">复原</button></div>
</figure>

B 收到多少，就得送回多少。图里有三个读数，**只要定下其中两个，第三个就跟着定了。**

我学一个新概念，喜欢先找一个能用常识回答的问题。接着找结构、试着自己推导，最后换个情境检验直觉。沿着这张图走五步，就能从「水往哪里流」走到线性代数里的「基」。

<div id="1-先找对象和约束"></div>

## 1 为什么只用两个数

**先问什么条件不能破坏。** 这道题里，我可以暂时不管水管有多粗，只看 B 这一头。每秒流进来的水，必须等于流出去的水。这就是守恒。

<figure class="mt-count" aria-label="三个流量，一条独立约束，两个自由度">
<div><b>3</b>个流量</div><span>−</span><div><b>1</b>条约束</div><span>=</span><div><b>2</b>个自由度</div>
</figure>

为什么只有一条条件？换到 A 那头再数一遍，B 收到的正好是 A 送出的，B 送回的正好是 A 收到的。我们只是把同一笔账核对了两次。

**能独立选几个数，就有几个自由度**。如果问题换成「打开水泵后，水实际流得多快」，光靠守恒就不够了，还得知道水泵的驱动和管道的阻力。

这就是我的结构化思考习惯。先弄清楚研究对象、它们的关系，以及哪些条件限制了它们。要研究变化，再问系统如何随时间演化。

<details class="mt-more">
<summary>换到别的领域，我会先看什么</summary>

| 具体问题 | 可以从哪种数学结构入手 |
| --- | --- |
| 神经元如何传递信号 | 用加权有向多重图描述连接，用动力系统描述状态变化 |
| 怎样比较不同交易日的成交记录 | 把成交量按时间对齐成函数，研究函数空间中的差异与统计规律 |
| 电路里有多少独立回路 | 研究图的圈空间，找出一组基 |
| 怎样描述物体的位置和速度 | 用构型空间记录位置与姿态，用切丛把构型和相应的速度放在一起 |
| 弦的形状如何随时间变化 | 把弦的形状看作函数，研究无穷维空间上的算子演化 |
| 行业之间如何相互供应 | 用非负矩阵表示投入系数，研究相应的线性映射 |
| 不同观察者怎样描述同一事件 | 从事件集合与坐标变换入手，寻找变换下的不变量 |

</details>

<div id="2-在不同表示中寻找不变量"></div>

## 2 换个记法看什么不变

把水管换成导线，把水流换成电流。只要节点没有电荷积累，也没有外部电流注入，流入和流出依然相等。**两个领域，共用一条守恒关系。**

反过来，同一股水流，可以有不同的记法。看最初那个例子，中路每秒从 B 向 A 送回五升水。试着换一下哪边算正方向。

<fieldset class="mt-sign mt-figure">
<legend>中路朝哪边流算正数</legend>
<input type="radio" name="positive-flow" id="positive-right" checked><label for="positive-right">A → B 算正</label>
<input type="radio" name="positive-flow" id="positive-left"><label for="positive-left">B → A 算正</label>
<svg viewBox="0 0 340 122" class="mt-map" aria-hidden="true">
<text x="170" y="23" class="mt-caption">规定的正方向</text>
<path d="M62 42H278" stroke="#716c61" stroke-dasharray="5 4" stroke-width="2"/>
<use class="mt-right" href="#arrow-right" transform="translate(278 42)" fill="#716c61"/>
<use class="mt-left" href="#arrow-right" transform="translate(62 42) rotate(180)" fill="#716c61"/>
<path d="M62 78H278" stroke="var(--return)" stroke-width="4"/>
<use href="#arrow-right" transform="translate(62 78) rotate(180) scale(1.25)" fill="var(--return)"/>
<text x="170" y="109" fill="var(--return)">实际水流</text>
<circle cx="32" cy="60" r="17"/><circle cx="308" cy="60" r="17"/>
<g fill="var(--paper)"><text x="32" y="66">A</text><text x="308" y="66">B</text></g>
</svg>
<div class="mt-result" aria-live="polite">
<span class="mt-right">方向相反，记作 <strong>−5</strong></span>
<span class="mt-left">方向相同，记作 <strong>+5</strong></span>
</div>
</fieldset>

数字变了，水没有掉头。换一种记法仍保持不变的量，数学上叫作**不变量**。在这里，流量大小和自由度都没变。

<details class="mt-more">
<summary>对照两种记法写出方程</summary>

把上、中、下三路的读数依次写成 x、y、z。上路和下路始终以 A 到 B 为正。

| 中路的正方向 | 三个读数 | 守恒方程 |
| --- | --- | --- |
| A → B | (2, −5, 3) | x + y + z = 0 |
| B → A | (2, 5, 3) | x − y + z = 0 |

两行代入后都是 2 − 5 + 3 = 0。后文统一用第一行的记法。

</details>

<div id="3-从原始问题重构一组基"></div>

## 3 两个旋钮怎样管三条路

假设我想给这张图做个控制面板，怎么调都得守恒。

如果三条支路各装一个独立旋钮，我只把上路从 2 调到 4，中路仍然送回 5，下路仍然送来 3，B 就会每秒多出两升水。

换个办法。**让一个旋钮管一整条回路。** 每送出去一份，就沿中路送回来一份。

<figure class="mt-figure mt-add">
<figcaption><strong>把两条回路叠在一起</strong><small>升 / 秒</small></figcaption>
<svg width="0" height="0" class="mt-defs" aria-hidden="true">
<defs>
<g id="mini-up"><path d="M14 60V38Q14 19 33 19H93Q112 19 112 38V60"/><path class="mt-tip" d="M91 13L100 19L91 25Z"/></g>
<g id="mini-down"><path d="M14 60V82Q14 101 33 101H93Q112 101 112 82V60"/><path class="mt-tip" d="M91 95L100 101L91 107Z"/></g>
<g id="mini-return"><path d="M14 60H112"/><path class="mt-tip" d="M35 54L26 60L35 66Z"/></g>
<g id="mini-nodes"><circle cx="14" cy="60" r="10"/><circle cx="112" cy="60" r="10"/><text x="14" y="65">A</text><text x="112" y="65">B</text></g>
</defs>
</svg>
<div class="mt-sum">
<div>上回路
<svg viewBox="0 0 126 120" aria-hidden="true">
<path class="mt-off" d="M14 60V82Q14 101 33 101H93Q112 101 112 82V60"/><use href="#mini-up"/><use href="#mini-return" class="mt-reverse"/><use href="#mini-nodes" class="mt-nodes"/>
<text x="63" y="26">2</text><text x="63" y="67" class="mt-reverse">2</text>
</svg>
<small>送 2 回 2</small></div>
<b>+</b>
<div>下回路
<svg viewBox="0 0 126 120" aria-hidden="true">
<path class="mt-off" d="M14 60V38Q14 19 33 19H93Q112 19 112 38V60"/><use href="#mini-down"/><use href="#mini-return" class="mt-reverse"/><use href="#mini-nodes" class="mt-nodes"/>
<text x="63" y="108">3</text><text x="63" y="67" class="mt-reverse">3</text>
</svg>
<small>送 3 回 3</small></div>
<b>=</b>
<div>合起来
<svg viewBox="0 0 126 120" aria-hidden="true">
<use href="#mini-up"/><use href="#mini-down"/><use href="#mini-return" class="mt-reverse"/><use href="#mini-nodes" class="mt-nodes"/>
<text x="63" y="26">2</text><text x="63" y="108">3</text><text x="63" y="67" class="mt-reverse">5</text>
</svg>
<small>中路回 5</small></div>
</div>
</figure>

开头的滑块只演示了向右送水的情况。现在想象旋钮还能反着转，让水反向循环。我会问两个问题。

- **够用吗？** 只要告诉我上路和下路的流量及方向，我就能调出对应的状态，中路会自动补足差额。这叫**张成**。
- **有多余的吗？** 上路只能靠第一个旋钮调，下路只能靠第二个。拿走任何一个，都有些状态调不出来。这叫**线性无关**。

每个旋钮转动一个单位，都会让三条支路的读数发生一组固定的变化。这两组变化既够用，又没有多余，就构成了这个流量空间的一组**基**。

<details class="mt-more">
<summary>把两个旋钮写成向量，独立推导一次</summary>

三个数按上、中、下排序，以 A 到 B 为正。旋钮各调高一个单位，效果分别是

- 上回路 **u = (1, −1, 0)**，上路送一份，中路回一份。
- 下回路 **v = (0, −1, 1)**，下路送一份，中路回一份。

把两个旋钮调到 a 和 b。允许负数表示反向循环。将两组变化逐项相加，得到

<p class="mt-equation">a u + b v = (a, −a − b, b)</p>

**证明张成。** 取任意满足 x + y + z = 0 的流量 (x, y, z)。令 a = x、b = z，中路就等于 −x − z，也就是 y。每个符合条件的状态都能表示。

**证明线性无关。** 假设 a u + b v = 0。看第一项得 a = 0，看第三项得 b = 0。只有把两个系数都设为零，才能得到零向量。

从几何上看，所有满足 x + y + z = 0 的点在三维空间中组成一个过原点的平面。u 和 v 给了我们平面内两个不平行的方向。

</details>

这就是我理解的**从第一性原理出发，重构知识**。从守恒出发，我先发现三个独立旋钮会出错，再想出用回路控制流量的办法。等我翻回教科书，就知道定义里的每个条件在解决什么了。


<div id="4-在公式和直觉之间往返"></div>

## 4 堵住中路还能循环吗

我检验自己有没有学懂，常用的办法是**改掉一个条件，先预测结果，再动笔验证**。

现在堵住中路。假定上路每秒仍从 A 向 B 送两升水。下路的水往哪边流？还能随意调节它吗？

<details class="mt-more mt-answer">
<summary>看水怎么绕回来</summary>
<figure class="mt-figure">
<svg viewBox="0 0 360 154" class="mt-map" role="img" aria-label="上路向右送两升，中路封闭，下路向左送回两升">
<path class="mt-pipe" d="M33 77V46Q33 23 56 23H304Q327 23 327 46V77"/>
<use href="#arrow-right" transform="translate(275 23)" fill="var(--out)"/>
<path class="mt-pipe mt-reverse" d="M33 77V108Q33 131 56 131H304Q327 131 327 108V77"/>
<use href="#arrow-right" transform="translate(85 131) rotate(180)" fill="var(--return)"/>
<path d="M33 77H327" stroke="#b3ad9e" stroke-dasharray="5 4" stroke-width="3"/>
<circle cx="33" cy="77" r="18"/><circle cx="327" cy="77" r="18"/>
<g fill="var(--paper)"><text x="33" y="83">A</text><text x="327" y="83">B</text></g>
<g class="mt-overlay"><text x="180" y="29">上路送去 2</text><text x="180" y="83" fill="var(--muted)">× 中路封闭</text><text x="180" y="137" fill="var(--return)">下路送回 2</text></g>
</svg>
<figcaption>两条路，一去一回，有 <strong>1 个自由度</strong></figcaption>
</figure>

中路流量为零，下路必须改成从 B 流向 A，每秒两升。你只要调上路，下路就得跟着变。在原来三个读数的位置写下来，就是 **(2, 0, −2)**。

把 2 换成任意数 a，就得到全部可能的状态 **(a, 0, −a)**。原来需要两个独立旋钮，现在一个就够了。

</details>

能从图写出方程，也能从方程想出一幅没见过的图，我才敢说自己理解了。

<details class="mt-more">
<summary>我用来检查理解的六个问题</summary>

| 层次 | 我能做到吗 |
| --- | --- |
| 直观 | 遮住中路，预测水流的方向和大小 |
| 语言 | 给没学过线性代数的人讲清楚为什么两个旋钮就够了 |
| 形式 | 写出解空间和基的定义 |
| 逻辑 | 证明这两个向量既能张成解空间，又线性无关 |
| 几何 | 解释为什么原来的解是一个平面，堵住中路后变成一条直线 |
| 应用 | 给堵住中路的管网重新设计控制面板 |

</details>

<div id="5-回到现实检验价值"></div>

## 5 怎样才算真的学会了

这篇文章里有一张能调流量的图。作为开发者，我想知道，花时间做这张图，到底有没有帮助读者学会独立思考？

先试一道新题。**在原来的三条支路旁再接一条，一共需要几个独立旋钮？** 在看答案之前，试着自己画出每个旋钮控制的回路。

<details class="mt-more mt-answer">
<summary>展开第四条支路，核对你的设计</summary>
<figure class="mt-figure">
<svg viewBox="0 0 360 198" class="mt-map" role="img" aria-label="三条支路分别向右送一升、两升和三升，第四条支路向左送回六升">
<g class="mt-pipe"><path d="M33 99V47Q33 24 56 24H304Q327 24 327 47V99"/><path d="M33 99Q33 74 58 74H302Q327 74 327 99"/><path d="M33 99Q33 124 58 124H302Q327 124 327 99"/></g>
<path d="M33 99V151Q33 174 56 174H304Q327 174 327 151V99" class="mt-pipe mt-reverse"/>
<g fill="var(--out)"><use href="#arrow-right" transform="translate(275 24)"/><use href="#arrow-right" transform="translate(275 74)"/><use href="#arrow-right" transform="translate(275 124)"/></g>
<use href="#arrow-right" transform="translate(85 174) rotate(180)" fill="var(--return)"/>
<circle cx="33" cy="99" r="18"/><circle cx="327" cy="99" r="18"/>
<g fill="var(--paper)"><text x="33" y="105">A</text><text x="327" y="105">B</text></g>
<g class="mt-overlay"><text x="180" y="30">送去 1</text><text x="180" y="80">送去 2</text><text x="180" y="130">送去 3</text><text x="180" y="180" fill="var(--return)">送回 6</text></g>
</svg>
<figcaption>四条路，一条返回，有 <strong>3 个自由度</strong></figcaption>
</figure>

选一条路让水返回。其余三条各配一个旋钮，每个旋钮都让水沿自己那条路去，再沿公共通道回。图中每秒送去 1、2、3 升，返回通道就得送回 6 升。

换一条路作返回通道也行。四个流量受一条独立的守恒条件限制，所以只需要三个独立的数。

</details>

如果要验证图解的效果，我会让两组起点接近的读者分别看静态图和交互图。学习时间相同，撤掉材料后做同一道新题。先看答对率和解释是否完整，隔几天再换道题，看他们能否独立解决。

这是我设想的实验，还没有做过。等有了结果，才好判断学习效果是否值得投入制作和维护成本。

<details class="mt-more">
<summary>换到其他项目，我怎样判断有没有用</summary>

- **脑科学。** 研究结果能改善哪一项具体的医疗决策？验证和使用的成本有多高？
- **金融数学。** 换一段样本、计入交易成本以后，统计规律还成立吗？
- **AI 模型。** 接入后，用户能多完成多少任务？要多等多久、花多少钱？

把理论做成工具后，我会继续追问，谁会用它？它让哪件事变得更容易？怎么知道改善来自它？

</details>

## 把五种思维连起来

下次遇到一个新问题，我会沿着这五个问题再走一遍。

<figure class="thinking-loop">
<ol>
<li><strong>找结构</strong><span>对象怎么联系？哪些条件必须满足？<small>从三条支路里找出一条守恒关系。</small></span></li>
<li><strong>找共性</strong><span>换个领域、换种记法，什么还成立？<small>水流换成电流，流入和流出仍然相等。</small></span></li>
<li><strong>重构知识</strong><span>合上书，我能自己想出这个概念吗？<small>从两个旋钮推导出基的定义。</small></span></li>
<li><strong>检验直觉</strong><span>改掉一个条件，我能预测结果吗？<small>封掉中路，想象水怎样绕回来。</small></span></li>
<li><strong>验证价值</strong><span>用过这个工具，能独立解决新问题吗？<small>拿走原图，再试四条支路。</small></span></li>
</ol>
<figcaption>↺　结果出乎意料？回头检查假设。</figcaption>
</figure>

<details class="mt-more">
<summary>把这五步拆成八种可以单独练习的能力</summary>

| 思维维度 | 核心追求 |
| --- | --- |
| 结构化思维 | 看清本质 |
| 统一性思维 | 发现共性 |
| 第一性原理思维 | 追溯根源 |
| 知识重构思维 | 独立推导 |
| 直观化思维 | 深入理解 |
| 跨学科思维 | 迁移知识 |
| 工程化思维 | 实现理论 |
| 价值导向思维 | 创造价值 |

</details>

回头看那三条支路，我在三个角色之间来回切换。作为**数学研究者**，我想证明两个旋钮足够。作为**科学探索者**，我想知道改变条件会怎样。作为**产品开发者**，我关心读者关掉页面以后，能否自己画出第四条支路。

> **从具体中抽象，在抽象中寻找统一，从原理出发重构知识，用直观深化理解，再回到现实创造价值。**

<style>
/* Shared diagram palette and typography */
.prose:has(.flow-lab) { --out:#226653; --return:#a14721; --faint:#cfc9b9; --panel:#f4f0e6; }
.prose:has(.flow-lab) h2:first-child { margin-top: 0; }
.prose:has(.flow-lab) p strong { color:var(--ink); }
.prose:has(.flow-lab) table { display:table; }
.mt-figure, .thinking-loop, .mt-count { margin:1.4rem 0; border:1px solid var(--line); border-radius:.65rem; background:var(--panel); }
.mt-figure { padding:1rem 1.25rem; min-width:0; text-align:center; font-variant-numeric:tabular-nums; }
.mt-figure figcaption { font-size:.94rem; text-wrap:balance; }
.mt-figure figcaption strong { white-space:nowrap; }
.mt-figure figcaption:has(small) { display:flex; gap:.25rem 1rem; flex-wrap:wrap; align-items:baseline; justify-content:space-between; }
.mt-figure small, .mt-hint { color:var(--ink-soft); font-size:.84rem; }
.mt-map { display:block; width:100%; max-width:26rem; margin:.5rem auto; fill:var(--ink); font-size:17px; text-anchor:middle; font-weight:650; }
.mt-map .mt-caption { fill:var(--ink-soft); font-weight:500; }
.mt-map .mt-overlay { fill:var(--out); paint-order:stroke; stroke:var(--panel); stroke-width:12; stroke-linejoin:round; }
.mt-channel, .mt-pipe { color:var(--out); fill:none; stroke:currentColor; stroke-width:4.5; stroke-linecap:round; }
.mt-back, .mt-reverse { color:var(--return); }
.mt-channel rect { stroke:none; fill:#dfeae0; }
.mt-back rect { fill:#f7e2d3; }
.mt-channel .mt-point, .mt-channel text { stroke:none; fill:currentColor; }
.mt-channel.is-dry { color:var(--faint); stroke-width:2.5; }
.mt-channel.is-dry text { fill:var(--ink-soft); }
.mt-channel.is-dry rect { fill:#e7e4dc; }
.mt-channel.is-dry .mt-point, .mt-channel.is-dry .mt-trace { display:none; }
.mt-trace { stroke:#fff; stroke-width:2.5; stroke-dasharray:2 22; opacity:0; }
@media (prefers-reduced-motion:no-preference) {
  .mt-channel.is-moving .mt-trace { animation:mt-stream 1.6s linear; }
  @keyframes mt-stream { 10%,80% { opacity:.85; } to { stroke-dashoffset:-96; opacity:0; } }
}
.mt-controls:not([hidden]) { display:grid; gap:1.25rem; grid-template-columns:1fr 1fr; margin:.2rem 0 .65rem; }
.mt-controls label { display:flex; gap:.5rem; align-items:center; color:var(--out); font-size:.94rem; cursor:pointer; }
.mt-controls input { margin:0; min-width:0; width:0; flex:1; accent-color:var(--out); height:2.5rem; cursor:pointer; }
.mt-result { display:flex; align-items:center; justify-content:center; flex-wrap:wrap; gap:0 1.2rem; border-top:1px solid var(--line); padding-top:.75rem; }
.mt-result strong { color:var(--return); font-size:1.26rem; font-variant-numeric:tabular-nums; }
.mt-hint:not([hidden]) { display:flex; gap:.5rem; justify-content:space-between; align-items:center; text-align:left; margin-top:.5rem; }
.mt-hint button { cursor:pointer; background:var(--paper); border:1px solid var(--line); color:var(--out); font:inherit; font-weight:600; border-radius:.4rem; padding:.35rem .8rem; min-height:2.5rem; flex:none; }
.mt-hint button:hover { border-color:var(--out); }
.mt-count { display:grid; grid-template-columns:1fr auto 1fr auto 1fr; align-items:center; text-align:center; padding:.95rem .55rem; color:var(--ink-soft); font-size:.9rem; }
.mt-count b { display:block; color:var(--ink); font:600 2rem/1.25 var(--serif); }
.mt-count div:last-child, .mt-count div:last-child b { font-weight:650; color:var(--out); }
.mt-count span { font-size:1.3rem; color:var(--muted); }
/* Sign convention */
.mt-sign legend { text-align:left; font-weight:650; padding:0 .35rem; }
.mt-sign input { position:absolute; opacity:0; width:1px; height:1px; }
.mt-sign label { display:inline-block; padding:.55rem 1rem; border:1px solid var(--line); border-radius:.4rem; background:var(--paper); font-size:.94rem; cursor:pointer; }
.mt-sign input:focus-visible + label { outline:2px solid var(--accent-deep); outline-offset:3px; }
.mt-sign input:checked + label { background:var(--out); border-color:var(--out); color:white; font-weight:600; }
#positive-right:checked ~ * .mt-left, #positive-left:checked ~ * .mt-right { display:none; }
/* Two elementary loops and their sum */
.mt-defs { position:absolute; }
.mt-sum { display:grid; grid-template-columns:1fr auto 1fr auto 1fr; align-items:center; gap:.5rem; font-size:.95rem; margin:.95rem 0 .1rem; font-weight:600; }
.mt-sum b { font-size:1.5rem; color:var(--muted); }
.mt-sum svg { display:block; width:100%; max-width:10rem; margin:.3rem auto; font-size:21px; color:var(--out); stroke:currentColor; stroke-width:3.5; fill:none; text-anchor:middle; }
.mt-sum svg > text { stroke:var(--panel); stroke-linejoin:round; stroke-width:8; paint-order:stroke; fill:currentColor; }
.mt-sum svg .mt-off { color:var(--faint); stroke-width:2; stroke-dasharray:4; }
.mt-sum .mt-nodes { fill:var(--ink); stroke:none; }
#mini-nodes text { fill:var(--paper); font-size:14px; }
.mt-tip { stroke:none; fill:currentColor; }
/* Reading levels, answers and recap */
.mt-more { border-block:1px solid var(--line); margin:1.25rem 0; }
.mt-more + .mt-more { margin-top:-1.25rem; border-top:0; }
.mt-more summary { display:flex; align-items:center; justify-content:space-between; gap:.5rem; color:var(--accent-deep); font-weight:600; cursor:pointer; padding:.85rem 0; font-size:.95rem; list-style:none; }
.mt-more summary::-webkit-details-marker { display:none; }
.mt-more summary::after { content:"+"; font:1.35rem var(--mono); }
.mt-more[open] summary::after { content:"−"; }
.mt-more[open] { padding-bottom:.75rem; }
.mt-more[open] > :nth-child(2) { margin-top:.25rem; }
.mt-answer summary { color:var(--out); }
.mt-equation { text-align:center; font:italic 1.2rem/1.7 var(--serif); }
.prose .thinking-loop ol { list-style:none; padding:1.1rem 1.25rem; margin:0; counter-reset:steps; }
.prose .thinking-loop li { display:grid; grid-template-columns:2rem 5rem 1fr; gap:0 .75rem; margin:0; position:relative; align-items:baseline; counter-increment:steps; }
.thinking-loop li:not(:last-child) { padding-bottom:1.15rem; }
.thinking-loop li:not(:last-child)::after { content:""; position:absolute; top:2rem; left:1rem; bottom:0; border-left:1px solid #bac6ac; }
.thinking-loop li::before { content:counter(steps); text-align:center; background:var(--out); color:white; border-radius:50%; width:2rem; font:600 1rem/2rem var(--serif); }
.thinking-loop strong { color:var(--out); }
.thinking-loop span { color:var(--ink); }
.thinking-loop small { display:block; font-size:.87rem; color:var(--ink-soft); }
.thinking-loop figcaption { padding:.75rem 1.25rem; background:#e4ebdc; border-radius:0 0 .65rem .65rem; font-size:.9rem; color:var(--out); }
@media (max-width:36rem) {
  .prose:has(.flow-lab) :is(th,td) { padding:.4rem; }
  .mt-figure { padding:.75rem; }
  .mt-figure figcaption { font-size:.88rem; }
  .mt-sign label { padding:.55rem .8rem; }
  .mt-sum { gap:.12rem; font-size:.84rem; }
  .mt-sum b { font-size:1rem; }
  .mt-sum small { font-size:.77rem; }
  .mt-controls:not([hidden]) { gap:0; grid-template-columns:1fr; margin-bottom:.5rem; }
  .mt-controls label { gap:.75rem; }
  .mt-result { font-size:.9rem; gap:.1rem .65rem; }
  .mt-result strong { font-size:1.12rem; }
  .mt-count { font-size:.8rem; }
  .prose .thinking-loop ol { padding:1rem .8rem; }
  .prose .thinking-loop li { grid-template-columns:2rem 1fr; gap:0 .6rem; }
  .thinking-loop span { grid-column:2; font-size:.93rem; }
}
</style>
<script>
(() => {
  const panel = document.getElementById('flow-lab');
  const upper = panel.querySelector('#flow-up');
  const lower = panel.querySelector('#flow-down');
  const reset = panel.querySelector('button');
  const channels = panel.querySelectorAll('[data-channel]');
  const update = (animate) => {
    const up = upper.valueAsNumber;
    const down = lower.valueAsNumber;
    const back = up + down;
    const flow = { up, down, back };
    for (const slider of [upper, lower]) {
      slider.setAttribute('aria-valuetext', slider.value + ' 升每秒');
    }
    for (const label of panel.querySelectorAll('[data-num]')) {
      label.textContent = flow[label.dataset.num];
    }
    for (const pipe of channels) {
      const amount = flow[pipe.dataset.channel];
      pipe.classList.toggle('is-dry', amount === 0);
      pipe.classList.toggle('is-moving', animate && amount > 0);
    }
    panel.querySelector('#flow-reading').textContent = back
      ? '中路每秒送回 ' + back + ' 升'
      : '三条支路都没有水流动';
  };
  for (const pipe of channels) {
    pipe.addEventListener('animationend', () => pipe.classList.remove('is-moving'));
  }
  panel.addEventListener('input', () => update(true));
  reset.addEventListener('click', () => {
    upper.value = upper.defaultValue;
    lower.value = lower.defaultValue;
    update(true);
  });
  update(false);
  panel.querySelector('.mt-controls').hidden = false;
  panel.querySelector('.mt-hint').hidden = false;
})();
</script>
