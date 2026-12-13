# 餐谋家 · 开放骨架（family-menu-starter）

这是「餐谋家」小程序的**游客体验复现骨架**：一份零第三方依赖、可在本地直接跑起来的最小工程，用来演示「排菜 → 买菜清单」的核心体验。

> 配套：[需求与设计知识](https://github.com/zhce8182024/family-menu-knowledge) · [推广素材](https://github.com/zhce8182024/family-menu-promo)
>
> 想直接用完整功能？微信搜「餐谋家」小程序，开箱即用。
>
> 本仓库只教「怎么做」，不含真实后端、账号体系、部署脚本、服务器地址或生产数据。

## 它复现了什么

对齐线上**游客模式**（未登录即可体验）的核心链路：

| 游客体验 | 本骨架的对应实现 |
|----------|------------------|
| 首页看今日节气、应季食材、当季推荐 | `GET /api/solar-terms/current` |
| 浏览菜品库 | `GET /api/dishes` |
| 自动配菜预览（按天、荤素搭配、不重复） | `POST /api/smart-menu/preview` |
| 查看材料清单、一键复制采购清单 | 前端用 preview 返回的 `fresh_items/pantry_items` 本地聚合（`src/shopping.js`） |

游客口径也一致：`personalized=false`、不落库、全国当季、无需登录。

## 本地运行（2 分钟）

需要 Node.js 18+（无需 `npm install`，无任何第三方依赖）：

```bash
node server.js
# 或 npm start
```

浏览器打开 **http://localhost:3000** 即可看到游客体验演示页：
点「生成 7 天配菜预览」→「复制采购清单」，走完整个游客链路。

健康检查：`http://localhost:3000/api/health`

跑测试：

```bash
npm test        # 等价于 node --test test/
```

## 接口一览

- `GET /api/solar-terms/current` → 当前节气、应季食材、当季推荐菜
- `GET /api/dishes?limit=20&role=meat` → 菜品库（支持 `role`/`keyword`/`limit` 过滤）
- `POST /api/smart-menu/preview` → 请求 `{ "days": 7, "mealTypes": ["breakfast","lunch","dinner"] }`
  返回 7 天菜单，每道菜带 `fresh_items`（鲜买）与 `pantry_items`（常备），并附 `shoppingText` 可直接复制
- `GET /api/health` → 健康检查

## 目录结构

```
server.js              HTTP 服务 + 3 个公开接口 + 静态页面
src/
  data.js              读取示例 CSV，派生 fresh/pantry/角色
  roles.js             菜品角色分类（荤/素/汤/主食…）
  solar-terms.js       24 节气静态表 + 当前节气求解
  menu.js              智能配菜（候选池 → 槽位 → 去重）
  shopping.js          采购清单聚合（鲜买按天 / 常备整周）
public/                游客体验演示页（原生 HTML/JS/CSS）
data/sample-dishes.csv 64 道示例菜（与知识库同一份脱敏数据）
test/smoke.test.js     零依赖冒烟测试
```

## 设计取舍

- **零依赖**：只用 Node 内置模块，clone 下来 `node server.js` 就能跑，不需要数据库、Docker 或 npm install。
- **数据脱敏**：菜品是 64 道示例数据；没有真实用户、住址、订单、商户或线上数据。
- **算法简化**：配菜用「角色槽位 + 去重」的确定性实现，对应知识库伪代码的核心思想；生产系统的权重排序、近 14 天频次降噪、多人画像不在公开范围。
- **时区**：北京「今天」用 `Date.now()+8h` 后取 UTC 日期，避免受运行机器时区影响（与生产系统一致）。

## 与完整功能/游客模式的差距

本骨架是**教学复现**，不是线上系统的缩减部署版，差距：

- 只有示例菜品（64 道），无完整菜品/材料库与审核流；
- 配菜是简化规则，无个性化偏好、无近 N 天防重精细化、无节气 × 地域的复杂出池；
- 无账号/家庭/成员、无库存扣减、无采购下单、无商户下单、无做饭打卡；
- 前端是单页演示，不是微信小程序工程。

它足以让人理解并二次加工「排菜 + 清单」的核心，但不等于线上游客模式的全部细节。

## 许可

CC BY-NC-SA 4.0：署名、非商业、相同方式共享。详见 [LICENSE](LICENSE)。
