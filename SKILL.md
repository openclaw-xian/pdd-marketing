---
name: pdd-marketing
description: 拼多多多店铺「营销活动 + 优惠券」：优惠券只做商品立减券、店铺关注券、惊喜券；活动包含店铺自建活动与平台活动报名。商品用 goodsIds；默认值优先沿用页面系统推荐；平台活动按 activityId；所有折扣/报名价逐 SKU 读取并报告区间，不合并成一个总折扣；默认只读预览，写操作必须显式确认。Use when 用户要建优惠券、建店铺活动、报名平台活动，或查看活动/优惠券数据。Negative：不做直播券、短信券、客服券、模板券；不自动提交平台活动。
---

## 首次使用（30 秒）

1. 自检：`node run.mjs --check`；也可以 `node run.mjs --check config.json`。
2. 店铺：`shops` 可以只写店名。按 `storesConfig` → `PDD_STORES_CONFIG` → `~/.config/pdd/stores.json` → `<recordRoot|root>/_stores.json` 精确解析 profile；解析不到会列出可用 `shop → profile` 并 exit 3。
- 只给 `goodsIds` 时 `shops` 可省略：按账本索引自动分店；未建档返回 `unknown_shop`，先跑 `node index.mjs add`。
3. 最小只读：复制 `examples/quickstart.json`，填店铺名/目录。
4. 先只读跑一遍，确认清单后再加 `confirm*` 做写操作。

## 执行铁律（最高优先级，违反即停止）

任何进活动页的操作，包括只读查看 SKU，都必须按顺序执行：

1. 关闭「搜索活动商品」弹窗（搜索只查资格，查完取消）
2. 按 180px 小步滚动到页面底部，点「点击加载更多商品」直到没有
3. 点表头全选框清空，校验「已选商品 0 个」
4. 再定位商品、展开规格、读取信息
5. 选中商品后再次校验：已选数量 = 授权商品数，已选 ID = 授权 ID
6. 数量或 ID 不一致立即停止，不提交

绝对禁止：

- 把“只读”当跳过清空的理由
- 复用上一次页面的勾选状态
- 提交前刷新/重新打开活动页
- 搜索弹窗不关就点主表商品
- 定位不到就判定商品不能报名（必须以当前页面可见为准）
- 提交前不校验已选 ID/数量
- 只看记录页第一页就宣布取消完成

读信息和报名一样，都要先清空到 0。
# pdd-marketing — 营销活动 + 优惠券

> 实测口径：未注明版本的实测默认基于当前 `VERSION`；历史数字以采集日期和页面为准。

## 范围

### 优惠券
保留 3 种：

1. 商品立减券
2. 店铺关注券
3. 惊喜券

明确不做：
- 直播专享券
- 直播智能券
- 短信直发券
- 客服专用券
- 订单复购商品券
- 领券中心券
- 私密券
- 客服专用券

### 活动
两类都做：

1. 店铺自建活动（`/tool/promotion` 等）
2. 平台活动报名（`/act/index`，按 activityId）

## 输入原则

- 商品用 `goodsIds`，不用标题匹配
- 优惠券类型名称重复，选择时必须按 radio 索引/唯一行，不按模糊文本
- 默认值优先沿用页面已填的系统值
- 空白且影响资损的字段（面额、库存、发行量、报名价）必须问用户
- 平台活动必须给 `activityId`
- 不改默认地址/店铺资料

## 取消报名

入口：`/act/register_record`

单条取消：

1. 匹配活动名称 + 提交时间批次
2. 点「取消活动」
3. 弹窗点「放弃活动」
4. 提示「取消成功」
5. 状态变「活动下线」

必须分页核验：

- 每页默认10条
- 逐页取消并检查是否还有「取消活动」
- 不能只看第一页就宣布全部取消
- 取消后记录可能消失、分页会变化
- 最终剩余活跃记录必须为0

详见 [references/cancel-enrollment.md](references/cancel-enrollment.md)。




## 优惠券必须由用户确认的字段

创建优惠券前，以下字段全部要向用户逐项确认，不能沿用默认值、不能静默勾选：

- 优惠券名称
- 券面额
- 发行张数
- 每人限领
- 领取时间/活动时间
- 使用时间
- 额外优惠金额
- 是否报名全站营销
- 是否同步设置惊喜券额外优惠
- 惊喜券额外优惠金额
- 活动商品
- 使用范围：全店商品/指定商品

必须汇报：

- 页面默认值是什么
- 哪些默认勾选
- 哪些金额/数量会被用户修改
- 用户最终确认的值

禁止：

- 默认勾选就直接创建
- 默认金额就直接创建
- 只问部分字段
- 把“基本都这样”当成用户已确认

## 「不符合活动要求」拦截弹窗

这类弹窗属于进入活动页的阻塞弹窗，不是报名页故障。统一处理：先读清单、汇报用户、关闭弹窗，不点立即改价。

进入营销活动页时可能弹出：

> 您有 N 个商品因不符合活动要求，即将影响活动权益，请尽快修改！

弹窗内会列出：

- 商品名称/ID
- 资源位活动
- 提醒原因（如商品缺乏优势、已失去活动流量）

正确处理：

1. 读取弹窗内商品清单和原因
2. 先向用户汇报
3. 点「稍后处理」或右上角 X 关闭
4. 不点「立即改价」
5. 关闭后再进入活动报名流程

禁止：

- 自动点「立即改价」
- 不读清单直接关闭
- 把该弹窗当成报名页阻塞错误

只有用户明确要求处理价格时，才进入改价流程。

## 卡片选品页通用流程（不限于场景专属券）

不要按活动名称写死。进入任何活动页先判断页面结构：

- 有商品表格 → 用表格流程（小步滚动、清空、定位行、点 label、展开 SKU）
- 有商品卡片 / `choose_goods` → 用卡片流程（滚动读卡片、点卡片勾选、确认选择）
- 确认页有「优惠券面额」→ 再走优惠券面额校验

活动名称不是判断依据，页面结构才是。

> `choose_goods` 卡片流程是人工兜底，不在 `run.mjs` 模式内；自动化统一走 `platform-*`。

卡片选品页不是普通商品表格，不能直接打开确认页。

### 进入选品页
`choose_goods/v2?id=...`

### 读取可报名商品

1. 页面是商品卡片，不是表格
2. 小步滚动，逐段读取全部卡片
3. 卡片字段：商品名称、商品 ID、价格区间
4. 读到后先向用户汇报全部可报名商品
5. 不要直接勾选，等用户指定商品

### 勾选商品

1. 按用户指定商品，逐段滚动找到卡片
2. 点击卡片本身即选中
3. 卡片出现选中样式
4. 页面底部显示「已选商品 N / 200 件」
5. 必须校验 N 等于用户指定数量

### 下一步

1. 点「确认选择」
2. 进入 `goods_price/confirm?activityType=420`
3. 确认页展示商品、活动价、优惠券面额输入框、预估券后价
4. 重新逐段滚动读取全部商品行
5. 读取每个商品的优惠券面额
6. 校验页面没有「不符合活动要求」
7. 面额必须由用户决定，不能自动替用户改

### 禁止

- 直接打开确认页（会丢已选商品）
- 在选品页用表格定位方法
- 没读全商品就下结论
- 未读优惠券面额就点提交

## 优惠券面额限制（确认页有面额时必查）

有优惠券面额的确认页，每个商品可能有独立的「优惠券面额」输入框，不是统一面额。

必须：

1. 逐段滚动，读完所有商品行
2. 记录每个商品的当前面额
3. 尝试目标面额后，检查该商品行的「不符合活动要求」
4. 只改有问题的商品面额
5. 改到页面能通过的值
6. 最后校验所有商品行都没有「不符合活动要求」
7. 向用户汇报哪些商品受限、最终面额是多少

实测：

- 格栅墙纸设 6 元 → 不符合活动要求；改为 12 元通过
- 洞石纹墙贴 6 元通过
- 卧室书房降噪吸音格栅墙贴 6 元通过
- 拼色立体格栅墙贴设 6 元 → 不符合活动要求；改为 9 元通过

禁止：

- 只检查当前视口的一两行
- 把“全部改成同一个面额”当成一定可行
- agent 自动替用户改金额
- 页面上有「不符合活动要求」还继续提交
- 不向用户说明面额限制

## 滚动定位：禁止直接跳到底部

实测踩坑：

- 直接 `scrollTo(bottom)` 会跳过中间商品行
- 中间行没有被渲染，导致定位失败
- 误判“商品消失/不能报名”

正确做法：

1. 从当前页面位置开始
2. 每次只滚动 180px
3. 每滚一次都重新扫描全部 `tr`
4. 按精确商品 ID 匹配行
5. 找到后滚动到行中间再勾选
6. 展开规格后页面会重排，坐标失效，必须重新扫描/继续小步滚动
7. 到达底部且出现「点击加载更多商品」时才点击加载
8. 加载后继续小步滚动，不直接跳底

禁止：

- `scrollTo(0, scrollHeight)` 直接到底
- 只检查一次就判定商品不存在
- 展开后沿用旧坐标
- 刷新/重新打开当前活动页

实测：加厚猫抓板、自粘猫抓板神器、PE格栅墙纸三个商品，小步滚动逐段定位后全部勾选成功，已选准确为3。

## 同一页面二次定位商品（固定方法）

在已经打开的活动确认页里再定位另一个商品，必须：

1. 只认当前活动页（URL 的 activityId 必须匹配）
2. 等表格加载/重渲染稳定
3. 扫描全部 `tr`，按行内精确匹配 `ID: 商品ID`
4. 不要只看当前视口
5. 未命中则每次滚动 180px 左右，再重新扫描
6. 找到后滚动到行中间
7. 在该商品组里找「展开更多规格」，点最后一个 span/svg
8. 校验出现「收起」
9. 读取到下一个商品 ID 之前的全部行

禁止：

- 一次没找到就判定商品不存在
- 查旧标签页/其他活动页
- 表格重渲染前就下结论
- 用搜索弹窗代替主表定位

实测：同一页面连续换商品时，必须“滚动 + 等待重渲染 + 重新扫描”，才能稳定命中。

## SKU 汇报格式（必须逐 SKU）

展开商品后，不能只报“全部约9折”或折扣区间，必须让用户看到每个 SKU。

每个 SKU 至少汇报：

- 商品名称
- 颜色/款式
- 尺码/规格
- 当前价
- 活动价
- 折扣
- 库存（能读到就报）
- 异常标记：活动价更高/无折扣/库存为0

允许合并展示的条件：

- 多个颜色价格完全相同
- 必须明确写出“适用颜色：A/B/C…”并且每个尺寸/规格单独列行
- 必须保证颜色 × 规格组合数量与 SKU 总数一致
- 最后给出该商品 SKU 总数

禁止：

- 只写最低/最高折扣
- 只写“大部分9折”
- 用一个总价代表所有规格
- 漏掉无折扣或活动价更高的 SKU

实测格式参考：113 个 SKU 分商品、分尺寸、列颜色完整展示。

## 折扣与报名价

平台活动和店铺活动可能按 SKU 分别定价/打折。

必须：

- 逐 SKU 读取原价、活动价、折扣、平台建议价、外场活动价下限
- 输出最低/最高折扣
- 标记低于成本/低于下限/异常 SKU
- 不把商品缩成一个总折扣
- 平台建议值不自动接受，默认只读预览

## 当前页面

- 优惠券创建：`/tool/coupon/create?chooseType=...`
- 优惠券类型弹窗：10 个 radio；只保留商品立减券、店铺关注券、惊喜券 3 种
- 商品选择器：支持多选，显示标题/ID/库存/价格区间
- 店铺活动列表：`/tool/promotion`
- 店铺活动创建：`/tool/promotion/create`
  - 活动类型：限量促销 / 限时促销
  - 活动名称（最多 25 字）
  - 统一梯度、普通添加为页面默认，不点「更多设置」
  - 不使用「生效设置」每日时间段
  - 自动创建：显式点「活动结束后自动创建，提升下单转化」
  - 普通添加选品，最多 30 个商品
  - 行内：活动库存 / 商品级 / 折扣（必须用户给，不自动用推荐值；范围如 1～5.1）
  - 外场说明必须勾选
- 店铺活动结束：行内「结束」→「确认结束」→「直接结束」
- 完整说明：[references/store-activity.md](references/store-activity.md)
- 平台活动：`/act/index`
  - 102 条活动（2026-11-27 采集，以页面为准）
  - 大促/百亿/秒杀/首页/潮流/多人团/月卡/9.9/场景券/领券中心/新人/品牌/偏远/医药/省钱月卡/供货/超级晚8
  - activityId + 报名价条件 + 权益 + 选品报名/全店报名

## 汇报口径

- 跟用户汇报活动时，只用**活动名称**，不展示 `activityId`
- 活动 ID 只用于内部定位、打开报名页、排查日志
- 多个活动同名时，可用「活动名称（报名时间/类型）」区分，不直接甩 ID
- 商品同理，优先用商品名称；商品 ID 只在用户给了 ID 或需要精确定位时出现

## 写操作唯一入口与状态失效

所有真实写操作（报名、提交、取消）必须通过 run.mjs 模式执行：

- `platform-enroll`：提交前必须由用户确认流量保护 `on/off` 和最高降价金额
- `platform-cancel`：`confirmCancel:true` 才执行
- 禁止 agent 用临时浏览器脚本绕过 skill 直接点确认提交

状态失效：页面刷新、重新进入活动页、新标签、加载更多后行重排、提交前页面重新加载。发生任一情况，必须重新执行顶部「执行铁律」的清空与校验；禁止复用旧勾选状态。页面重置后默认已选可能是 50 个，直接提交会误报。

## 提交前二次校验

提交前按顶部「执行铁律」第 5 条重新读取已选数量与已选商品 ID；多一个、少一个都立即中止。

## 读信息也必须前置清空（无只读例外）

只读查看 SKU 也必须执行顶部「执行铁律」：加载全部商品 → 清空到 0 → 校验 → 再定位/展开/读取。

## 强制前置状态机（不可依赖 agent 记忆）

对应代码：`requireActivityPreflight()`，已接入活动确认页模式。任何定位、展开、勾选、提交前都必须调用；失败即停。规则见顶部「执行铁律」。

## 入口探查优先（不写死流程）

不同活动点「去报名/选品报名/立即报名」后不一定跳转，可能只是打开详情抽屉、弹窗、tab、选品页或确认页。

必须：

1. 点击前记录活动名称、activityId、入口类型
2. 点击后等待 2～3 秒
3. 检查 URL、新标签页、抽屉/弹窗、面包屑、按钮、已选数量、风险提示
4. 按当前状态再决定下一步
5. 不根据按钮文字猜流程
6. 页面没变化时先查抽屉/入口是否点错，不连续盲点
7. 不点立即改价/全店报名/确认提交，除非用户明确授权

详细状态表和风险清单见 references/platform-enrollment.md 第 16 节。

## 平台活动报名流程

1. 先全量读取活动商品
   - 活动商品表格是虚拟滚动，必须持续滚动
   - 滚到底部出现「点击加载更多商品」时继续点击并滚动
   - 第一遍只读商品级摘要：商品 ID、标题、当前价、活动价、折扣、异常标记
   - 不要求第一遍展开 50 个商品的全部 SKU，否则运行时间不可控
   - 不因为当前只渲染几行就判断商品数量
2. 用户指定商品后
   - 按 `goodsIds` 定位，展示该商品全部信息
   - 需要时再展开该商品全部 SKU，逐个读价格/折扣
   - 不因用户只是查看就勾选
3. 用户明确说「报名/报名这个商品」时
   - 才勾选该商品
   - 勾选后必须问：还有其他商品要一起报名吗？
4. 用户确认没有其他商品后
   - 点击报名/确认提交前，必须问流量保护
   - 页面默认：勾选「开启流量保护」
   - 当前价失效时降价：默认 `3%`
   - 最高降价金额：`5元`
   - 选项：保持默认开启 / 关闭 / 修改降价比例
   - 用户明确回答后才允许提交
5. 未确认前保持只读
   - 不自动提交
   - 不自动开启/关闭流量保护
6. 报名失败处理（「建议价已更新」）
   - 提交后弹「报名失败 / 商品的建议价有更新，您提报的价格高于建议价，系统已刷新建议价，请重新提报」时，表示页面默认活动价高于平台刷新后的建议价（页面显示的建议价可能未同步）
   - **不要连续用默认价重试**；先重新进入确认页、展开目标商品全部 SKU，逐 SKU 读「建议价格(元)」
   - 把「建议价 vs 当前默认活动价」报给用户，由用户决定重提价格；**不得自动降价、不得循环降价试探**
   - 用户确认后用 `platform-enroll` + `activityPrice`（整商品统一价，通常需低于建议价，最终以平台校验为准）重提；重提仍执行顶部清空/校验铁律，不复用旧状态
   - 仍失败就停，把平台原文报给用户
   - 提交失败时 run.mjs 现在返回 `failed / submit_not_successful`、exit 5；仍必须看 `submitted`/`result.success` 与报名记录回读
   - 实测（2026-12-01）：页面建议价/默认活动价均为 28.40，连续两次被拒；`activityPrice: 28.39` 重提成功（4 个 SKU 统一价）
   - 细节见 [references/platform-enrollment.md](references/platform-enrollment.md) 第 21 节


## 优惠券创建硬门

创建前必须全部通过：

- 券类型已确认
- 商品已选且数量正确
- 面额在允许区间
- 发行张数不超过上限
- 每人限领已确认
- 日期用日期选择器设置
- 额外优惠/全站营销/惊喜券额外优惠全部未勾选
- 创建只点一次

创建后必须回管理列表核验：

- 券类型、商品、面额、发行量、限领、状态
- 无额外优惠/全站营销附加设置

出现额外设置：立即结束并重做。

### 代码模式（0.9.30）

- `coupon-create` 默认只预览；**必须显式 `confirmCreate:true` 才真正创建**
- `dryRun:true` 返回 `formDefaults` / `validRange`，用于创建前和用户对齐
- 面额不在平台允许区间时返回 `status:"needs"`，带 `suggestedRange`，`run.mjs` 退出码 4，不点创建
- 同批既有 failed 又有 needs 时，退出码按 failed=5 优先。
- `extraDiscount` / `surpriseExtraDiscount` 不传 = 关闭；1～100 = 开启并写入金额
- `coupon-list` 支持 `couponTab`（`active` / `ended` / `pending` / `all`），读取前自动关闭「新消息」弹窗
- `coupon-list` 全量读取默认最多 20 页，返回 `truncated`；可用 `couponMaxPages` 调整，禁止默认扫 100 页。
- `coupon-create` 的 `verify:true` 只读第一页，新券在首页；不再全量翻页。
- `coupon-close` 的 `closeAll` 默认最多扫 5 页，可用 `couponCloseMaxPages` 调整。
- `coupon-audit` 只读审计：一次运行、同一 space/page 内完成 active/ended/all 三个页签 + 三种券表单默认值 + 面额区间边界，实测 55.4s
- `coupon-list` 返回结构化字段（type/goodsId/face/issue/claimed/remaining/perPerson/scope/status/cells）和 `statusCounts`；`couponAllPages:true` 逐页读取
- `coupon-close` 支持 `couponName` 精确匹配；分页已修复（实测全部 153 张 / 17 页）
- `closeAll:true`：按 `couponName` 循环结束多商品券的所有行，返回 `closedCount`；券名按首列完全匹配，`confirmClose:false` 返回将关闭行清单
- `coupon-list` 读取前强制重置列表，避免筛选残留
- `coupon-audit` 支持多个 `goodsIds`，按商品输出 `products`
- `useDays`：店铺关注券使用时间 7～90 天可配
- `items`：商品立减券按商品分别设置 `{goodsId, faceAmount, issueCount}`
- `verify:true`：创建后自动回读列表，按券名/面额/商品 ID 校验
- `followScope`：店铺关注券 `all`（全店）/`products`（指定商品）
- 低价风险守卫：创建时出现「低价风险预警 / 确认低价创建」返回 `needs_user_input`，不自动确认
- 全店关注券：`followScope:all` 可不传 goodsIds；`verify` 按券名+面额回读，`coupon-close` 可按 couponName 关闭
- `claimDays`：领取时间 1～365 天可配，驱动日历选起止日；实测 45 天创建+verify+结束成功
- `confirmLowPrice:true`：低价风险预警时显式确认「确认低价创建」；不传返回 `needs_user_input`
- 多商品创建已验证：第二商品需没有生效中的商品立减券，否则 checkbox 禁用并提示「该商品已存在生效中的商品立减券」
- `verify` 回读优先按券名匹配，再按面额/商品 ID
- `coupon-close` 按 goodsId + 券类型 + 面额精确匹配；多张匹配直接报错，不盲关；**必须显式 `confirmClose:true` 才真正结束**，否则只返回 preview
- `coupon-list` 支持 `couponAllPages:true` 逐页读取；`coupon-close` 自动逐页搜索目标券
- 店铺关注券：类型别名 `关注店铺商品券` / `关注店铺券` 也归入 `店铺关注券`；使用时间默认 30 天（7～90）
- 惊喜券：创建入口是 `/tool/surprise-coupon/create`（`/tool/surprise-coupon` 是列表页）；面额区间按商品（测试商品 9～13 元）；每人限领默认 3 张；结束是单步「确认」
- `perPersonLimit`：惊喜券支持 1/2/3 张并回读校验；商品立减券/店铺关注券页面没有该字段，传了会明确报 `coupon_per_person_not_supported`
- 只读模式默认 `keepOpen`：结束后 handOff 保留页面，下次运行复用同一 `pdd-marketing-<店铺>` 空间，不再每次新建；`keepOpen:false` 强制关闭
- 完整配置见 [references/coupons.md](references/coupons.md) 第 15 节

## 优惠券参考

优惠券创建、选品、额外优惠、结束/删除、惊喜券入口的完整步骤和踩坑，见 [references/coupons.md](references/coupons.md)。

## 参考

- 代码实现/维护指南（空间复用、waitForPage、coupon-audit、错误码）：[references/implementation.md](references/implementation.md)
- 优惠券创建/选品/额外优惠/结束：[references/coupons.md](references/coupons.md)
- 平台活动报名完整操作/踩坑：[references/platform-enrollment.md](references/platform-enrollment.md)
- 包括：虚拟滚动、加载更多、表头全选、搜索、勾选、展开箭头、逐 SKU 价格、提交门、流量保护、报名回读。

## 状态

**最后实测版本：见 VERSION。**

已交付并实测：
- 优惠券三种：商品立减券、店铺关注券、惊喜券
- 创建/列表/结束：`confirmCreate`、`confirmClose`、`dryRun`、`verify`、`verifyAfterSec`
- 面额区间、额外优惠、每人限领、`useDays`、`claimDays`、`followScope`、`items` 多商品
- 列表翻页、结构化字段、`statusCounts`、pending 页签
- `closeAll` 跨页 + `expectedCount` + 券名完全匹配
- 低价风险全量明细回读（商品名/ID/拼单价/活动价/券后价/原因），默认 `needs_user_input`，用户决定
- 平台活动报名/记录/状态/清单
- 店铺活动：限量/限时 + 统一梯度 + 普通添加 + 默认自动创建；创建/结束已实测
- 空间复用、`keepOpen`、选品器搜索

平台限制（非代码问题）：
- `issueCount` 上限未暴露
- 券内部 ID 列表不提供
- 额外优惠实际生效只能人工核验

已知限制：
- 全店券显示名固定「全店商品店铺关注券」
- 多商品券每个商品一行，`closeAll` 按券名关闭
- 平台活动列表 102 条全量分页仍以可见主列表 75 条/4 页为准（2026-11-27 采集，以页面为准）
- 店铺活动不做 Excel 批量、2/3 梯度、生效设置每日时间段、自定义起止时间、活动编辑、批量结束、关闭自动创建、规格级折扣、列表结构化/全量分页、数据/详情页读取；限时活动时间用页面默认约 7 天
- `store-activity-close` 只查当前页，不做逐页查找；多商品活动一行一个商品，按活动名会 ambiguous，需带 goodsId 逐个结束（结束一行只结束该行；批量结束不做）

## 红线

1. 默认只读
2. 所有写操作必须显式确认
3. 平台活动不自动提交
4. 不合并 SKU 折扣
5. 不硬编码本机路径/店铺/商品 ID
6. 不碰用户 `店铺-*` 空间

## 记录页未找到时的判定

`platform-record` 返回 `found=false` 不代表商品没报名；记录页可能只查当前页签/当前页。必须再跑 `platform-status`，以活动页状态为准：

- `已生效当前活动`：已报名，无需重复报名
- `可报名`：未报名，可进入 preview
- `未找到`：商品不在该活动商品池/不可报名

## 操作账本

- 只记录实际操作（报名/取消/创建/结束等），预览/只读不写操作账；`platform-status` 的状态核实会更新商品主档并留 `verify` 事件，这是只读例外。
- 每个 skill 执行结束后，按商品写 `商品/<店铺>/<商品ID>/操作记录.jsonl`，并更新 `商品历史.md`。
- 账本目录必须由用户指定 `ledgerRoot`（或共享配置/`PDD_LEDGER_ROOT`），不默认 C 盘。
- 只读模式（`activity-list` / `coupon-list` / `platform-preview` 等）未配置 `ledgerRoot` 时只打印 warning 并跳过记账；写模式才返回 `ledger_root_required`。
- `platform-enroll` 提交前按 店铺 + goodsId + activityId 查最近记录；已成功报过则返回 `duplicate_operation`，需 `allowRepeat:true` 才允许重复。
- `activityPrice` 可选：传数字时对每个商品整组 SKU 设同一活动价，返回 `priceApplied[goodsId]`；不传时行为与旧版一致。只支持整商品统一价，不做 SKU 级不同价；平台建议价/折扣区间由平台校验，失败返回 `failed`。
- 取消成功后追加 `platform-cancel` 记录。

## 新会话 / 任何 agent 必读

1. 读 `references/operation-ledger.md`。
2. 确定 `ledgerRoot`（配置 > `PDD_LEDGER_ROOT` > 共享配置）；未配置返回 `ledger_root_required`。
3. 操作前查目标商品历史：`node record-query.mjs --root <店铺运营日志> --skill pdd-marketing --shop <店铺> --goods <商品ID>`。
4. 同店铺 + 同商品 + 同动作 + 同活动/券已成功做过，先告诉用户；`allowRepeat:true` 才允许重复。
5. 操作完成后必须落账：`商品/<店铺>/<商品ID>/操作记录.jsonl` + `商品历史.md`。
6. 新会话没有记忆，账本是唯一事实来源；不要凭聊天上下文判断“没做过”。

## 商品主档与状态门

所有 skill 共用 `商品/<店铺>/<商品ID>/`：

- `商品档案.json`：生命周期状态、活动、价格库存、最后核实时间
- `操作记录.jsonl`：所有 skill 的商品事件
- `商品历史.md`：给人看的时间线

操作前必须 `assertCan`：

- 已下架 → 阻止报名/编辑/建券
- 已报同活动 → 阻止重复报名
- 有进行中活动 → 下架警告
- 状态未知 → `state_unknown`（`allowUnknown:true` 才放行）
- 有未完成 intent → `operation_pending`
- 商品级 `.lock` 拿不到 → `product_locked`

操作前写 `intent`，操作后写 `result`；超时记 `unknown`，必须回读平台。

## 首次使用

必须询问用户运营日志目录并配置 `ledgerRoot`；未配置返回 `ledger_root_required`，不默认 C 盘，不创建目录。

## 共享账本配置

首次指定 `ledgerRoot` 后会写入共享配置（默认 `%USERPROFILE%/.config/pdd/ledger.json`，可用 `PDD_LEDGER_CONFIG` 覆盖）。其他 skill 自动读取，不再重复询问；配置里只存目录指针，不存业务数据。

## 模式速查表

| 模式 | 必填/关键字段 | 门控 | 退出码 |
|---|---|---|---|
| activity-list / store-activity-list / coupon-list / coupon-types / coupon-audit | shops、recordRoot | 只读 | 0 |
| store-activity-create | activityName、items[].goodsId、items[].discount | dryRun、confirmCreate、confirmLowPrice | 0/3/4/5 |
| store-activity-close | activityName | confirmClose | 0/3/4/5 |
| coupon-create | couponType、faceAmount 或 items、issueCount；couponName 可选 | confirmCreate、confirmLowPrice | 0/3/4/5 |
| coupon-close | goodsIds 或 couponName | confirmClose | 0/3/4/5 |
| platform-preview / search / scan / record / status / inventory | activityId、activityType、goodsIds | 只读 | 0/3/4/5 |
| platform-enroll | activityId、activityType、goodsIds、trafficProtection；activityPrice 可选 | confirmSubmit | 0/3/4/5 |
| platform-cancel | activityName 或 activityId、goodsIds | confirmCancel | 0/3/4/5 |

- `0`：完成/预览
- `3`：preflight
- `4`：needs（平台拦截/驳回/待核实）
- `5`：失败

## 不可报名的结论口径

- `active=true`：已生效当前活动
- `reasons[]` 非空：不可报名，原因以 `reasons[]` 为准
- `found=false`：未找到
- 主表定位不到但有明确原因：判不可报名，不给报

## 前置

- Windows + ego-browser + Node.js
- 店铺 profile 已登录
- 首次使用配置 `ledgerRoot`

## 补充口径

- `warnings[]` 只在页面显示运费模板等提示时返回，可能为空，不参与阻断。
- `activityType` 优先从活动卡片「去报名」URL 取；多数活动 `activityType = activityId`，可先试，失败再取 URL。

## 并发

```bash
node run-concurrent.mjs config.json
```

- `profile` = 店铺登录身份；`space` = 并发单位；`page` = space 内操作页。
- 一个并发 job 必须独占一个 `space + page`；同一 space 内的标签页不并发。
- 同一个 profile 可以并发，但每个 job 用独立 space；不同 profile 天然独立。
- 同 profile 的 space/page 创建阶段按 profile 文件锁串行，page 就绪后再并发执行。
- 同一个 `goodsId` 加商品锁，禁止两个 job 同时改同一条商品/计划。
- 并发临时 space 默认任务结束 `finish({keep:[]})` 清理；需要保留时在 job 里设 `cleanupSpace:false`。
- 强杀/崩溃恢复：每个临时 space 登记到 `_runs/<batch>/job-N.space.json`；独立 watchdog 在父进程退出后按登记清理，启动时清扫超过 15 分钟的同类僵尸 space。
- runner 商品锁记录持有进程 pid/host；强杀后下一次同商品任务立即回收锁，不再等 180 秒。watchdog 首次清理成功即退出，只有 space 未创建或清理报错才重试。
- 管理命令：`node space.mjs list` 查看 space；`node space.mjs clean <spaceId|spaceName>` 精确清理；`node space.mjs sweep [minAgeMin]` 清扫僵尸 space。只清 `ownership=agent`。
- 自测：`node cleanup-self-test.mjs [profile]`；不打开商品页，只验证死锁回收、临时 space 创建/清理。
- watchdog 自测：`node watchdog-self-test.mjs`；验证父进程强杀后清理请求正确，以及 `run.done` 时不误清理。
- 超时：`jobTimeoutSec` 生效；超时杀进程树、清理登记 space、返回 `job_timeout`。
- 恢复细节见 [references/concurrency-recovery.md](references/concurrency-recovery.md)。同机活锁不会按时间误删。
- 每个 job 独立 `runId`/结果路径，失败不伪造成功。

### 并发参数与产物

| 键 | 默认 | 说明 |
|---|---|---|
| `concurrency` | `jobs.length`（不配=全开） | 全局同时跑的 job 数 |
| `staggerMs` | `2000` | 同 profile 第 n 个 job 启动前等待 `n × staggerMs` |
| `jobTimeoutSec` | `0`（**run-concurrent 不超时**） | 超时杀进程树、清理 space、返回 `job_timeout`；建议写操作显式设 220，读设 180 |
| `staleSpaceMinAgeMs` | `max(15min, jobTimeoutSec×2)` | 启动扫僵尸 space 的年龄阈值 |
| `cleanupSpace` | `job.cleanupSpace !== false` | 本 skill 允许 job 设 `cleanupSpace:false` 保留临时 space |

`run-concurrent` 产物：

```text
_runs/concurrent-<stamp>-<pid>/concurrent-report.json
_runs/<runId>/<shop>.json
run.done
stdout: CONCURRENT_ITEM= / CONCURRENT_REPORT=
```

`concurrent-report.json` 的 `results[]` 含 `requested/before/after/message/wallSec`。

退出码：`job_timeout` / `rate_limited` 按 `failed` 处理，exit 5；`rate_limited` 不自动重试。

## 多店铺约定

- 一个 `profile` 只对应一个店铺，`profile` 是唯一身份。
- `shop` 只用于展示和账本/产物目录，不用于定位登录态。
- 配置必须显式给 `{ shop, profile }`，不按店铺名猜 profile。
- 登录、space、操作都按 profile 隔离。
- profile 缺失/失效 → `shop_not_logged_in` / `login_required`，不自动映射。
- 账本/产物路径按 shop 分：`<root>/<shop>/...`。
