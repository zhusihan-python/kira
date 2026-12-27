---
title: "给 Sonic 加上 AI，谁来判定测试通过？"
date: "2026-12-27"
relatedProject: "sonic"
sourceNote: "Sonic 本地增强版 · 平台调研、本机验收与受控实验记录"
summary: "一张发错的照片、一个消失的按钮和一次页面回顶，分别说明了 TestMu AI、Thunders 和 NVIDIA HEPH 如何影响 Sonic 的测试设计。"
---

## TestMu AI 与断言审查

在 Android 模拟器里，我故意让测试应用发出上一张照片。**照片发错了，测试却通过了。**

用例判断对错的条件叫作「断言」。为了找出这样的假通过，我借鉴了 TestMu AI 的弱断言审查思路，逐条追问哪些错误能绕过检查。

<figure class="photo-check">
<figcaption>同一次发送，两种检查</figcaption>
<div><strong>原检查</strong><span>新气泡出现，显示已发送，来源为相机</span><b>通过</b></div>
<div><strong>补充检查</strong><span>核对拍摄标识和图像像素，发现消息引用了上一张照片</span><b>拦截</b></div>
</figure>

遇到一串报错，Sonic 先用规则定位第一个异常，必要时请 AI 建议下一步查什么。证据不足就保留「原因待查」。重跑通过，也要追查第一次为什么失败。

## Thunders 与定位自愈

假如「应用语言」入口消失了，改点「翻译语言」也能让脚本继续跑，却测错了功能。

我从 Thunders 借鉴的思路是分层处理。先回放固定步骤，定位失效时按控件属性匹配，规则拿不准时再请 AI 推荐。**可以改定位，不能放宽业务要求。** 候选要经过原断言验证和人工审核，首次失败记录也要保留。

Sonic 目前验证到规则推荐这一步。下面是 18 个模拟场景的离线回放结果。

| 页面变化 | 规则推荐结果 |
| --- | --- |
| 只换控件 ID | 6 例全部找对 |
| 文案和布局一起改 | 6 例均未推荐 |
| 目标功能被删除 | 6 例均未推荐 |

本轮没有调用模型、点击真机或写回元素库。延长等待、规则找回和 AI 推荐要分开统计。

## NVIDIA HEPH 与用例生成

用例 #13 要求课程目录在**下一轮性能测量前**回到顶部。如果返回时页面有偏移，允许反向滑动一次。

如果 AI 写成「返回时必须自动回顶」，滑动一次后成功复位的操作就会被误判为失败。

HEPH 给我的启发是**先写清测试规格，再生成步骤**。Sonic 已能列出已有断言，由 QA 核对检查时点、预期和允许的补救。签核与版本绑定，依据变了就要重审。按覆盖缺口生成正向、反向和边界用例仍在规划中。

## 从验证结果到复现故障

- **借鉴 MobileGym，独立验证结果。** 开头的照片实验里，比对本次拍摄和实际发送内容的规则拦下了故障。
- **借鉴 BrowserStack，对照历史失败。** 本机验收时，Sonic 为一份失败报告找到了同项目、同用例、首错特征相同的 3 条历史记录。
- **借鉴 NVIDIA cuVS 团队，固定触发顺序。** 让旧请求晚于新请求返回，我们在受控组件中复现了旧标题覆盖新标题。真实版本的修复效果仍待验证。

## AI 多帮了多少忙

一名试用者做了 6 对受控诊断题。按「第一次检查就能正确排除错误解释」计分，**只用规则是 5/6，加入 AI 辅助也是 5/6**。现有数据还不能证明 AI 能稳定节省排障时间或多发现线上缺陷。

在另一次审查中，模型建议多查一步。**取消拍照后重新打开相机，旧预览会不会回来？** 我们据此在模拟器里注入故障，新增检查成功拦截。

**[Sonic 本地增强版](/notes/sonic-enhanced-guide/)已接入**失败诊断、历史先例、断言审查和步骤说明签核。通用用例生成、生产级自愈和完整重试审计仍待实现。

> **AI 找反例、提建议，Sonic 按固定步骤执行、依据证据判定结果，QA 掌握最终审核权。**

<style>
.photo-check { margin: 1.3rem 0; border: 1px solid var(--line); border-radius: .45rem; overflow: hidden; font-size: .94rem; }
.photo-check figcaption { padding: .65rem 1rem; background: var(--paper-soft); font-weight: 650; }
.photo-check div { display: grid; grid-template-columns: 4.5rem 1fr auto; align-items: center; gap: .75rem; padding: .85rem 1rem; border-top: 1px solid var(--line); }
.photo-check span { color: var(--ink-soft); }
.photo-check b { color: var(--accent-deep); }
.photo-check div:last-child b { color: #9b411d; }
.prose:has(.photo-check) table { display: table; }
@media (max-width: 36rem) {
  .photo-check div { grid-template-columns: 1fr auto; gap: .2rem; }
  .photo-check span { grid-row: 2; grid-column: 1 / -1; }
  .prose:has(.photo-check) :is(th, td) { padding: .45rem; }
}
</style>
