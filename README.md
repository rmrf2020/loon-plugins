# loon-plugins

个人自托管、经源码静态审计与净化的 **Loon** 去广告及工具插件集（所有运行时 `.js` 与 `.jq` 资源均在仓内闭环固定，不依赖外部第三方个人域名，杜绝 MITM 脚本供应链投毒或上游静默改崩正常功能）。

## 目录结构

| 目录 | 说明 |
|---|---|
| `plugins/` | Loon `.lpx` 插件文件（25 个），内部脚本与 JQ 路径全部指向本仓库 `main` 分支固定直链 |
| `scripts/` | 经审计固化的 JavaScript 响应/请求处理脚本 |
| `jq/` | 纯声明式 JQ JSON 裁剪过滤器（高德、哔哩哔哩、什么值得买） |
| `docs/CAPTURE_GUIDE.md` | **接口变更抓包排障与规则维护实战手册**（功能误伤定位、新广告接口抓包、AI 辅助写规则） |
| `tools/audit.py` | 仓库安全与完整性门禁（断链检查、第三方未固定脚本检查、危险调用与私网信息扫描） |
| `tools/check_upstream.py` | 上游规则差异对比工具（只拉取对比 `diff`，人工/Agent 审计后再决定是否合入） |

## 重点净化记录

- **`RedPaper_remove_ads.lpx`（小红书纯去广告修复版）**：
  - 移除了对图片对象存储桶 `ci.xiaohongshu.com` 的 MITM 解密，保障私信/群聊添加自定义表情与图片上传 100% 正常；
  - 在 `/v1/system_service/config` 中保留 `data.store` 与 `app_theme`，仅剔除 `loading_img` 与 `splash`；
  - 移除了评论区强改 `comment_type`、篡改 `red_id` 字段以及滑动信息流时高频写盘（`$persistentStore.write`）的非去广告逻辑。
- **`PinDuoDuo_remove_ads.lpx`**：二级前端净化 chunk 已与官方包逐行比对并固化入库，消除外部远程脚本注入。
- **`WexinMiniPrograms_Remove_ads.lpx`**：移除了茶颜悦色小程序中已失效（`404`）的外部横幅图片替换。

## 致谢与上游来源

本仓库规则与脚本整理自开源社区优秀项目（包括但不限于 `RuCu6`、`fmz200`、`kokoryh`、`Maasea`、`VirgilClyne / NSRingo`、`zZPiglet`、`baby`、`luestr / kelee`），原始版权归各原作者所有，仅作个人去广告审计固化与研究学习使用。
