import path from "node:path";
import { resolveLedgerRoot, recordResult } from "./product-ledger.mjs";

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith("--")) continue;
  const k = a.slice(2);
  const v = process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[++i] : true;
  args[k] = v;
}
if (args.help || !args.shop || !args["goods-id"]) {
  console.log('用法: node index.mjs add --shop <店铺> --goods-id <ID>[,<ID>...] [--goods-name "<商品名>"] [--root <店铺运营日志>]');
  process.exit(args.help ? 0 : 2);
}
const root = String(args.root || process.env.PDD_LEDGER_ROOT || resolveLedgerRoot({})).replace(/\\/g, "/");
const shop = String(args.shop);
const ids = String(args["goods-id"]).split(/[\s,，]+/).map((x) => x.trim()).filter(Boolean);
if (!root) { console.error("ledger_root_required"); process.exit(3); }
const runId = "index-" + new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
const done = [];
for (const goodsId of ids) {
  const r = await recordResult({ root, skill: "pdd-marketing", shop, goodsId, goodsName: args["goods-name"] || "", action: "index-add", targetId: goodsId, target: "商品建档", before: "未建档", after: { lifecycleStatus: "未知" }, result: "success", runId });
  done.push({ shop, goodsId, statePath: path.join(root, "商品", shop, goodsId, "商品档案.json"), eventId: r.event.eventId });
}
console.log(JSON.stringify({ ok: true, root, shop, goodsIds: ids, done }, null, 1));
