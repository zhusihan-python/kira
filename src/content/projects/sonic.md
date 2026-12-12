---
title: Sonic 云测试平台
subtitle: 开源项目研究 · Android 与 iOS 自动化测试
category: 测试平台
projectType: 开源项目研究
status: 已完成双端真机回归与架构课程
featured: false
order: 5
summary: 从一次点击「运行套件」出发，沿着 Web、Server 和 Agent 追踪任务如何到达手机、断言如何写入报告，再用两批实验数据判断性能是否退化。
course:
  label: 架构课 · 7 阶段 41 课
  href: /sonic/
highlights:
  - Vue 前端、Spring Boot 服务与 TestNG 执行链路
  - Redmi 和 iPhone 真机接入、页面恢复与标题断言
  - 93 条交互图解路径、36 段源码和 82 道自测题
flowSteps:
  - Web：选择设备与套件
  - Server：生成报告并分发任务
  - Agent：驱动真机执行步骤
  - 报告：核对断言与性能数据
repository: https://github.com/zhusihan-python/sonic-agent
publicSource: true
links:
  - label: Server 仓库
    href: https://github.com/zhusihan-python/sonic-server
  - label: Web 仓库
    href: https://github.com/zhusihan-python/sonic-client-web
---

Sonic 是开源云测试平台。我在 Mac 上从源码部署了平台，用 Redmi 和 iPhone 跑通回归，再把排查记录、代码走读和性能实验整理成七个阶段的交互课程。

## 从一个问题开始

- **控制台能打开，为什么连不上手机？** 从 [1.1 系统总体架构](/sonic/#1.1) 区分页面加载、后台就绪和设备连接。
- **标题断言通过，能证明页面切换了吗？** 在 [4.6 双端用例实训](/sonic/#4.6) 改变初始页面，对照点击前后的读数。
- **CPU 升高多少才算退化？** 在 [7.4 配对比较](/sonic/#7.4) 调整判定阈值，观察同一批实验数据的结论如何变化。

图解和练习都在浏览器中运行，不会连接真机。自测进度保存在当前浏览器中。
