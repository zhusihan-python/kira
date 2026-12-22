---
title: "不用 Docker，在 Ubuntu 上从零部署 Sonic 并接入 Android 真机"
date: "2026-12-18"
relatedProject: "sonic"
sourceNote: "Sonic v2.7.2 · Ubuntu 24.04 原生部署与 Redmi 真机记录"
summary: "先在 Linux 上跑通控制台，能登录、能新建项目，再把 USB 手机接到 Mac 上跑第一条用例。每一步都有检查办法，遇到「后台准备中」也能分清该查网关、数据库还是手机。"
---

**只想部署平台，做到第 6 步就可以停。** 此时即使手边没有手机，你也能在浏览器里登录 Sonic、新建项目。要看到第一份带截图的真机报告，再做第 7、8 步。

[安装环境](#1-准备-ubuntu-和两个终端) · [检查后台](#5-配置-nginx-并验证两个接口) · [接入手机](#7-在-mac-上接入-android-手机) · [按现象排错](#卡在哪一步就查哪一层)

<figure class="sonic-stack">
  <figcaption>先跑通上面这条路，再接手机</figcaption>
  <div class="sonic-request">
    <div><strong>本机浏览器</strong><span>打开 13072</span></div>
    <div><strong>SSH 隧道</strong><span>转发到 Ubuntu</span></div>
    <div><strong>Linux 平台</strong><span>登录、调度、存报告</span></div>
  </div>
  <div class="sonic-request">
    <div><strong>Android 手机</strong><span>USB 连接</span></div>
    <div><strong>Mac Agent</strong><span>执行步骤、上传截图</span></div>
    <div><strong>Linux 平台</strong><span>接收结果和附件</span></div>
  </div>
  <div class="sonic-host"><strong>只需 SSH 入站</strong><span>平台和数据库端口都留在服务器本机</span></div>
</figure>

我最初从 Docker 迁移时，旧库里已经有账号和用例。第一次安装恰好缺这两样。下面按**全新、单人使用的 Ubuntu 24.04 LTS x86_64 测试机**来写，用系统自带的 MySQL 和 Nginx 服务。原机器的迁移记录和实测数字放在文末。已有业务或旧 Sonic 数据的机器，请先看文末的迁移说明。

## 1 准备 Ubuntu 和两个终端

准备一个能用 SSH 登录、有 `sudo` 权限的普通用户。建议留出 4 GiB 以上内存和 10 GiB 可用磁盘，服务器需要能下载 GitHub、Maven Central、Node.js 和 npm 的依赖。云防火墙只允许自己的来源访问 SSH。下面用 `ubuntu@你的服务器地址` 代表你的登录目标，执行前替换用户名和地址。

- **终端 A** 在自己电脑上执行 `ssh ubuntu@你的服务器地址`，核对服务器指纹并登录。第 1 至 5 步都在这个窗口的 Ubuntu 上执行。使用 Bash，逐块执行，看到报错先停下。
- **终端 B** 开在自己的电脑上，第 6 步用它转发端口。浏览器也在这台电脑上打开。
- 如果第 7 步要接手机，建议从一开始就用接手机的 Mac 作为这台电脑。

在终端 A 检查系统、资源和端口。

```bash
uname -m
. /etc/os-release && echo "$PRETTY_NAME"
free -h
df -h /opt
sudo ss -lntp | grep -E ':(80|3306|1307[2-5]|18761)\b'
```

确认架构为 `x86_64`。最后一条在空机上通常没有输出。若有占用，先查清服务归属，尤其不要直接覆盖现有数据库或网站。安装依赖后，停用 Ubuntu 随包启用的默认欢迎页。

```bash
sudo apt update
sudo apt install -y git curl ca-certificates xz-utils openssl python3 \
  openjdk-17-jdk-headless maven mysql-server nginx
sudo systemctl enable --now mysql nginx
if [ -L /etc/nginx/sites-enabled/default ]; then
  sudo unlink /etc/nginx/sites-enabled/default
fi
sudo nginx -t && sudo systemctl reload nginx
mvn -version
sudo mysql -e 'SELECT VERSION();'
```

**检查**　Maven 输出中的 Java 版本应为 17，MySQL 应为 8.0。这里用的是 [Ubuntu 的 MySQL 安装方式](https://ubuntu.com/server/docs/how-to/databases/install-mysql/)，管理员通过本机套接字登录。若 `sudo mysql` 已要求旧密码，先确认这是不是一台已有数据的机器。

## 2 编译后端和控制台

在终端 A 用普通用户构建。固定 [Server](https://github.com/SonicCloudOrg/sonic-server/tree/v2.7.2) 和 [Web](https://github.com/SonicCloudOrg/sonic-client-web/tree/v2.7.2) 为同一个标签。这里用 Git 获取源码，Server [发布包](https://github.com/SonicCloudOrg/sonic-server/blob/v2.7.2/.github/workflows/release.yml)主要装的是 Compose 文件，里面找不到下面要用的四个 JAR。

```bash
mkdir -p "$HOME/sonic-build"
cd "$HOME/sonic-build"
git clone --depth 1 --branch v2.7.2 https://github.com/SonicCloudOrg/sonic-server.git
git clone --depth 1 --branch v2.7.2 https://github.com/SonicCloudOrg/sonic-client-web.git
git -C sonic-server rev-parse --short=7 HEAD
git -C sonic-client-web rev-parse --short=7 HEAD
```

我用的两个提交分别以 `dcd925a` 和 `0ca245d` 开头。切到标签时出现 `detached HEAD` 提示是正常的。先替换版本占位符，再打包后端。

```bash
cd "$HOME/sonic-build"
sed -i 's/SONIC_VERSION/2.7.2/g' sonic-server/pom.xml
sed -i 's/SONIC_VERSION/v2.7.2/g' sonic-client-web/index.html
(cd sonic-server && mvn -B -ntp -Dmaven.test.skip=true package)
```

看到 **BUILD SUCCESS** 再编译前端。上面跳过了 Maven 测试，稍后还要检查服务。若报 `Could not transfer artifact`，先看错误中具体的仓库地址。如果下载的 POM 以 HTML 开头，检查代理或 [Maven 镜像配置](https://maven.apache.org/guides/mini/guide-mirror-settings.html)，修正后在 `sonic-server` 目录用 `mvn -U -B -ntp -Dmaven.test.skip=true package` 重试。

旧版 Web 沿用我构建时的 Node 16.20.2。这个版本[已停止维护](https://nodejs.org/en/about/previous-releases)，只在下面的子进程里使用，下载后按[官方校验值](https://nodejs.org/download/release/v16.20.2/SHASUMS256.txt)检查。

```bash
(
  set -e
  cd "$HOME/sonic-build"
  pkg=node-v16.20.2-linux-x64
  curl -fLO "https://nodejs.org/dist/v16.20.2/$pkg.tar.xz"
  echo "874463523f26ed528634580247f403d200ba17a31adf2de98a7b124c6eb33d87  $pkg.tar.xz" | sha256sum -c -
  tar -xf "$pkg.tar.xz"
  export PATH="$PWD/$pkg/bin:$PATH"
  cd sonic-client-web
  HUSKY=0 npm ci --no-fund --no-audit
  npm run build
)
```

**检查**　下面应列出四个 JAR 和一个 `index.html`。其中 `common` 是共享依赖，不单独启动。

```bash
cd "$HOME/sonic-build"
for part in eureka gateway controller folder; do
  ls -lh "sonic-server/sonic-server-$part/target/sonic-server-$part.jar"
done
ls -lh sonic-client-web/dist/index.html
```

**我踩过的坑**　Web 编译到一半只打印了 `Killed`。当时进程组限额是 1,100 MiB，调到 2,100 MiB 后才成功。遇到这个现象，先用 `sudo journalctl -k -b | grep -iE 'oom|killed process'` 查内存记录。有进程组限额时，即使 `free -h` 还有余量也可能被终止。依赖已经装好就只需在同一 Node 环境重跑 `npm run build`。

## 3 建数据库并生成配置

下面分开存放程序、数据和密钥。Java 进程用 `sonicnative` 账号运行，只需要写入 `runtime`。Nginx 读取的是 `dist` **里面的文件**，最终应该有 `web/index.html`。

```bash
(
  set -e
  cd "$HOME/sonic-build"
  id sonicnative >/dev/null 2>&1 || sudo useradd --system --user-group \
    --home-dir /opt/sonic-native --shell /usr/sbin/nologin sonicnative
  sudo install -d -m 755 /opt/sonic-native/{app,web}
  sudo install -d -m 750 -o sonicnative -g sonicnative \
    /opt/sonic-native/runtime{,/logs,/imageFiles,/keepFiles,/recordFiles,/packageFiles}
  for part in eureka gateway controller folder; do
    jar="sonic-server-$part.jar"
    sudo install -m 644 "sonic-server/sonic-server-$part/target/$jar" /opt/sonic-native/app/
  done
  sudo cp -R sonic-client-web/dist/. /opt/sonic-native/web/
  sudo chmod -R a+rX /opt/sonic-native/web
  sudo -u www-data test -r /opt/sonic-native/web/index.html
  echo 'Web files ready'
)
```

**以下只在空机执行一次。** 先运行 `sudo mysql -e "SHOW DATABASES LIKE 'sonic';"`，有结果就停下。下一段会创建空库、[只对这个库授权的应用账号](https://dev.mysql.com/doc/refman/8.0/en/creating-accounts.html)，以及四个服务的配置。密码在服务器上随机生成，无需把密码粘进命令。执行完不要公开配置或完整日志。

```bash
sudo bash <<'SETUP'
set -euo pipefail
umask 077
mkdir /etc/sonic-native
cd /etc/sonic-native
dbpass=$(openssl rand -hex 24)
cat > discovery.env <<EOF
SONIC_EUREKA_HOST=127.0.0.1
SONIC_EUREKA_PORT=18761
SONIC_EUREKA_USERNAME=sonic
SONIC_EUREKA_PASSWORD=$(openssl rand -hex 24)
EOF
cat > app.env <<EOF
SECRET_KEY=$(openssl rand -hex 32)
EXPIRE_DAY=14
SONIC_SERVER_HOST=127.0.0.1
SONIC_SERVER_PORT=13072
EOF
echo SERVER_PORT=18761 > eureka.env
for pair in gateway:13073 controller:13074 folder:13075; do
  file="${pair%:*}.env"
  cp app.env "$file"
  echo "SERVER_PORT=${pair#*:}" >> "$file"
done
cat >> controller.env <<EOF
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_DATABASE=sonic
MYSQL_USERNAME=sonicapp
MYSQL_PASSWORD=$dbpass
NORMAL_USER_ENABLE=true
LDAP_USER_ENABLE=false
PERMISSION_ENABLE=true
PERMISSION_SUPER_ADMIN=sonic
REGISTER_ENABLE=true
EOF
mysql <<SQL
CREATE DATABASE sonic CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'sonicapp'@'127.0.0.1' IDENTIFIED BY '$dbpass';
GRANT ALL ON sonic.* TO 'sonicapp'@'127.0.0.1';
SQL
echo 'Database and configuration ready'
SETUP
```

**检查**　看到 `Database and configuration ready` 后运行 `sudo ls -l /etc/sonic-native`，应有六个仅 root 可读写的文件。`app.env` 只在这一步用作模板。以后要改配置，请编辑对应的服务文件。若中途出错，保留已生成的文件，按报错修复，避免重建账号或让密码前后不一致。

**最容易填反的两个端口**　`SERVER_PORT` 是每个 Java 进程自己监听的端口。`SONIC_SERVER_PORT` 是浏览器取附件的入口。比如 Folder 监听 `13075`，返回给浏览器的图片地址仍要经过 `13072`。可对照 [Folder 配置](https://github.com/SonicCloudOrg/sonic-server/blob/v2.7.2/sonic-server-common/src/main/resources/application-sonic-server-folder.yml)。

## 4 启动四个 Java 服务

一份 systemd 模板启动四个进程。比如 `sonic-native@controller` 会读 `discovery.env` 和 `controller.env`，再运行 `sonic-server-controller.jar`。整个代码框一起复制，保留第一行的引号和末尾独占一行的 `UNIT`。

```bash
sudo tee /etc/systemd/system/sonic-native@.service >/dev/null <<'UNIT'
[Unit]
Description=Sonic %i
After=network.target mysql.service
Wants=mysql.service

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
NoNewPrivileges=yes

[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable --now sonic-native@eureka
```

先等注册中心启动。运行 `sudo ss -lntp | grep ':18761 '`，看到回环地址上的监听后，再启动其他三个服务。

| Ubuntu 服务 | 端口 | 负责什么 |
| --- | --- | --- |
| MySQL | 3306 | 保存用户、用例和结果 |
| Eureka | 18761 | 让网关找到后端服务 |
| Controller | 13074 | 登录、调度和报告 |
| Folder | 13075 | 截图和附件 |
| Gateway | 13073 | 把请求分发给后端 |
| Nginx | 13072 | 第 5 步配置的统一入口 |

```bash
sudo systemctl enable --now sonic-native@{controller,folder,gateway}
systemctl is-active sonic-native@{eureka,controller,folder,gateway}
sudo ss -lntp | grep -E ':(3306|18761|1307[3-5])\b'
sudo mysql sonic -e 'SHOW TABLES;'
```

**检查**　等到出现四行 `active`、五个端口都有监听，表清单里能看到 `users` 和 `results`。Controller 会按 [JDBC 配置](https://github.com/SonicCloudOrg/sonic-server/blob/v2.7.2/sonic-server-common/src/main/resources/application-jdbc.yml)初始化表。刚启动时进程可能已经显示 `active`，但还没有建完表或注册到 Eureka。稍等再查，持续为空再看 Controller 日志。

## 5 配置 Nginx 并验证两个接口

浏览器只访问 `13072`。Nginx 直接提供网页，把 `/server/` 开头的请求转给 Gateway。下面的 `'NGINX'` 要保留引号，否则 Shell 会提前展开 `$uri` 等变量。

```bash
sudo tee /etc/nginx/conf.d/sonic.conf >/dev/null <<'NGINX'
map $http_upgrade $sonic_connection {
    default upgrade;
    ''      close;
}
server {
    listen 127.0.0.1:13072;
    root /opt/sonic-native/web;
    index index.html;
    client_max_body_size 100m;
    access_log off;

    location / {
        try_files $uri $uri/ /index.html;
    }
    location /server/ {
        proxy_pass http://127.0.0.1:13073/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $sonic_connection;
        proxy_read_timeout 3600s;
    }
}
NGINX
sudo nginx -t && sudo systemctl reload nginx
```

看到 `test is successful` 后，检查一次页面和两条真实的后端路由。**首页返回 200 只能证明能取到网页。** 我曾经在这一步打开了登录页，后台却一直显示「准备中」。

```bash
(
  set -eo pipefail
  base=http://127.0.0.1:13072
  curl -fsS -o /dev/null -w 'Web %{http_code}\n' "$base/"
  for name in controller folder; do
    curl -fsS --max-time 15 "$base/server/api/$name/v3/api-docs" |
      python3 -c '
import json, sys
doc = json.load(sys.stdin)
print(sys.argv[1], doc["openapi"], len(doc["paths"]), "paths")
' "$name"
  done
  curl -fsS "$base/server/api/controller/users/loginConfig"
)
```

**检查**　第一行应为 `Web 200`。我部署的 v2.7.2 返回 `controller 3.0.1 104 paths` 和 `folder 3.0.1 4 paths`。最后一行应含业务码 `2000` 和 `"registerEnable":true`。两条接口都拿到 JSON 后再开浏览器，排错会简单很多。

## 6 登录控制台并关闭注册

切到**本机终端 B**，把最后一行的登录目标换成第 1 步使用的 SSH 地址。首次连接先核对主机指纹。

```bash
ssh -NT -o ExitOnForwardFailure=yes \
  -o ServerAliveInterval=30 -o ServerAliveCountMax=3 \
  -L 127.0.0.1:13072:127.0.0.1:13072 \
  ubuntu@你的服务器地址
```

这个窗口会一直等待，保持它打开。[SSH 转发参数](https://man.openbsd.org/ssh.1#L)中，左边的 `127.0.0.1:13072` 是你面前的电脑，右边的是 Ubuntu。在本机浏览器输入 `http://127.0.0.1:13072/`。

1. 选择「注册」，用户名填写 **`sonic`**，设置独立的强密码并保存。这个名字来自第 3 步的 `PERMISSION_SUPER_ADMIN`，[权限过滤器](https://github.com/SonicCloudOrg/sonic-server/blob/v2.7.2/sonic-server-controller/src/main/java/org/cloud/sonic/controller/config/PermissionFilter.java#L85)按用户名判断管理员。建 MySQL 账号时还没有创建网页账号。
2. 登录后在首页新建一个测试项目，例如「我的第一台手机」。能进入项目，说明账号、权限和数据库写入都能用。
3. 回到**终端 A**，关闭注册并重启 Controller。短暂的 503 可以等服务重新注册后再查。

```bash
sudo sed -i 's/^REGISTER_ENABLE=true$/REGISTER_ENABLE=false/' /etc/sonic-native/controller.env
sudo systemctl restart sonic-native@controller
```

等第 5 步的检查重新通过，确认这次 `registerEnable` 已变成 **`false`**。退出再登录一次，确认项目仍在。

> **到这里，Linux 平台就部署好了。** 下次使用只需重开 SSH 隧道。关闭终端 B 会断开本机访问，Ubuntu 上的服务仍由 systemd 管理。

## 7 在 Mac 上接入 Android 手机

下面用 Apple Silicon Mac，浏览器和 SSH 隧道都在这台 Mac 上。**手机用 USB 接 Mac，Agent 也在 Mac 上运行。** 它会[主动连接服务器](https://github.com/SonicCloudOrg/sonic-agent/blob/v2.7.2/src/main/java/org/cloud/sonic/agent/transport/TransportConnectionThread.java#L42-L56)，不需要给云服务器开放手机端口。

### 准备 Agent 目录

在控制台进入「设备中心 → Agent 中心」，新增 Agent，保管好生成的 Key。打开 Mac 的**终端 C**，用 `uname -m` 确认显示 `arm64`。下面用 [Homebrew](https://brew.sh/) 安装 [JDK 17](https://formulae.brew.sh/formula/openjdk@17)，如果没有 `brew` 命令，先按官网说明安装 Homebrew。

下载 [v2.7.2 官方发布包](https://github.com/SonicCloudOrg/sonic-agent/releases/tag/v2.7.2)，保留配套的 `config`、`mini`、`plugins` 和 JAR。[这版 Agent 启动时会递归放宽当前目录权限](https://github.com/SonicCloudOrg/sonic-agent/blob/v2.7.2/src/main/java/org/cloud/sonic/agent/tools/EnvCheckTool.java#L97)，所以要用独立的私有父目录。不要在家目录、下载目录或项目根目录直接启动。

```bash
brew install openjdk@17
(
  set -e
  mkdir -m 700 "$HOME/sonic-private"
  cd "$HOME/sonic-private"
  curl -fL -o agent.zip \
    https://github.com/SonicCloudOrg/sonic-agent/releases/download/v2.7.2/sonic-agent-v2.7.2-macosx_arm64.zip
  unzip -q agent.zip -d agent
  cd agent
  ls -d config mini plugins sonic-agent-macosx-arm64.jar
  chmod u+x plugins/{adb,sonic-android-supply,sonic-ios-bridge,sonic-go-mitmproxy}
)
```

上面仅在首次解压时运行。确认四项都存在，再执行 `nano "$HOME/sonic-private/agent/config/application-sonic-agent.yml"`。只替换文件顶部的 `sonic` 部分，保留后面的 `modules`。用空格缩进，把 Key 换成控制台里刚生成的值。按 Control + O、回车保存，Control + X 退出。

```yaml
sonic:
  server:
    host: 127.0.0.1
    port: 13072
  agent:
    host: 127.0.0.1
    port: 17777
    key: "在这里填入自己的 Agent Key"
```

### 先看 USB 再看平台

在自己可测试的 Android 手机上开启[开发者选项和 USB 调试](https://developer.android.com/tools/adb#Enabling)，用数据线连接，解锁并确认电脑授权。这里使用包内的 ADB，`unset` 只影响当前终端。

```bash
cd "$HOME/sonic-private/agent" && unset ANDROID_HOME
./plugins/adb devices -l
```

设备号后应显示 **`device`**。`unauthorized` 时先解锁确认授权，列表为空时先换数据线或 USB 口。确认没有其他 Agent 正在使用这部手机，再从**同一个终端**启动。

```bash
(
  set -e
  cd "$HOME/sonic-private/agent"
  test -f config/application-sonic-agent.yml
  unset ANDROID_HOME
  "$(brew --prefix openjdk@17)/bin/java" \
    -Dfile.encoding=UTF-8 -Dserver.address=127.0.0.1 \
    -jar sonic-agent-macosx-arm64.jar
)
```

**检查**　终端出现 `server auth successful!`，说明 Key 和连接通过了认证。再去「设备中心」确认手机为 `ONLINE`。看到认证成功后，另开 Mac 终端执行 `chmod -R go-rwx "$HOME/sonic-private/agent"` 收紧权限。保持隧道、Agent 和 Mac 唤醒，第一次点「马上使用」时按手机提示安装 Sonic 和 UiAutomator2 配套应用。

## 8 跑第一条带截图的用例

第一次只验证一件事，**让报告里出现一张刚拍的手机截图**。先把测试手机停在不含私人信息的页面，确认已解锁。

1. 在刚建的项目中新建 Android 用例，起名「截图冒烟」。进入「设备中心 → 马上使用 → UI 自动化」，选中项目并绑定这个用例。
2. 添加步骤，在操作类型中选「获取截图」，保存。先退出远控，等设备从 `DEBUGGING` 回到 `ONLINE`。
3. 回项目的「测试套件」，新增套件，只选择这条用例和这台设备，保存后运行一次。
4. 打开「测试报告」里本次新生成的报告，确认收到 **1/1 台**结果、截图步骤成功、点击缩略图能打开原图。若任务通过但图打不开，直接查 Folder 和图片地址。

**再加一个真实断言。** 我在中文 Redmi 上打开时钟，先确认起始页是「闹钟」，点「秒表」，读取页面标题并断言等于「秒表」，截图，再切回「闹钟」并断言。这样即使最后手机停在闹钟页，报告也会留下一张秒表截图。不同系统的元素定位可能不同，具体写法见[双端真机回归记录](/notes/sonic-device-testing/)。

## 卡在哪一步就查哪一层

| 现象 | 先做这项检查 |
| --- | --- |
| 刷新子页面出现 404 | 检查 Nginx 的 `try_files` 和 `web/index.html` |
| 首页 200，接口 502 | 在 Ubuntu 用 `ss` 查 13073，确认 Gateway 已启动 |
| 首页显示「后台准备中」，接口 503 | 先重试第 5 步。只有 Controller 失败就查数据库和 Controller，两个都失败就查 Eureka 和服务注册 |
| JSON 解析遇到 `<` | 查看响应开头，可能拿到了前端 HTML。核对 `/server/` 代理与[路径替换规则](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass) |
| 没有注册按钮 | 看 `loginConfig` 的 `registerEnable`。第 6 步完成后关闭注册是预期行为 |
| SSH 提示地址已占用 | 在本机执行 `lsof -nP -iTCP:13072 -sTCP:LISTEN`，检查是否已有隧道。只改本地端口会影响截图地址 |
| 能登录，Agent 却离线 | 在 Mac 打开同一控制台地址，检查 Key、启动目录和 Nginx 的 [WebSocket 升级头](https://nginx.org/en/docs/http/websocket.html) |
| 手机在线，点击没反应 | 确认手机已解锁、辅助应用安装成功。我的 Redmi 还需开启「USB 调试（安全设置）」 |
| 报告有结果，截图打不开 | 先在同一台 Mac 上打开图片链接。其他电脑上的 `127.0.0.1` 指向那台电脑自己 |

在 Ubuntu 上查看最近的服务日志。比如只有 Controller 异常，就运行下面第一行。也可将 `controller` 换成 `gateway`、`folder` 或 `eureka`。日志可能包含登录令牌或 Agent Key，对外分享前先脱敏。

```bash
sudo journalctl -u sonic-native@controller -n 80 --no-pager
sudo journalctl -u mysql -n 40 --no-pager
sudo tail -n 30 /var/log/nginx/error.log
```

## 从旧环境迁移时的三个坑

下面是我从六个 Docker 容器迁到 Ubuntu 的现场记录。**全新安装到第 8 步就结束了。** 原机器为避开旧实例，单独运行 MySQL 8.0.46，端口用 `13306`。上面的空机教程简化为发行版服务和 `3306`，首次验收也简化成一条截图用例。下面的数字来自迁移实测。

<details class="sonic-script">
<summary>只导出数据库，旧报告里的图片会丢</summary>

我先暂停调度，等套件和远控结束，停 Web 和四个 Java 容器，保留 MySQL 5.7 做一致性导出。一起保存 SQL、逐表行数、配置和 `imageFiles`、`keepFiles`、`recordFiles`、`packageFiles`。新库导入后，把四个目录放回 Java 工作目录，再比对行数和文件校验值。此次 37 张表行数一致，4 张历史截图核验通过。

旧卷只覆盖到报告 #11。迁移后新跑的 #12 收到 1/1 台，6 个时钟用例步骤通过，连同驱动和诊断事件共 11 条记录。通过 Folder 读回的秒表截图为 55,877 字节。回退前要重新停写，把新增数据和附件单独备份。两份备份都留在同一台主机上仍有风险，另存一份到异机。

</details>

<details class="sonic-script">
<summary>库是 utf8mb4，写入表情仍然报 1366</summary>

旧 SQL 带回了原来的列定义。写入 `Hello مرحبا 🙂` 时，旧的 `utf8mb3` 列存不下最后一个字符。用 `sudo mysql sonic` 进入目标库再查列。

```sql
SELECT TABLE_NAME, COLUMN_NAME, CHARACTER_SET_NAME, COLLATION_NAME
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('steps', 'elements', 'global_params', 'result_detail')
  AND CHARACTER_SET_NAME IS NOT NULL
ORDER BY TABLE_NAME, ORDINAL_POSITION;
```

我先备份、停写，在副本检查索引长度、唯一值和类型，再将这四张表涉及的文本列转换为 `utf8mb4`，并复核行数和临时表读写。[MySQL 整表转换](https://dev.mysql.com/doc/refman/8.0/en/alter-table.html)可能改变列类型，先检查再处理。

</details>

<details class="sonic-script">
<summary>另一台电脑能打开控制台，却看不到截图或实时画面</summary>

从[单机部署](/notes/sonic-macos-deploy/)改成跨机器访问后，我给浏览器另外加了带认证的 HTTPS 入口，Agent 继续走 SSH。代理把报告里的图片地址换成浏览器可访问的地址，原库保持不变。报告可能返回 `text/plain`，也可能是 `application/json`，要同时处理，并让上游返回未压缩的内容。通过 HTTPS 再次下载报告 #12 的截图，仍为 55,877 字节。

实时投屏还有一条从浏览器到 Agent 的连接。我的异地演示用到了单独开发的中继和投屏扩展。第 7 步的回环配置适用于浏览器和 Agent 在同一台 Mac 上的场景，不能把云端控制台能登录当作异地远控已经可用。

</details>
