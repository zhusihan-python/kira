---
title: 用 Sonic 跑通 Redmi 和 iPhone 真机回归
date: "2026-12-11"
relatedProject: Sonic
sourceNote: Sonic v2.7.2 · Redmi 与 iPhone 13 真机报告
summary: 同一条用例再跑一次，Redmi 可能已经亮屏，iPhone 也可能停在设置子页。两台真机上的失败让我把起点处理写进用例，再用严格的标题断言验证结果。
---

## 先让 Agent 接管真机

我在同一台 Mac 上用 Sonic v2.7.2 接入了 Redmi Note 10 Pro 5G（Android 13，中文）和 iPhone 13（iOS 26.5，英文）。平台和 Agent 的启动过程见[在 Mac 上从源码部署 Sonic](/notes/sonic-macos-deploy/)。

在「设备中心 → Agent 中心」新增 Agent，复制 Key，在接手机的 Mac 上启动 Agent 并完成认证。确认在线后，回到首页新建项目。两台手机共用这个项目，分别创建 Android 和 iOS 用例。

- **Redmi** 开启 USB 调试并授权电脑，用 `adb devices -l` 确认状态为 `device`。在设备列表点「马上使用」，按提示安装 Sonic 和 UiAutomator2 的配套 APK。即使能投屏和手动滑动，这台 Redmi 还要开启 MIUI 的「USB 调试（安全设置）」，UiAutomator2 才有模拟点击所需的权限。
- **iPhone** 解锁并信任 Mac，开启开发者模式和 UI 自动化。用 Agent 随附的 `sonic-ios-bridge devices` 确认设备在线，再用 Xcode 给 WebDriverAgent（WDA）签名。Lib 和 Runner 选自己的 Team，Runner 用唯一的 Bundle ID，并在 Agent 配置中填入相同的值。

进入「马上使用 → UI 自动化」，选择项目、绑定用例，再从「控件元素」读取当前页面的控件树。下面的定位值来自这两台手机，换系统或语言时要重新取值。

## 让 Redmi 保持亮屏

最初我在第一步用了 `unLock`。手机熄屏时能亮起来，已经亮屏时却会熄灭。翻看这版 Agent 的源码，发现它发的是电源键。我把步骤改成自定义按键 `keyCodeSelf`，填入 **224**。这个键只负责唤醒，已经亮屏时没有额外动作。有锁屏密码的设备仍需先解锁。[Agent 按键实现](https://github.com/SonicCloudOrg/sonic-agent/blob/v2.7.2/src/main/java/org/cloud/sonic/agent/tests/handlers/AndroidStepHandler.java#L489-L497) · [Android 按键定义](https://developer.android.com/reference/android/view/KeyEvent#KEYCODE_WAKEUP)

1. **case1 检查设置页。** 唤醒后打开 `com.android.settings`，断言标题等于「设置」，再断言 `android:id/input` 的文本等于「搜索系统设置项」，最后截图。
2. **case2 检查时钟导航。** 打开 `com.android.deskclock`，按 accessibility ID 依次点击「秒表」和「闹钟」。每次点击后都读取同一个标题控件 `com.android.deskclock:id/action_bar_title_expand`，断言文本等于刚点过的标签名。

<figure class="sonic-report">
  <a href="/notes/sonic/redmi-clock.png"><img src="/notes/sonic/redmi-clock.png" alt="时钟用例先后点击秒表和闹钟，每次读到的标题都与对应标签相等" width="1230" height="590" loading="lazy"></a>
  <figcaption>Android 报告 #6 · 两条用例顺序通过。图中是 case2 的两次点击和标题断言。</figcaption>
</figure>

## iPhone 先查连接再查页面

iOS 报告 #7 在连接 WDA 时就失败了。排查过程中，我把三个容易混在一起的问题分开检查。

1. **开发者磁盘映像。** Xcode 的 Device Hub 报错 12040，内层是 3501。用 `ideviceimagemounter` 重新请求授权并挂载原版映像后，设备状态从 `connected (no DDI)` 变成 `connected`，映像显示 `isUsable: true`。
2. **Runner 签名。** 检查 Team、Bundle ID 和描述文件是否覆盖这台手机，用 Xcode 真机测试构建确认签名通过。
3. **手机验证 App。** 在「Settings → General → VPN & Device Management → Developer App」里信任开发者。点 Verify App 仍失败时，我让 iPhone 自身换到可访问 Apple 服务的网络，重新验证后才连上 WDA。[Apple 的验证说明](https://developer.apple.com/help/account/provisioning-profiles/provisioning-profile-updates/)

报告 #8 已经连上 WDA，也成功打开了 `com.apple.Preferences`，但标题断言仍然失败。异常截图里是英文的开发者详情页。设置应用恢复了上次的位置，而用例在找中文首页标题「设置」。

## 让两种起点共用一个断言

我在打开应用后加了一步 Groovy 脚本，专门处理英文系统设置的导航栏。已经在 `Settings` 首页就结束，否则点子页的 `BackButton`。最多返回 12 次，仍找不到首页就让步骤失败。

<details class="sonic-script">
<summary>查看 Sonic 自定义步骤中的 Groovy 脚本</summary>

```groovy
import org.cloud.sonic.agent.common.interfaces.StepType

def navBar = "//XCUIElementTypeNavigationBar"
def homeOrBack = navBar + "[@name='Settings'] | " +
    navBar + "[@name!='Settings']//XCUIElementTypeButton[@name='BackButton']"

for (int count = 0; count <= 12; count++) {
    def control = iosStepHandler.findEle("xpath", homeOrBack, 3)
    if (control.getAttribute("type") == "XCUIElementTypeNavigationBar") {
        iosStepHandler.log.sendStepLog(StepType.INFO, "已到达 Settings 首页", "返回次数：" + count)
        return
    }
    if (count == 12) {
        throw new IllegalStateException("返回 12 次后仍未到达 Settings 首页")
    }
    control.click()
}
```

</details>

接下来用独立的「断言控件文本」步骤，按下面的 XPath 定位导航栏里的标题。比较方式选「等于」，预期值填 `Settings`，失败时终止用例，通过后再截图。

```text
//XCUIElementTypeNavigationBar[@name='Settings']//XCUIElementTypeStaticText[@name='Settings']
```

<figure class="sonic-report">
  <a href="/notes/sonic/ios-from-subpage.png"><img src="/notes/sonic/ios-from-subpage.png" alt="报告 9 显示返回 1 次，标题实际值与预期值均为 Settings" width="1230" height="514" loading="lazy"></a>
  <figcaption>iOS 报告 #9 · 从子页返回 1 次，标题断言通过，随后截图成功。</figcaption>
</figure>

<figure class="sonic-report">
  <a href="/notes/sonic/ios-from-home.png"><img src="/notes/sonic/ios-from-home.png" alt="报告 10 显示返回 0 次，标题实际值与预期值均为 Settings" width="1230" height="514" loading="lazy"></a>
  <figcaption>iOS 报告 #10 · 从首页起步，返回 0 次，同一断言通过，随后截图成功。</figcaption>
</figure>

## 在套件里复验

先结束手动远控，释放设备。进入项目的「测试套件」，按平台选择设备和用例。Android 把 `case1` 拖到 `case2` 前面，iOS 用同一条用例分别从子页和首页起步。保存并运行后，在「测试结果分析 → 测试结果 → 查看报告」展开每台设备的步骤。

这次我特意保留了返回次数。只看两份 iOS 报告末尾的首页截图，很难看出脚本有没有多点一次。把返回次数和标题实际值放在一起，才能确认两种起点都走到了预期页面。
