/*
 * RedPaper (Xiaohongshu) Pure Adblock Script
 * Derived from RuCu6/fmz200 upstream; purified for pure adblocking only:
 *   - Preserves `obj.data.store` & `app_theme` in /v1/system_service/config (fixes chat custom emoji/sticker store)
 *   - Removes comment_type mutation & red_id->fmz200 field tampering
 *   - Removes $persistentStore write spam on feed scroll
 */

const url = $request.url;
if (!$response.body) $done({});

let obj;
try {
  obj = JSON.parse($response.body);
} catch (e) {
  $done({});
}

if (url.includes("/v1/system/service/ui/config")) {
  // 移除侧边栏营销活动挂件
  if (obj?.data?.sideConfigHomepage?.componentConfig?.sidebar_config_cny_2025) {
    obj.data.sideConfigHomepage.componentConfig.sidebar_config_cny_2025 = {};
  }
  if (obj?.data?.sideConfigPersonalPage?.componentConfig?.sidebar_config_cny_2025) {
    obj.data.sideConfigPersonalPage.componentConfig.sidebar_config_cny_2025 = {};
  }
} else if (url.includes("/v1/system_service/config")) {
  // 仅移除开屏加载图与广告配置，严格保留 store / app_theme 以免破坏聊天自定义表情与正常功能
  const adKeys = ["loading_img", "splash"];
  if (obj?.data) {
    for (const k of adKeys) {
      delete obj.data[k];
    }
  }
} else if (url.includes("/v2/system_service/splash_config")) {
  // 开屏广告组时间戳推迟至 2090 年
  if (obj?.data?.ads_groups?.length > 0) {
    for (const g of obj.data.ads_groups) {
      g.start_time = 3818332800;
      g.end_time = 3818419199;
      if (g?.ads?.length > 0) {
        for (const ad of g.ads) {
          ad.start_time = 3818332800;
          ad.end_time = 3818419199;
        }
      }
    }
  }
} else if (url.includes("/v2/note/widgets")) {
  // 笔记详情页商业推广小部件
  const adWidgets = ["cooperate_binds", "generic", "note_next_step", "widget_list", "widgets_nbb", "widgets_ncb", "widgets_ndb"];
  if (obj?.data) {
    for (const k of adWidgets) {
      delete obj.data[k];
    }
  }
} else if (url.includes("/v2/user/followings/followfeed")) {
  // 关注页仅保留好友动态
  if (obj?.data?.items?.length > 0) {
    obj.data.items = obj.data.items.filter((i) => i?.recommend_reason === "friend_post");
  }
} else if (url.includes("/v4/followfeed")) {
  // 关注列表过滤“可能感兴趣的人”
  if (obj?.data?.items?.length > 0) {
    obj.data.items = obj.data.items.filter((i) => !["recommend_user"].includes(i?.recommend_reason));
  }
} else if (url.includes("/v5/recommend/user/follow_recommend")) {
  if (obj?.data?.title === "你可能感兴趣的人" && obj?.data?.rec_users?.length > 0) {
    obj.data = {};
  }
} else if (url.includes("/v4/note/videofeed")) {
  // 视频流仅过滤带 ad 标记的广告项（不写持久化存储）
  if (Array.isArray(obj?.data)) {
    obj.data = obj.data.filter((item) => item?.model_type === "note" && !Object.prototype.hasOwnProperty.call(item, "ad"));
  }
} else if (url.includes("/v6/homefeed")) {
  // 首页信息流过滤赞助、带货、商品与直播推广卡片
  if (Array.isArray(obj?.data)) {
    obj.data = obj.data.filter((item) => {
      if (item?.model_type === "live_v2") return false;
      if (Object.prototype.hasOwnProperty.call(item, "ads_info")) return false;
      if (Object.prototype.hasOwnProperty.call(item, "card_icon")) return false;
      if (Object.prototype.hasOwnProperty.call(item, "note_attributes")) return false;
      if (item?.note_attributes?.includes?.("goods")) return false;
      if (item?.has_related_goods === true) return false;
      if (item?.related_ques) delete item.related_ques;
      return true;
    });
  }
} else if (url.includes("/v10/search/notes")) {
  // 搜索结果仅保留正常笔记，过滤商业推广卡片
  if (Array.isArray(obj?.data?.items)) {
    obj.data.items = obj.data.items.filter((i) => i?.model_type === "note");
  }
} else {
  $done({});
}

$done({ body: JSON.stringify(obj) });
