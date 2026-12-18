---
title: "不用 Docker，在 Linux 上部署 Sonic 并接入 Mac Agent"
date: "2026-12-18"
relatedProject: "sonic"
sourceNote: "Sonic v2.7.2 · Ubuntu 24.04 迁移记录与 Redmi 真机报告"
summary: "我停掉六个容器，让 Ubuntu 直接运行 Sonic 和 MySQL，手机仍插在 Mac 上。用云端下发的时钟用例跑出第 12 份报告后，我又从 HTTPS 入口读回了那张 55,877 字节的秒表截图。"
---

## 手机留在 Mac 上

手机插在我的 Mac 上，我想从另一台电脑发起测试，打开报告就能看到 Redmi 上的秒表页面。腾讯云轻量服务器保存用例、调度任务，Mac 通过 USB 操作手机，发起测试的电脑只需打开浏览器。

[上一次部署](/notes/sonic-macos-deploy/)把控制台和 Agent 放在同一台 Mac 上，报告里指向 `127.0.0.1` 的截图地址可以直接打开。把浏览器换到另一台电脑后，同一个地址就指向了那台电脑自己。**谁在访问这个地址**，决定了哪一段需要转发。

<figure class="sonic-stack">
  <figcaption>从浏览器到真机</figcaption>
  <div class="sonic-request">
    <div><strong>浏览器</strong><span>提交套件</span></div>
    <div><strong>Ubuntu</strong><span>Controller 下发任务</span></div>
    <div><strong>Mac</strong><span>Agent 驱动手机</span></div>
  </div>
  <div class="sonic-request">
    <div><strong>Mac</strong><span>上传秒表截图</span></div>
    <div><strong>Folder</strong><span>保存并返回图片</span></div>
    <div><strong>浏览器</strong><span>在报告中显示图片</span></div>
  </div>
  <div class="sonic-host"><strong>连接方向</strong><span>Mac 主动连到云端，任务沿已建立的连接下发</span></div>
</figure>

我先在 Ubuntu 上恢复旧报告，再接入原版 Agent 跑出一份新报告，最后才加 HTTPS 入口和远控扩展。这样每一步都能单独验收。云端的 Server 和主控制台取自官方 v2.7.2，[性能回归和报告助手](/notes/sonic-enhanced/)留在 Mac 本地的增强版里。

## 停容器前先划定回退点

这台服务器已有一套 Docker 部署，旧库里有 11 份报告。迁移时我把数据库和附件当作一份备份来处理。报告里的截图链接保存在库里，图片本身由 [Folder 从工作目录读取](https://github.com/SonicCloudOrg/sonic-server/blob/v2.7.2/sonic-server-folder/src/main/java/org/cloud/sonic/folder/config/WebConfig.java#L19-L20)。

1. 等套件跑完、远控退出，暂停调度。先停 Web 和四个 Java 容器，留下 MySQL 5.7 做一致性导出。
2. 保存 SQL、逐表行数、配置、附件和文件校验值，再停 MySQL 容器。六个容器和原数据卷都保留。
3. 在 Ubuntu 24.04 x86_64 上为 MySQL 8.0.46 [初始化独立数据目录](https://dev.mysql.com/doc/refman/8.0/en/data-directory-initialization.html)。先只开私有 Unix 套接字，设置管理密码，给应用单独建用户，授权范围限于业务库。导入 SQL 后再启用回环监听。
4. 把 `imageFiles`、`keepFiles`、`recordFiles` 和 `packageFiles` 放回 Java 服务的工作目录。逐表比较，37 张表的行数都相同，另外校验了 4 个历史截图文件。

旧卷能恢复到第 11 份报告。新环境开始接收写入后，要回退就得再次停写，备份新增数据和附件，明确哪些需要带回旧库。这次两份备份都在同一台机器上，主机损坏时还需要异机备份。

## 为什么写不进一个表情

新库默认字符集已经是 `utf8mb4`。我照着步骤表的字段定义建了一张临时表，写入 `Hello مرحبا 🙂`，MySQL 却返回了错误 1366。原来导入的 SQL 保留了旧列的定义。[utf8mb3](https://dev.mysql.com/doc/refman/8.0/en/charset-unicode-utf8mb3.html) 无法表示末尾这个表情。

在目标库中可以直接查列。下面把范围缩到这次涉及的四张表。

```sql
SELECT TABLE_NAME, COLUMN_NAME, CHARACTER_SET_NAME, COLLATION_NAME
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('steps', 'elements', 'global_params', 'result_detail')
  AND CHARACTER_SET_NAME IS NOT NULL
ORDER BY TABLE_NAME, ORDINAL_POSITION;
```

我再次备份新库，暂停 Controller，把这四张表的文本列转成 `utf8mb4`，排序规则选用 `utf8mb4_general_ci`。随后复核 37 张表的行数，按 5 个相关列的定义重建临时表，写入、读回的字节一致。这个测试只操作临时表。

<details class="sonic-script">
<summary>查看单表转换示例和执行前的检查</summary>

先在副本核对索引长度、唯一值和字段类型，安排停写窗口。[MySQL 的整表转换](https://dev.mysql.com/doc/refman/8.0/en/alter-table.html)可能改变文本列的类型。这里只展示本次处理的一张表。

```sql
SHOW CREATE TABLE steps;
ALTER TABLE steps CONVERT TO CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;
SHOW CREATE TABLE steps;
```

</details>

## 在 Linux 构建三个工程

我从 [Server](https://github.com/SonicCloudOrg/sonic-server/tree/v2.7.2)、[Web](https://github.com/SonicCloudOrg/sonic-client-web/tree/v2.7.2) 和 [Agent](https://github.com/SonicCloudOrg/sonic-agent/tree/v2.7.2) 的同一标签导出干净源码。构建机是 x86_64，接手机的是 Apple Silicon Mac，所以 Agent 的目标平台选 `macosx-arm64`。

我用 OpenJDK 17、Maven 3.8.7 和 Node 16.20.2，只有编译旧版 Web 时才用到 Node。下面把导出源码的过程简化成在 Ubuntu 空目录克隆标签。镜像配置沿用本机 Maven 的 `settings.xml`。

```bash
set -euo pipefail
for repo in sonic-server sonic-client-web sonic-agent; do
  git clone --depth 1 --branch v2.7.2 \
    "https://github.com/SonicCloudOrg/$repo.git" "$repo"
  git -C "$repo" rev-parse --short HEAD
done

sed -i 's/SONIC_VERSION/2.7.2/g' sonic-{server,agent}/pom.xml
sed -i 's/SONIC_VERSION/v2.7.2/g' sonic-client-web/index.html

(cd sonic-server && mvn -B -ntp -Dmaven.test.skip=true package)
(cd sonic-agent && mvn -B -ntp -Dmaven.test.skip=true \
  -Dplatform=macosx-arm64 package)
(cd sonic-client-web && HUSKY=0 npm ci --no-fund --no-audit \
  && npm run build)
```

三个提交依次为 `dcd925a`、`0ca245d`、`acae68d`。打包跳过了 Maven 测试，运行结果靠下面的接口和真机检查确认。构建时遇到两次中断。

- **Agent 缺 Android 依赖。** [Agent 的 POM](https://github.com/SonicCloudOrg/sonic-agent/blob/v2.7.2/pom.xml#L141) 声明了 `google` 仓库。我把所有请求都送去了 Central 镜像。按 [Maven 镜像匹配规则](https://maven.apache.org/guides/mini/guide-mirror-settings.html)把通用镜像的 `mirrorOf` 改成 `*,!google`，给 `google` 单独配镜像后构建通过。
- **Web 编译被中断。** 构建进程组碰到了 1,100 MiB 的限制。我保留已经安装的依赖，把该组限额调到 2,100 MiB，单独重跑 `npm run build`，得到 `dist/index.html`。这是这台机器的实测值。

## 让 systemd 接管六个服务

我在 `/opt/sonic-native/` 下建了三个目录。`app/` 存放四个模块各自 `target/` 下的可执行 JAR，`web/` 存放前端 `dist/` 里的文件，`runtime/` 存放恢复的附件和运行日志。MySQL、Java 和 Nginx 分别用独立的系统用户运行。下表是这台单机的端口分配，都只监听回环地址。

| 服务 | 端口 | 用途 |
| --- | --- | --- |
| MySQL | 13306 | 旧库导入和新结果写入 |
| Eureka | 18761 | 服务注册与发现 |
| Gateway | 13073 | 接收 Nginx 转发的请求 |
| Controller | 13074 | 登录、调度、报告 |
| Folder | 13075 | 截图和附件 |
| Nginx | 13072 | Vue 页面和 API 入口 |

从 [Compose 的环境变量清单](https://github.com/SonicCloudOrg/sonic-server/blob/v2.7.2/docker-compose.yml)迁过来时，我先把容器服务名换成 `127.0.0.1`，再分清两个容易填反的端口。

- `SERVER_PORT` 是 [Spring Boot 自己的监听端口](https://docs.spring.io/spring-boot/docs/3.0.3/reference/htmlsingle/#howto.webserver.change-port)。例如 Folder 在这里填 `13075`。
- `SONIC_SERVER_HOST` 和 `SONIC_SERVER_PORT` 用来拼出[附件访问地址](https://github.com/SonicCloudOrg/sonic-server/blob/v2.7.2/sonic-server-common/src/main/resources/application-sonic-server-folder.yml)。这里填 `127.0.0.1` 和 `13072`，让请求经过 Nginx。

<details class="sonic-script">
<summary>展开查看 Java 服务模板和配置拆分</summary>

四个 Java 服务共用 `sonic-native@.service`。以 `sonic-native@folder` 为例，systemd 会将 `%i` 展开成 `folder`，读取 `folder.env`，启动 `sonic-server-folder.jar`。以下摘出与启动有关的部分，先准备好运行用户、目录和各实例的配置文件。

```ini
[Unit]
Description=Sonic %i
After=network.target

[Service]
User=sonicnative
Group=sonicnative
WorkingDirectory=/opt/sonic-native/runtime
EnvironmentFile=/etc/sonic-native/discovery.env
EnvironmentFile=/etc/sonic-native/%i.env
ExecStart=/usr/lib/jvm/java-17-openjdk-amd64/bin/java \
  -Xms64m -Xmx320m -Dfile.encoding=UTF-8 \
  -jar /opt/sonic-native/app/sonic-server-%i.jar \
  --server.address=127.0.0.1 --eureka.instance.ip-address=127.0.0.1
Restart=on-failure
RestartSec=8
UMask=0077

[Install]
WantedBy=multi-user.target
```

- 公共文件放 `SONIC_EUREKA_HOST`、`SONIC_EUREKA_PORT` 和 Eureka 的认证配置。Gateway、Controller 和 Folder 使用一致的 `SECRET_KEY` 和 `EXPIRE_DAY`。
- Controller 的单元覆盖文件单独加载 `database.env`，提供 `MYSQL_HOST`、`MYSQL_PORT`、`MYSQL_DATABASE`、`MYSQL_USERNAME` 和 `MYSQL_PASSWORD`。迁移保留了原账号，我用 `REGISTER_ENABLE=false` 关闭了公开注册。密钥配置文件只允许系统管理员读取。
- 三个业务服务都排在 Eureka 之后，Controller 还要等待 MySQL。数据库和 Nginx 各有自己的单元。Nginx 在启动前检查配置，运行时保持前台模式。

</details>

我从 Ubuntu 的 Nginx 1.24 软件包单独取出二进制文件，使用专用配置托管静态文件，Vue 路由回退到 `index.html`。下面是回环入口的关键配置。`proxy_pass` 末尾的斜杠会让 [Nginx 替换匹配到的路径前缀](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass)，所以 Gateway 收到的是 `/api/controller/…`。Agent 还要用 [WebSocket 升级头](https://nginx.org/en/docs/http/websocket.html)。

```nginx
# http 块内
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}
server {
    listen 127.0.0.1:13072;
    root /opt/sonic-native/web;
    location / { try_files $uri $uri/ /index.html; }
    location /server/ {
        proxy_pass http://127.0.0.1:13073/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_read_timeout 3600s;
    }
}
```

装好单元和配置后，我用 Bash 启用六个服务。等注册完成，再从同一个入口分别访问 Controller 和 Folder。

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now sonic-native-mysql \
  sonic-native@{eureka,controller,gateway,folder} sonic-native-web

base=http://127.0.0.1:13072
for name in controller folder; do
  curl -fsS "$base/server/api/$name/v3/api-docs" |
    python3 -c '
import json, sys
doc = json.load(sys.stdin)
print(sys.argv[1], doc["openapi"], len(doc["paths"]))
' "$name"
done
```

我把六个服务全部停止再启动后，两个接口都返回 OpenAPI 3.0.1，分别有 104 和 4 条路径。登录后，我还抽查了旧报告。第 3 份仍然显示失败，正好保留了当时故意写错标题的那次断言。

## 从 Mac 接入真机

[Agent 的连接代码](https://github.com/SonicCloudOrg/sonic-agent/blob/v2.7.2/src/main/java/org/cloud/sonic/agent/transport/TransportConnectionThread.java#L42-L56)会主动向 Server 建立 WebSocket 连接。我先在 Mac 上做一次 [SSH 本地转发](https://man.openbsd.org/ssh.1#L)，把 Mac 的 13072 接到 Ubuntu 的 13072。下例的 `sonic-host` 代表已经核对过主机指纹、能正常登录的 SSH 别名。

```bash
ssh -NT -o ExitOnForwardFailure=yes \
  -o ServerAliveInterval=30 -o ServerAliveCountMax=3 \
  -L 127.0.0.1:13072:127.0.0.1:13072 sonic-host
```

保留这个终端，在 Mac 打开 `http://127.0.0.1:13072/`。能登录并看到迁回来的报告，就可以配置连接手机的进程了。

1. **取 Key。** 进入「设备中心 → Agent 中心」。迁移后我复用原有记录，第一次接入可以新增 Agent。把 Key 写到本机私有配置里，避免把带 Key 的连接日志贴出来。
2. **装配运行目录。** 将构建好的 `sonic-agent-macosx-arm64.jar` 复制回 Mac，核对 SHA-256。保留[同版本 macOS ARM64 发布包](https://github.com/SonicCloudOrg/sonic-agent/releases/tag/v2.7.2)的 `config/`、`plugins/` 和 `mini/` 等配套目录。[这版 Agent 启动时会放宽工作目录权限](https://github.com/SonicCloudOrg/sonic-agent/blob/v2.7.2/src/main/java/org/cloud/sonic/agent/tools/EnvCheckTool.java#L97)，我把它放在仅自己可访问的父目录中，启动后再收紧子目录权限。
3. **填两组地址。** 编辑 `config/application-sonic-agent.yml`，按下面的示例替换 [sonic 配置段](https://github.com/SonicCloudOrg/sonic-agent/blob/v2.7.2/config/application-sonic-agent.yml)，保留其余模块。这里的 `server` 指向 SSH 入口，`agent` 是 Mac 自己的监听地址。

```yaml
sonic:
  server:
    host: 127.0.0.1
    port: 13072
  agent:
    host: 127.0.0.1
    port: 17777
    key: "替换为控制台生成的 Key"
```

给手机开启 [USB 调试](https://developer.android.com/tools/adb#Enabling)，解锁后确认这台 Mac 的授权。另开终端，在 Agent 目录执行下面的命令。我用 Homebrew 安装的 JDK 17 和 Python，Android SDK 位于用户目录下。先执行到 `adb devices -l`，目标手机状态为 `device` 再启动 Agent。

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="/opt/homebrew/opt/python/libexec/bin:$ANDROID_HOME/platform-tools:$PATH"
adb devices -l
"$JAVA_HOME/bin/java" -Dfile.encoding=UTF-8 \
  -Dserver.address=127.0.0.1 -jar sonic-agent-macosx-arm64.jar
```

日志出现 `server auth successful!` 后，我去控制台看了两处。Agent 中心确认进程已认证，设备中心确认 Redmi 显示 `ONLINE`。如果前者在线、后者缺失，就先查 USB 授权、ADB 和配套插件。第一次用这台 Redmi 做点击时还需要 MIUI 的「USB 调试（安全设置）」，具体步骤见[双端真机记录](/notes/sonic-device-testing/)。

**同一批 USB 手机一次只交给一个 Agent。** 两套控制台可以同时看报告。如果要从本地增强版切到云端，先结束远控，等套件跑完，停掉连接本地的 Agent，再启动上面这个进程。切回时顺序相反。两边端口不同，仍可能同时向同一部手机发操作。

## 从新报告读回秒表截图

我在云端触发了原有的 Android 时钟套件。Redmi 打开时钟，点「秒表」，断言标题为「秒表」，截图，再点「闹钟」，断言标题为「闹钟」。截图放在两个断言之间，因此手机停在闹钟页时，报告里应该留着秒表页。

| 检查项 | 迁移后的第 12 份报告 |
| --- | --- |
| 任务是否收齐 | 预期 1 台，收到 1 台，结果 PASS |
| 步骤是否执行 | 6 个用例步骤，含驱动和诊断事件共 11 条记录 |
| 附件能否取回 | Folder 返回 HTTP 200，JPEG 为 55,877 字节 |

接下来我给浏览器单独加了一个入口。[Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/) 把 HTTPS 域名转到服务器本机的 13076，由 Nginx 先做入口认证，再进入 Sonic 登录页。Agent 继续走原来的 SSH 连接。匿名访问首页、API 和截图，实测都返回 401。

还有开头那个地址问题。报告中的图片链接以 `http://127.0.0.1:13072/server/` 开头。我只在 HTTPS 代理返回响应时，把这个前缀改成当前站点的 HTTPS 地址，历史数据保持原样。这里有个容易漏掉的细节，报告可能以 `text/plain` 返回，所以 [Nginx 的替换规则](https://nginx.org/en/docs/http/ngx_http_sub_module.html#sub_filter_types)要同时覆盖它和 `application/json`，并让上游返回未压缩的内容。用公网入口再次读取第 12 份报告，拿到的 JPEG 同样是 55,877 字节。

## 让浏览器接到实时画面

看报告时浏览器只需要访问云端。点设备卡片上的「马上使用」时，浏览器还要接收 Mac 上的实时画面，并把点击传回手机。给浏览器一个 `127.0.0.1:17777` 的地址，它还是会去找自己。

为此我在公网入口增加了一个专用页面和中继，在独立的 Agent 源码副本里加入投屏扩展。这一段需要额外开发。只想接入真机跑套件、查看报告，用前面的官方版 Agent 就够了。

- 浏览器通过同域 [WSS](https://developers.cloudflare.com/network/websockets/) 连接中继。除入口认证外，还检查页面来源、Sonic 登录状态、设备归属和占用状态。
- Mac 在现有 SSH 连接上增加[反向转发](https://man.openbsd.org/ssh.1#R)，把云端仅供中继访问的 Unix 套接字连到 Mac 回环端口 17777。外网访问者无需安装 ADB，Mac 要保持唤醒、联网和 USB 授权。
- 扩展通过 [scrcpy-server 5.1](https://github.com/Genymobile/scrcpy/releases/tag/v5.1) 采集 Android 的 H.264 画面，浏览器用 WebCodecs 解码。只转发触控、限定按键和文字输入，公网入口不开放原始 Agent 接口和远程 ADB。

最后我用独立的 Chrome 会话从 HTTPS 入口登录。Redmi（Android 13）显示 576 × 1280 的实时画面。我在投屏上从闹钟点到秒表，再点回闹钟，两次都在真机控件树里核对标题和选中状态。realme（Android 17）显示 580 × 1280 的画面，这台只检查了连接和释放。iPhone 当时离线，本次没有验证 iOS 远控。

关闭投屏后，两台 Android 都从 `DEBUGGING` 回到了 `ONLINE`。等到这个状态出现，我才把手机交给下一轮自动化。
