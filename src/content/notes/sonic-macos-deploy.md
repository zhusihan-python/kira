---
title: 在 Mac 上从源码部署 Sonic，怎样确认后台就绪？
date: "2026-12-11"
relatedProject: sonic
sourceNote: Sonic v2.7.2 · Apple Silicon Mac 构建与部署记录
summary: 首页返回了 200，控制台却一直提示「后台准备中」。排查这次 503 后，我在启动时多做了一项检查，从 Web 入口请求 Controller 的 OpenAPI 文档。
---

## 六个容器和一个宿主进程

我在一台 Apple Silicon MacBook 上部署了开源真机测试平台 Sonic。Docker Desktop 运行平台服务，Mac 上的 Agent 直接调用 ADB 和 Xcode，负责操作 USB 连接的手机。

<figure class="sonic-stack">
  <figcaption>Docker Desktop · 6 个容器</figcaption>
  <div class="sonic-request">
    <div><strong>Web</strong><span>Nginx · 入口 3000</span></div>
    <div><strong>Gateway</strong><span>转发 API 请求</span></div>
    <div><strong>Controller</strong><span>处理平台业务</span></div>
  </div>
  <div class="sonic-services">
    <div><strong>Eureka</strong><span>服务发现</span></div>
    <div><strong>Folder</strong><span>截图与附件</span></div>
    <div><strong>MySQL 5.7</strong><span>项目与用例数据</span></div>
  </div>
  <div class="sonic-host"><strong>Mac 上的 Agent</strong><span>接收任务 → 操作真机 → 回传结果</span></div>
</figure>

访问首页时，Nginx 读出静态文件就能返回 200。登录请求还要经过 Gateway，交给 Controller 处理。要判断能否登录，至少得先走通这条路径。[Web 代理配置](https://github.com/SonicCloudOrg/sonic-client-web/blob/v2.7.2/nginx.conf) · [上游 Compose 配置](https://github.com/SonicCloudOrg/sonic-server/blob/v2.7.2/docker-compose.yml)

## 从同一个标签构建三个工程

我把三个仓库放在同一目录，用自己写的 `sonic-local.sh` 从各自的 `v2.7.2` 标签导出源码。这样即使当前分支向前走了，构建输入依然明确。

```bash
for repo in sonic-server sonic-client-web sonic-agent; do
  git clone --branch v2.7.2 \
    "https://github.com/SonicCloudOrg/$repo.git"
done
```

构建前，脚本会替换临时源码里的 `SONIC_VERSION`。Server 和 Agent 的 `pom.xml` 填 `2.7.2`，Web 的 `index.html` 填 `v2.7.2`。

1. **Server** 用 Maven 和 JDK 17 打包，再分别构建 Eureka、Gateway、Controller 和 Folder 四个镜像。
2. **Web** 在 Node 16 容器中构建静态页面，打进 Nginx 镜像。这五个应用镜像都选用 `linux/amd64`。我在上游 Compose 配置里另加了 MySQL 5.7，用命名卷保存数据，让 Controller 等数据库健康检查通过再启动。
3. **Agent** 用 Maven 参数 `-Dplatform=macosx-arm64` 构建 JAR，再从同版本 macOS ARM64 发布包取出 `plugins/`，补齐 ADB、iOS Bridge 和设备端安装包。[Agent 发布包](https://github.com/SonicCloudOrg/sonic-agent/releases/tag/v2.7.2)

<details class="sonic-script">
<summary>查看构建四个 Server 镜像的命令</summary>

在三个仓库的上级目录执行。下面只构建后端，示例镜像标签统一用 `2.7.2`。启动时要让 Compose 引用这些本地镜像。

```bash
(
  set -euo pipefail
  stage=$(mktemp -d)
  git -C sonic-server archive v2.7.2 | tar -x -C "$stage"
  cd "$stage"
  sed -i '' 's/SONIC_VERSION/2.7.2/g' pom.xml

  docker run --rm -v "$PWD:/src" -w /src \
    -v sonic-local-maven:/root/.m2 \
    maven:3.9-eclipse-temurin-17 \
    mvn -B package -Dmaven.test.skip=true

  for service in eureka gateway controller folder; do
    docker build --platform linux/amd64 \
      -t "sonic-local/sonic-server-$service:2.7.2" \
      -f "sonic-server-$service/src/main/docker/Dockerfile" .
  done
)
```

</details>

两次构建中断的位置不同。第一次是 Docker 拉取 Web 基础镜像时拿不到令牌，可以单独拉取该镜像，检查 Docker Desktop 的网络和代理。第二次两个 Maven 任务都显示 `BUILD SUCCESS`，随后 Agent 工具包下载中断。这时应检查 ZIP 能否通过 `unzip -tq` 校验，以及 Agent 目录里的工具是否齐全。

因此，脚本分别记下平台和 Agent 的构建结果。前五个应用镜像都生成后写入 `server-ready`，Agent 装配完成后才写入 `ready`。只完成前者时，就可以先检查控制台了。

## 从 503 查到服务注册

Sonic v2.7.2 的前端收到 HTTP 503 会显示「后台准备中」。我在本机用下面两条请求分别检查首页和 Controller，第二条还会把响应解析成 JSON，读出 OpenAPI 版本。[前端错误处理](https://github.com/SonicCloudOrg/sonic-client-web/blob/v2.7.2/src/http/axios.js#L87-L91)

```bash
base=http://127.0.0.1:3000
curl -fsS -o /dev/null -w 'Web HTTP %{http_code}\n' "$base/"
curl -fsS "$base/server/api/controller/v3/api-docs" |
  python3 -c 'import json,sys; print(json.load(sys.stdin)["openapi"])'
```

这次 Gateway 日志里出现了 `No servers available for service: sonic-server-controller`。对齐两份日志的时间后，我发现 Controller 先收到了 Eureka 注册成功的 204 响应。约 3 秒后，Gateway 仍在报找不到可用实例。于是我把**请求能否经由网关到达 Controller** 也纳入了就绪检查。

如果第二条请求持续失败，我会先看 MySQL 是否健康，再查 Controller 启动日志，核对 Controller 和 Gateway 连接的 Eureka 地址与凭据。最终这台 Mac 上六个容器都在运行，MySQL 显示 `healthy`，两条命令分别返回 `Web HTTP 200` 和 `3.0.1`。

## 最后确认 Agent 在线

日常启动时，`./sonic-local.sh server` 复用现成的应用镜像，轮询首页和接口，等到首页可访问且接口响应含有 `"openapi"`。`./sonic-local.sh status` 列出容器状态。上面的 Python 命令是我手动复核版本号时用的。

首次登录控制台后，在「设备中心 → Agent 中心」新增 Agent 并复制 Key。另开终端，选好本机 JDK 17，运行 `./sonic-local.sh agent`，按提示输入 Key。

看到日志里的 `server auth successful!`，再到 Agent 中心确认在线，就可以接手机了。下一篇记录[怎样用 Sonic 跑通 Redmi 和 iPhone 真机回归](/notes/sonic-device-testing/)。
