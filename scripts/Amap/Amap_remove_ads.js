const url = ($request && $request.url) || "";
const rawBody = $response && $response.body;
if (!rawBody) $done({});

let obj;
try {
  obj = JSON.parse(rawBody);
} catch (_) {
  $done({});
}

const LOAN_RE = /借钱|贷款|现金|花呗|白条|省钱卡|福利/;
const MINE_KEEP_CARD = /^(?:MineNewFootprintCard|MineFootprint|MineNewVirtualAssetCard|MineVirtualAsset|MineUserInfo|MineHeader|MyOrderCard|MineNewBEntranceCard)/i;
const MINE_DROP_CARD = /^(?:MineMemberRecommendTaskCard|UserCircleCard|PopularActivitiesCard|ContentCenterFeedCard|MineGameCard|MineBannerCard|MineFinanceCard|MineMarketingCard)/i;

function filterEntranceArray(arr, allowedIds) {
  if (!Array.isArray(arr)) return arr;
  const byId = arr.filter((it) => it && allowedIds.includes(Number(it.id)));
  if (byId.length > 0) return byId;
  return arr.filter((it) => it && !LOAN_RE.test(JSON.stringify(it)));
}

function cleanEntranceContainer(box) {
  if (!box || typeof box !== "object") return;
  if (Array.isArray(box.entranceList_1)) {
    box.entranceList_1 = filterEntranceArray(box.entranceList_1, [7, 8, 10, 17]);
  }
  if (Array.isArray(box.entranceList_2)) {
    box.entranceList_2 = filterEntranceArray(box.entranceList_2, [32, 4, 9, 16, 14]);
  }
  if (Array.isArray(box.entranceList)) {
    box.entranceList = box.entranceList.filter((it) => it && !LOAN_RE.test(JSON.stringify(it)));
  }
}

try {
  if (/\/ws\/shield\/dsp\/profile\/index\/nodefaas/i.test(url)) {
    if (obj?.data && typeof obj.data === "object") {
      delete obj.data.tipData;
      delete obj.data.wallet;
      delete obj.data.memberInfo;

      if (Array.isArray(obj.data.cardList)) {
        let cutWeight = null;
        for (const c of obj.data.cardList) {
          const key = String(c?.dataType || c?.dataKey || "");
          if (/^MineMemberRecommendTaskCard/i.test(key) && typeof c?.weight === "number") {
            cutWeight = cutWeight === null ? c.weight : Math.max(cutWeight, c.weight);
          }
        }

        const kept = [];
        for (const c of obj.data.cardList) {
          if (!c || typeof c !== "object") continue;
          const key = String(c.dataType || c.dataKey || "");
          const altKey = String(c.dataKey || c.dataType || "");
          const serialized = JSON.stringify(c);

          // 命中「达人任务」及排序在其下方的所有卡片一律截断丢弃
          if (
            MINE_DROP_CARD.test(key) ||
            MINE_DROP_CARD.test(altKey) ||
            serialized.includes("达人任务") ||
            serialized.includes("天天领现金") ||
            serialized.includes("啾啾环游记") ||
            serialized.includes("猜你喜欢")
          ) {
            continue;
          }
          if (cutWeight !== null && typeof c.weight === "number" && c.weight <= cutWeight) {
            continue;
          }
          // 白名单兜底：仅保留足迹、语音包/爱车资产、订单工具栏等顶部核心卡片
          if (key && !MINE_KEEP_CARD.test(key) && !MINE_KEEP_CARD.test(altKey)) {
            continue;
          }

          cleanEntranceContainer(c.content);
          cleanEntranceContainer(c.data);
          kept.push(c);
        }
        obj.data.cardList = kept;
      }
    }
    $done({ body: JSON.stringify(obj) });
  } else if (/\/ws\/info_bff\/(?:contentFeed|ContentCenter)/i.test(url)) {
    if (obj?.data?.modules?.waterfall?.data) {
      obj.data.modules.waterfall.data.list = [];
    } else if (obj?.data) {
      obj.data = {};
    }
    $done({ body: JSON.stringify(obj) });
  } else {
    $done({});
  }
} catch (_) {
  $done({});
}
