# loon-plugins

自维护、经源码审计与净化的 **Loon** 去广告及工具插件集。所有插件（`.lpx`）、图标（`.png`）、脚本（`.js`）与过滤器（`.jq`）均在本仓库内完全闭环托管，无任何第三方外部脚本或图标外链依赖。

## 目录结构

| 目录 | 说明 |
|---|---|
| `plugins/` | 25 个 Loon `.lpx` 插件（极简无外链头信息，所有资源直链均固定指向本仓） |
| `icons/` | 25 个本地化插件图标 |
| `scripts/` | 净化后的 JavaScript 响应/请求处理脚本 |
| `jq/` | 声明式 JQ JSON 裁剪过滤器 |
| `docs/CAPTURE_GUIDE.md` | **接口变更抓包排障与去广告规则维护手册** |
| `tools/audit.py` | 仓库安全、隐私与零外链完整性门禁 |

## 重点定制与净化

- **高德地图（`Amap_remove_ads`）**：
  - 压制 `amap.com` 的 QUIC（HTTP/3）与阿里 `amdc` HTTPDNS 绕过，确保 MITM 稳定命中；
  - 深度精简「我的」页面：保留足迹、语音包/爱车卡片与「订单 / 收藏 / 待评价 / 钱包卡券」，剔除「借钱」入口以及订单下方的「达人任务」、营销活动横滑卡与底部「猜你喜欢」瀑布流。
- **小红书（`RedPaper_remove_ads`）**：
  - 纯去广告模式：仅过滤开屏、信息流、搜索与详情页推广，不劫持 `ci.xiaohongshu.com` 对象存储，不删 `data.store` 配置，保障聊天添加自定义表情与发图正常。
- **拼多多（`PinDuoDuo_remove_ads`）** 与 **微信小程序（`WexinMiniPrograms_Remove_ads`）**：
  - 二级净化脚本已审计内聚入库，清理失效资源链接。
