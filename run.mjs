// run.mjs — pdd-marketing 只读研究版
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import { resolveShops, groupGoodsIdsByShop } from "./stores.mjs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { resolveLedgerRoot, saveLedgerRoot, assertCan, recordIntent, recordResult, acquireLock, releaseLock } from "./product-ledger.mjs";

if (process.argv.includes("--check")) {
  const checkArg = process.argv.slice(2).find((x) => x !== "--check" && !x.startsWith("--")) || "";
  const { runCheck } = await import("./check.mjs");
  process.exit(await runCheck(checkArg));
}
const CFG_PATH = process.argv[2];
if (!CFG_PATH) { console.error("用法: node run.mjs marketing-config.json"); process.exit(2); }
async function readConfig(file) {
  let text;
  try { text = await fs.readFile(file, "utf8"); }
  catch (e) { console.error((e && e.code === "ENOENT" ? "配置文件不存在: " : "配置读取失败: ") + file + (e && e.code !== "ENOENT" ? " | " + e.message : "")); process.exit(2); }
  text = text.replace(/^﻿/, "");
  try { return JSON.parse(text); }
  catch (e) { console.error("配置 JSON 解析失败: " + file + " | " + e.message); process.exit(2); }
}
const CFG = await readConfig(CFG_PATH);
const SELF_DIR = path.dirname(fileURLToPath(import.meta.url));
const WORKER = String(CFG.worker || path.join(SELF_DIR, "worker-marketing.mjs")).replace(/\\/g, "/");
const EGO = String(CFG.ego || path.join(os.homedir(), ".local", "share", "ego", "active_version_dir", "ego-browser.exe")).replace(/\\/g, "/");
const RECORD_ROOT = String(CFG.recordRoot || "").replace(/\\/g, "/").replace(/\/$/, "");
const RUN_ID = String(CFG.runId || ("marketing-" + new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14)));
const RUN_DIR = path.join(RECORD_ROOT || ".", "_runs", RUN_ID);
const RESULT_DIR = path.join(RUN_DIR, "results");
const LOG_DIR = path.join(RUN_DIR, "logs");
const RUNTIME = path.join(os.tmpdir(), "pdd-marketing-runtime", RUN_ID);
const mode = String(CFG.mode || "");
let shops = (CFG.shops || []).map((s) => typeof s === "string" ? { shop: s } : s).filter((s) => s && s.shop);
const issues = [];
const addIssue = (code, q) => issues.push({ code, question: q });
if (!shops.length && Array.isArray(CFG.goodsIds) && CFG.goodsIds.length) {
  const g = await groupGoodsIdsByShop(LEDGER_ROOT, CFG.goodsIds);
  if (g.unknown.length) addIssue("unknown_shop", "未建档/索引缺失：" + g.unknown.join(", ") + "；先跑 node index.mjs add --shop <店铺> --goods-id " + g.unknown.join(","));
  else shops = [...g.byShop].map(([shop, goodsIds]) => ({ shop, goodsIds }));
}
const storeRes = await resolveShops(shops, { cfg: CFG, recordRoot: RECORD_ROOT });
shops = storeRes.shops;
for (const e of storeRes.errors) {
  const q = "storesConfig 读取失败：" + e.path + " | " + e.message;
  if (e.explicit) addIssue("stores_config_invalid", q); else console.error("WARN " + q);
}
if (storeRes.unresolved.length) addIssue("stores_not_found", "未解析 profile：" + storeRes.unresolved.join(", ") + "；可用映射：" + (storeRes.mapping.map((x) => x.shop + " → " + x.profile).join("; ") || "无") + "；请配置 storesConfig 或 <recordRoot>/_stores.json");
const LEDGER_ROOT = resolveLedgerRoot(CFG);
try { if (CFG.ledgerRoot && CFG.persistLedgerRoot !== false) saveLedgerRoot(LEDGER_ROOT); } catch {}
const READ_ONLY_MODES = new Set(["activity-list","store-activity-list","coupon-types","coupon-list","coupon-audit","platform-preview","platform-search","platform-scan","platform-record","platform-status","platform-inventory"]);
const readOnlyMode = READ_ONLY_MODES.has(mode);
if (!LEDGER_ROOT && !readOnlyMode) addIssue("ledger_root_required", "首次使用请指定运营日志目录 ledgerRoot，不要默认 C 盘");
if (!LEDGER_ROOT && readOnlyMode) console.error("WARN ledgerRoot 未配置（只读模式跳过记账）");

if (!["activity-list", "store-activity-list", "store-activity-create", "store-activity-close", "coupon-types", "coupon-audit", "coupon-create", "coupon-list", "coupon-close", "platform-preview", "platform-search", "platform-scan", "platform-enroll", "platform-cancel", "platform-record", "platform-status", "platform-inventory"].includes(mode)) addIssue("mode_invalid", "未知 mode：" + mode + "；支持模式见 SKILL.md");
if (!shops.length) addIssue("shops_missing", "config 需要 shops");
if (!CFG.recordRoot) addIssue("record_root_missing", "config 需要 recordRoot");
if (mode === "platform-preview" || mode === "platform-search" || mode === "platform-scan" || mode === "platform-enroll" || mode === "platform-inventory") {
  if (!CFG.activityId) addIssue("activity_id_missing", "需要 activityId");
  if (!CFG.activityType) addIssue("activity_type_missing", "需要 activityType");
  if ((mode === "platform-preview" || mode === "platform-search" || mode === "platform-enroll") && (!Array.isArray(CFG.goodsIds) || !CFG.goodsIds.length)) addIssue("goods_ids_missing", "platform-preview/platform-search 需要 goodsIds");
}
if (mode === "platform-enroll" && CFG.confirmSubmit === true && !["on", "off"].includes(String(CFG.trafficProtection || ""))) addIssue("traffic_protection_required", "报名前必须确认流量保护：trafficProtection 设为 on 或 off");
if (mode === "platform-enroll" && CFG.activityPrice != null) { const ap = Number(CFG.activityPrice); if (!Number.isFinite(ap) || ap <= 0) addIssue("activity_price_invalid", "activityPrice 必须是 >0 的数字"); }
if (mode === "coupon-create") {
  if (!CFG.couponType) addIssue("coupon_type_missing", "coupon-create 需要 couponType");
  const storeWide = CFG.couponType === "店铺关注券" && ["all", "全店", "store"].includes(String(CFG.followScope || "").toLowerCase());
  const hasItems = Array.isArray(CFG.items) && CFG.items.length;
  if (hasItems) {
    const ids = CFG.items.map((x) => String(x.goodsId || ""));
    if (new Set(ids).size !== ids.length) addIssue("coupon_items_duplicate", "items 里 goodsId 重复");
  }
  if (!storeWide && !hasItems && (!Array.isArray(CFG.goodsIds) || !CFG.goodsIds.length)) addIssue("coupon_goods_ids_missing", "coupon-create 需要 goodsIds 或 items（全店关注券可传 followScope:all）");
  if (!hasItems && !Number.isFinite(Number(CFG.faceAmount))) addIssue("coupon_face_missing", "coupon-create 需要 faceAmount 或 items[].faceAmount");
  if (!hasItems && !Number.isFinite(Number(CFG.issueCount))) addIssue("coupon_issue_missing", "coupon-create 需要 issueCount 或 items[].issueCount");
}
if (mode === "store-activity-create") {
  if (!["限量促销", "限时促销"].includes(String(CFG.activityType || ""))) addIssue("store_activity_type_invalid", "store-activity-create 需要 activityType: 限量促销 / 限时促销");
  const items = Array.isArray(CFG.items) ? CFG.items : [];
  if (!items.length) addIssue("store_activity_items_missing", "store-activity-create 需要 items");
  if (items.length > 30) addIssue("store_activity_items_over_30", "items 最多 30 个");
  const ids = items.map((x) => String(x.goodsId || ""));
  if (new Set(ids).size !== ids.length) addIssue("store_activity_items_duplicate", "items 里 goodsId 重复");
  if (CFG.activityName && String(CFG.activityName).length > 25) addIssue("store_activity_name_too_long", "活动名称最多 25 个字");
  if (CFG.gradient && CFG.gradient !== "统一梯度") addIssue("store_activity_gradient_invalid", "当前只支持统一梯度");
  if (CFG.selectionMode && CFG.selectionMode !== "普通添加") addIssue("store_activity_selection_invalid", "当前只支持普通添加");
}
if (mode === "platform-cancel") {
  if (!Array.isArray(CFG.goodsIds) || !CFG.goodsIds.length) addIssue("cancel_goods_ids_missing", "platform-cancel 需要 goodsIds");
  if (!CFG.activityName && !CFG.activityId) addIssue("cancel_activity_missing", "platform-cancel 需要 activityName 或 activityId");
}
if (mode === "store-activity-close") {
  if (!CFG.activityName) addIssue("store_activity_name_missing", "store-activity-close 需要 activityName");
}
if (mode === "coupon-close") {
  if (!CFG.goodsId && (!Array.isArray(CFG.goodsIds) || !CFG.goodsIds.length) && !CFG.couponName) addIssue("coupon_close_goods_id_missing", "coupon-close 需要 goodsId/goodsIds 或 couponName");
}
if (mode === "platform-enroll" && CFG.confirmSubmit === true && CFG.allowRepeat !== true) {
  for (const store of shops) {
    for (const goodsId of (store.goodsIds || CFG.goodsIds || [])) {
      const chk = await assertCan({ root: LEDGER_ROOT, shop: store.shop, goodsId, action: "platform-enroll", targetId: CFG.activityId });
      if (!chk.allowed) addIssue(chk.blocked, `商品 ${goodsId} 当前状态 ${chk.state.lifecycleStatus}，不能报名活动 ${CFG.activityId}`);
    }
  }
}
if (!existsSync(EGO)) addIssue("ego_not_found", "ego-browser 不可用");
if (issues.length) { console.log("PREFLIGHT=needs_user_input"); console.log(JSON.stringify({ status: "needs_user_input", issues }, null, 1)); process.exit(3); }

await fs.mkdir(RESULT_DIR, { recursive: true });
await fs.mkdir(LOG_DIR, { recursive: true });
await fs.mkdir(RUNTIME, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runOne(store, i) {
  const job = {
    shop: store.shop, profile: store.profile || null, mode,
    spaceName: CFG.spaceName,
    spaceRegistryPath: CFG.spaceRegistryPath,
    cleanupSpace: CFG.cleanupSpace === true,
    activityId: CFG.activityId,
    activityType: CFG.activityType,
    activityName: CFG.activityName || null,
    confirmCancel: CFG.confirmCancel === true,
    cancelMaxPages: CFG.cancelMaxPages != null ? Number(CFG.cancelMaxPages) : 1,
    activityDays: CFG.activityDays != null ? Number(CFG.activityDays) : 7,
    autoCreate: CFG.autoCreate !== false,
    externalNote: CFG.externalNote !== false,
    gradient: CFG.gradient || "统一梯度",
    selectionMode: CFG.selectionMode || "普通添加",
    goodsIds: store.goodsIds || CFG.goodsIds,
    goodsId: CFG.goodsId,
    couponType: CFG.couponType,
    couponTypes: CFG.couponTypes || null,
    probeRange: CFG.probeRange === true,
    items: CFG.items || null,
    verify: CFG.verify === true,
    useDays: CFG.useDays != null ? Number(CFG.useDays) : null,
    followScope: CFG.followScope || null,
    claimDays: CFG.claimDays != null ? Number(CFG.claimDays) : null,
    faceAmount: CFG.faceAmount,
    issueCount: CFG.issueCount,
    perPersonLimit: CFG.perPersonLimit,
    couponName: CFG.couponName,
    couponTab: CFG.couponTab || null,
    couponAllPages: CFG.couponAllPages === true,
    couponMaxPages: CFG.couponMaxPages != null ? Number(CFG.couponMaxPages) : null,
    couponCloseMaxPages: CFG.couponCloseMaxPages != null ? Number(CFG.couponCloseMaxPages) : null,
    keepOpen: CFG.keepOpen == null ? null : CFG.keepOpen === true,
    extraDiscount: CFG.extraDiscount != null ? Number(CFG.extraDiscount) : null,
    surpriseExtraDiscount: CFG.surpriseExtraDiscount != null ? Number(CFG.surpriseExtraDiscount) : null,
    dryRun: CFG.dryRun === true,
    confirmCreate: CFG.confirmCreate === true,
    confirmClose: CFG.confirmClose === true,
    confirmLowPrice: CFG.confirmLowPrice === true,
    closeAll: CFG.closeAll === true,
    expectedCount: CFG.expectedCount != null ? Number(CFG.expectedCount) : null,
    verifyAfterSec: CFG.verifyAfterSec != null ? Number(CFG.verifyAfterSec) : 0,
    selectOnly: CFG.selectOnly === true,
    expandSkus: CFG.expandSkus === true,
    confirmSubmit: CFG.confirmSubmit === true,
    activityPrice: CFG.activityPrice != null ? Number(CFG.activityPrice) : null,
    trafficProtection: CFG.trafficProtection || null,
    recordRoot: CFG.recordRoot,
    resultPath: path.join(RESULT_DIR, store.shop + ".json"),
    logPath: path.join(LOG_DIR, store.shop + ".log"),
  };
  const wrapper = path.join(RUNTIME, "job-" + i + ".mjs");
  await fs.writeFile(wrapper, "globalThis.__JOB = " + JSON.stringify(job) + ";\nawait import('file:///" + WORKER + "');\n", "utf8");
  const started = Date.now();
  const child = spawn(EGO, ["nodejs", "-e", "await import('file:///" + wrapper.replace(/\\/g, "/") + "')"], { stdio: "inherit", windowsHide: true });
  let result = null;
  const deadline = started + Number(CFG.jobTimeoutSec || 300) * 1000;
  while (!result && Date.now() < deadline) { try { result = JSON.parse(await fs.readFile(job.resultPath, "utf8")); } catch (e) { await sleep(500); } }
  if (!result) result = { ok: false, status: "failed", error: "no_result_file" };
  if (mode === "platform-enroll" && CFG.confirmSubmit === true && result && result.status === "done" && result.submitted !== true) {
    result.status = "failed";
    result.error = result.error || "submit_not_successful";
  }
  try { if (!child.killed) child.kill(); } catch (e) {}
  try { await fs.rm(wrapper, { force: true }); } catch (e) {}
  return { shop: store.shop, result, wallSec: Number(((Date.now() - started) / 1000).toFixed(1)) };
}
async function recordStoreResult(store, result) {
  if (!LEDGER_ROOT) return;
  const evidence = path.join(RESULT_DIR, store.shop + ".json");
  if (mode === "platform-enroll") {
    const ok = result.submitted === true;
    for (const goodsId of (store.goodsIds || CFG.goodsIds || [])) {
      await recordResult({ root: LEDGER_ROOT, skill: "pdd-marketing", shop: store.shop, action: "platform-enroll", goodsId, targetId: CFG.activityId, target: CFG.activityName || `活动 ${CFG.activityId}`, before: "未报名", after: ok ? { status: (result.record && result.record.status) || "审核中", verified: !!(result.record && result.record.found) } : { status: "failed" }, result: ok ? "success" : "failed", confirmation: { confirmSubmit: true, trafficProtection: CFG.trafficProtection }, runId: RUN_ID, evidence });
    }
  }
  if (mode === "platform-status" && result.statuses) {
    for (const [goodsId, st] of Object.entries(result.statuses)) {
      await recordResult({ root: LEDGER_ROOT, skill: "pdd-marketing", shop: store.shop, action: "verify", goodsId, targetId: "platform-status", target: "平台状态核实", before: "未知", after: { lifecycleStatus: st.found ? "在售" : "未知", verified: true }, result: "success", runId: RUN_ID, evidence });
    }
  }
  if (mode === "platform-cancel" && Array.isArray(result.canceled)) {
    for (const c of result.canceled) {
      await recordResult({ root: LEDGER_ROOT, skill: "pdd-marketing", shop: store.shop, action: "platform-cancel", goodsId: c.goodsId, targetId: CFG.activityId, target: CFG.activityName || `活动 ${CFG.activityId}`, before: "已报名", after: c.canceled ? { status: "已取消", verified: true } : { status: "failed" }, result: c.canceled ? "success" : "failed", confirmation: { confirmCancel: true }, runId: RUN_ID, evidence });
    }
  }
}
const done = [];
for (let i = 0; i < shops.length; i++) {
  const locks = [];
  let lockError = null;
  if (mode === "platform-enroll" || mode === "platform-cancel") {
    for (const goodsId of (shops[i].goodsIds || CFG.goodsIds || [])) {
      const l = await acquireLock({ root: LEDGER_ROOT, shop: shops[i].shop, goodsId });
      if (!l.ok) { lockError = "product_locked:" + goodsId; break; }
      locks.push(l);
    }
  }
  if (lockError) {
    done.push({ shop: shops[i].shop, result: { status: "failed", error: lockError }, wallSec: 0 });
    console.log("DONE " + shops[i].shop + " status=failed err=" + lockError);
    continue;
  }
  try {
  if (mode === "platform-enroll" && CFG.confirmSubmit === true) {
    for (const goodsId of (shops[i].goodsIds || CFG.goodsIds || [])) await recordIntent({ root: LEDGER_ROOT, skill: "pdd-marketing", shop: shops[i].shop, goodsId, action: "platform-enroll", targetId: CFG.activityId, target: CFG.activityName || `活动 ${CFG.activityId}`, before: "未报名", confirmation: { confirmSubmit: true, trafficProtection: CFG.trafficProtection }, runId: RUN_ID, evidence: path.join(RESULT_DIR, shops[i].shop + ".json") });
  }
  if (mode === "platform-cancel" && CFG.confirmCancel === true) {
    for (const goodsId of (shops[i].goodsIds || CFG.goodsIds || [])) await recordIntent({ root: LEDGER_ROOT, skill: "pdd-marketing", shop: shops[i].shop, goodsId, action: "platform-cancel", targetId: CFG.activityId, target: CFG.activityName || `活动 ${CFG.activityId}`, before: "已报名", confirmation: { confirmCancel: true }, runId: RUN_ID, evidence: path.join(RESULT_DIR, shops[i].shop + ".json") });
  }
  const r = await runOne(shops[i], i); done.push(r);
  try { await recordStoreResult(shops[i], r.result); } catch (e) { console.error("RECORD_FAILED " + (e && e.message || e)); }
  console.log("DONE " + r.shop + " status=" + (r.result.status || "?") + " wall=" + r.wallSec + "s" + (r.result.error ? " err=" + r.result.error : ""));
  } finally { for (const l of locks) await releaseLock(l); }
}
const report = { runId: RUN_ID, mode, recordRoot: RECORD_ROOT, ledgerRoot: LEDGER_ROOT, stores: done.map((d) => ({ shop: d.shop, wallSec: d.wallSec, ...d.result })) };
await fs.writeFile(path.join(RUN_DIR, "report.json"), JSON.stringify(report, null, 1), "utf8");
console.log("REPORT=" + path.join(RUN_DIR, "report.json"));
if (report.stores.some((s) => s.status === "failed")) process.exit(5);
const blocked = report.stores.filter((s) => s.status === "needs" || s.needs);
if (blocked.length) {
  console.log("NEEDS");
  for (const s of blocked) console.log("NEEDS " + s.shop + ": " + (s.message || s.error || "需要用户确认"));
  process.exit(4);
}
const needs = report.stores.filter((s) => s.status === "needs_user_input" || s.status === "needs");
if (needs.length) {
  console.log("NEEDS_USER_INPUT");
  for (const s of needs) console.log("NEEDS " + s.shop + ": " + (s.message || s.error));
  process.exit(4);
}

