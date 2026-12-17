# App 接口变更抓包排障与去广告维护手册（Loon 实战版）

国内 App 迭代频繁，日常维护去广告插件只会遇到两类场景：**① 正常功能被误杀**（如不能发表情、小程序白屏、无法上传图片）；**② App 升级后广告又出来了**（接口路径如 `/v6/homefeed` 升到了 `/v7/homefeed`，或 JSON 字段改名）。

按下面这套标准流程，3～5 分钟即可定位并修复。

---

## 场景一：正常功能异常（1 分钟二分定位法）

当遇到某个 App 按钮失效、图片发不出去、页面加载转圈时：

### 第 1 步：确认是不是该 App 的去广告插件引起的
1. 打开 **Loon → 配置 → 插件**，找到对应 App 的去广告插件（如 `小红书去广告`），**暂时关闭开关**。
2. **后台彻底划掉该 App 并重新打开**（很多配置在冷启动 `/config` 接口拉取并缓存，不杀进程重开不会生效）。
3. 重试刚才失败的操作：
   - **恢复正常** → 100% 是该插件内的 `[MitM]` 域名或 `[Rewrite] / [Script]` 规则误伤。
   - **依然失败** → 不是该插件的问题，继续看下面第 2 步查全局 `REJECT`。

### 第 2 步：在 Loon「网络请求」里揪出具体被拦或被改的请求
1. 重新打开插件，进入 **Loon → 仪表盘（或底部网络请求）→ 请求记录**。
2. 切回出问题的 App **复现一次操作**（例如点击「添加表情」），立刻切回 Loon 请求记录：
   - **先筛 `REJECT`（标红请求）**：看是否有非 `ads-*` / 非 `httpdns` 的正常业务域名被拒（例如对象存储、风控校验域名）。
   - **再看带 `MitM / Script / Rewrite` 标记的请求**：
     - 如果某个**上传/媒体存储域名**（特征：含 `upload`、`cos`、`oss`、`vod`、`ci.`、`up.`，请求方法为 `PUT` 或大体积 `POST multipart/form-data`）出现在了该插件的 `[MitM] hostname` 里 → **直接把该域名从插件 `[MitM]` 中删掉**（二进制上传 SDK 往往带签名或证书校验，绝不能做 MITM）。
     - 如果是启动配置接口（如 `system_service/config`、`init`、`bootstrap`）被 JS 脚本删多了字段 → 打开对应 `scripts/<App>/*.js`，把 `delete obj.data[...]` 收敛到只删 `splash` / `ad` 字段。

---

## 场景二：App 升级后广告又出来了（新接口抓包 4 步法）

现代国内 App 默认有两层防抓包机制：**QUIC（HTTP/3 UDP）** 和 **HTTPDNS**。只要按下面 4 步做，就能在 iPhone 或 Mac Loon 上直接抓到干净的明文 JSON：

### 第 1 步：确保压制 QUIC（强制降级回 HTTPS/TCP）
Loon 的 MITM 只能解密 TCP 上的 HTTPS，看不到 UDP 上的 QUIC 流量。
- 检查目标插件的 `[Rule]` 段是否已有压制该 App 主域名的 QUIC 规则；若没有，先加上：
  ```ini
  [Rule]
  AND, ((PROTOCOL, QUIC), (DOMAIN-SUFFIX, 目标主域名.com)), REJECT
  ```
- 同时确保 `HTTPDNS拦截器`（`Block_HTTPDNS.lpx`）处于启用状态，防止 App 绕过域名直接连死 IP。

### 第 2 步：开启按需抓包（只抓目标域名，避免满屏噪音）
1. 打开 **Loon → 工具 / 仪表盘 → HTTP 抓包（Capture）**。
2. **不要开全局 MITM**！只在插件或临时 MITM 主机名里填入目标 API 域名（先不填上传/CDN 域名；如果不知道新域名，可先不开内容解密看一眼请求记录里刷广告时访问了哪个 `api.*.com` 域名，再把它加进 MITM `hostname`）。
3. 点击 **开始抓包**，打开目标 App（必要时杀后台冷启动一次以抓开屏接口，或下拉刷新一次信息流以抓推荐流接口），看到广告出现后立刻回 Loon **停止抓包**。

### 第 3 步：识别广告接口与 JSON 特征
在抓包结果里按域名过滤，重点找体积在 `5 KB ~ 200 KB` 的 `application/json` 响应：
- **开屏广告接口**：URL 通常含 `splash`、`preload`、`launch`、`start_ad`、`system_service/config`；JSON 里通常有 `ads`、`splash_list`、`start_time / end_time`、`duration`、`wait_time`。
  - **最稳改法**：优先用 `reject_dict(200)`（直接返回空 `{}`）或把 `start_time / end_time` 改成 `2090` 年（`3818332800`），比粗暴返回 `404` 更不容易引发客户端重试卡顿。
- **信息流 / 搜索流广告接口**：URL 通常含 `feed`、`homefeed`、`recommend`、`timeline`、`search`；JSON 的 `data.items[]` 数组里，正常内容与广告卡片通常有明显区分字段，例如：
  - `ad_info` / `ads_info` / `is_ad: true` / `ad_campaign_id`
  - `model_type` / `card_type`（正常内容往往是 `"note"` / `"ugc"`，推广卡片是 `"ad"` / `"live_v2"` / `"commercial"`）

### 第 4 步：导出响应样本交给 AI Agent 生成规则并上线
1. 在 Loon 抓包详情页，点开那条包含广告的请求，复制 **请求 URL** 和 **响应体（Response Body JSON）**（复制前随手删掉 Header 里的 `Cookie` / `Authorization`，只留 URL 和响应 JSON 结构即可）。
2. 在电脑上打开本仓库（`~/projects/loon-plugins`），直接把 URL 和 JSON 发给 Agent：
   > “这是某 App 升级后的信息流接口 URL 和响应 JSON，帮我在 `~/projects/loon-plugins` 对应的插件里更新纯去广告过滤规则（优先用 Loon 原生 `response.jq` 或轻量 JS，不要碰非广告字段），跑完 `python3 tools/audit.py` 后推送到 GitHub。”
3. `git push` 后，在手机 Loon → **插件** 页面下拉刷新（或点进该插件点一次更新），新规则即刻生效。

---

## 场景三：安全同步上游社区的规则更新

本仓库自带 `tools/check_upstream.py`，**绝不自动覆盖本地文件**，只做差异预览：

```bash
cd ~/projects/loon-plugins
python3 tools/check_upstream.py
```

- 脚本会把上游最新文件拉到系统临时目录，并打印哪些文件发生了变化以及具体的 `unified diff`。
- 看到上游适配了某个 App 的新广告接口时，只把**纯去广告**的那几行正则或 JSON 过滤挑进来（避开上游可能夹带的水印破解、远程脚本替换或过度删字段），最后执行：

```bash
python3 tools/audit.py
git add -A && git commit -m "fix(<app>): update ad endpoint regex" && git push
```
