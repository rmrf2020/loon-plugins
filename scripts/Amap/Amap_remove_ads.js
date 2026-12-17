const url = ($request && $request.url) || "";
const rawBody = $response && $response.body;
if (typeof rawBody !== "string" || !rawBody) $done({});

const LOAN_RE = /借钱|贷款|现金|花呗|白条|省钱卡|福利/;
const MINE_KEEP_CARD = /^(?:MineNewFootprintCard|MineFootprint|MineNewVirtualAssetCard|MineVirtualAsset|MineUserInfo|MineHeader|MyOrderCard|MineNewBEntranceCard)/i;
const MINE_DROP_CARD = /^(?:MineMemberRecommendTaskCard|UserCircleCard|PopularActivitiesCard|ContentCenterFeedCard|MineGameCard|MineBannerCard|MineFinanceCard|MineMarketingCard)/i;

const SSE_DROP_CARDS = {
  C2TaxiBizContainer: 1,
  WaterfallContainer: 1,
  PmtMultiCard: 1,
};
const SSE_DROP_SUBS = {
  c2_default: 1,
  double_feed: 1,
  content_center_feed: 1,
  qs_feeds: 1,
};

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

function shouldDropHomeQsEvent(ev) {
  if (!ev || typeof ev !== "object") return false;
  if (ev.is_done === true) return false;
  const comp = ev.component;
  if (!comp || typeof comp !== "object") return false;
  if (comp.think_type) return true;
  const cd = comp.data;
  if (!cd || typeof cd !== "object") return false;
  if (cd.type === "loading") return true;
  if (SSE_DROP_SUBS[cd.module_type] || SSE_DROP_SUBS[cd.sub_type]) return true;
  const inner = cd.data;
  if (inner && typeof inner === "object") {
    if (SSE_DROP_SUBS[inner.sub_type] || inner.sub_type === "think") return true;
    const mods = inner.modules;
    if (mods && typeof mods === "object") {
      if (mods.PmtContainer && !mods.AiCardContainer_0) return true;
      for (const k of Object.keys(mods)) {
        const m = mods[k];
        if (m && typeof m === "object" && SSE_DROP_CARDS[m.card_id]) return true;
      }
    }
  }
  return false;
}

function shouldDropExploreEvent(ev) {
  if (!ev || typeof ev !== "object") return false;
  if (ev.is_done === true) return false;
  return !!ev.component;
}

function filterSseStream(text, dropPredicate) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(/\r?\n/);
  const out = [];
  let pendingEventLine = null;
  let changed = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("event:")) {
      pendingEventLine = line;
      continue;
    }
    const isDataPrefixed = line.startsWith("data:");
    const payloadStr = isDataPrefixed ? line.slice(5).trim() : line.trim();
    if (payloadStr.startsWith("{")) {
      let ev = null;
      try {
        ev = JSON.parse(payloadStr);
      } catch (_) {}
      if (ev && dropPredicate(ev)) {
        changed = true;
        pendingEventLine = null;
        if (i + 1 < lines.length && lines[i + 1] === "") i++;
        continue;
      }
      if (ev && "next_page_num" in ev) {
        delete ev.next_page_num;
        changed = true;
        if (pendingEventLine !== null) {
          out.push(pendingEventLine);
          pendingEventLine = null;
        }
        out.push((isDataPrefixed ? "data: " : "") + JSON.stringify(ev));
        continue;
      }
    }
    if (pendingEventLine !== null) {
      out.push(pendingEventLine);
      pendingEventLine = null;
    }
    out.push(line);
  }
  return changed ? out.join(eol) : null;
}

try {
  if (/\/v1\/ai_rec\/home_qs(?:\?|$)/i.test(url)) {
    const filtered = filterSseStream(rawBody, shouldDropHomeQsEvent);
    $done(filtered !== null ? { body: filtered } : {});
  } else if (/\/v1\/ai_rec\/home_explore(?:\?|$)/i.test(url)) {
    const filtered = filterSseStream(rawBody, shouldDropExploreEvent);
    $done(filtered !== null ? { body: filtered } : {});
  } else if (/\/ws\/shield\/dsp\/profile\/index\/nodefaas/i.test(url)) {
    const obj = JSON.parse(rawBody);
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
    const obj = JSON.parse(rawBody);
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
