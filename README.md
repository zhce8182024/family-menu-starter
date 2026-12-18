# 餐谋家 · 开放初始版本（family-menu-starter）

一个**零第三方依赖、可自托管**的私人家庭菜单工具：管理自己的菜谱，一键排一周菜单与买菜清单。极客爱好者可以 clone 下来直接部署使用，或在此基础二次加工。

> 本仓库是唯一公开的开放资料；主线完整代码与部署文档仅作私有备份，不对外公开。
>
> 想直接用成熟功能？微信搜「餐谋家」小程序，开箱即用。
>
> 本仓库提供的是「从零重写的干净初始版本」，不含主线源码、账号体系、真实数据、服务器地址或密钥。

## 它是「工具」，不只是演示

和早期的只读演示不同，这一版的数据会**落盘保存**，你能真正当私人工具用：

- **我的菜谱**：添加/删除自己的菜（菜名、分类、材料、适合餐次），自定义菜会参与自动配菜；
- **家庭设置**：设置成员数（数据会保存）；
- **排菜 + 清单**：按荤素搭配、不重复生成 7 天菜单，自动区分「每日鲜买 / 常备材料」，一键复制采购清单；
- **保存菜单**：把生成的菜单存下来，随时回看/删除。

节气/菜品/配菜的核心算法沿袭线上游客模式的口径，便于理解与二次加工。

## 本地运行（2 分钟，零依赖）

需要 Node.js 18+，无需 `npm install`：

```bash
node server.js
# 或 npm start
```

浏览器打开 **http://localhost:3000**。点顶部标签切换：今日 / 我的菜谱 / 排菜与清单 / 已存菜单。

- 健康检查：`http://localhost:3000/api/health`
- 数据文件：`data/user-store.json`（自动生成，自定义菜/家庭设置/保存菜单都在这里）
- 跑测试：`npm test`（等价于 `node --test test/*.test.js`）

## Docker 一键部署（推荐给极客）

```bash
docker compose up -d
# 浏览器打开 http://localhost:3000
```

`docker-compose.yml` 把 `./data` 挂载进容器，数据持久化在宿主机，重启不丢。改端口可编辑 compose 里的 `3000:3000` 或设 `PORT` 环境变量。

⚠️ **无账号/鉴权**：本工具设计给本机或家庭内网自用。**不要把 3000 端口直接暴露公网**；如需外网访问，请自行套一层反向代理 + 鉴权。

## 接口一览

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/solar-terms/current` | 当前节气、应季食材、当季推荐 |
| GET | `/api/dishes?limit=20&role=meat&mine=1` | 菜品库（`role`/`keyword`/`limit`/`mine` 过滤） |
| POST | `/api/dishes` | 添加我的菜 `{name,category,method,meal_time[],materials[]}` |
| DELETE | `/api/dishes/:id` | 删除我的菜 |
| GET / PUT | `/api/family` | 读取 / 更新家庭人数 `{members}` |
| POST | `/api/smart-menu/preview` | 排菜，`{days,mealTypes,save?,name?}`，返回菜单+清单，`save:true` 时保存 |
| GET | `/api/menus` | 已保存菜单列表 |
| GET / DELETE | `/api/menus/:id` | 某份菜单详情 / 删除 |
| GET | `/api/health` | 健康检查 |

## 目录结构

```
server.js                 HTTP 服务 + 全部接口 + 静态页面
Dockerfile / docker-compose.yml / .dockerignore   一键部署
src/
  data.js                读取示例 CSV，派生 fresh/pantry/角色
  roles.js               菜品角色分类（荤/素/汤/主食…）
  solar-terms.js         24 节气静态表 + 当前节气求解
  menu.js                智能配菜（示例菜 + 我的菜 → 槽位 → 去重）
  shopping.js            采购清单聚合（鲜买按天 / 常备整周）
  store.js               JSON 文件持久化（我的菜/家庭/菜单）
public/                  工具界面（原生 HTML/JS/CSS）
data/sample-dishes.csv   64 道示例菜（脱敏）
data/user-store.json     运行时生成的用户数据（不入 git）
test/smoke.test.js       零依赖测试
```

## 设计取舍

- **零依赖**：只用 Node 内置模块，`node server.js` 即可跑，不需要数据库或 npm install。
- **干净重写**：这是从零实现的独立初始版本，不是主线代码的删减拷贝；主线架构、内部文档、真实数据都不在这里。
- **数据脱敏**：只有 64 道示例菜 + 你自己添加的数据；无真实用户、住址、订单、商户或生产数据。
- **算法简化**：配菜用「角色槽位 + 去重」的确定性实现，对应知识库伪代码的核心思想；权重排序、频次降噪、多人画像不在公开范围。
- **时区**：北京「今天」用 `Date.now()+8h` 后取 UTC 日期，避免受运行机器时区影响。

## 与主线完整功能的差距

本工具是**可自托管的初始版本**，不是主线系统，差距：

- 只有示例 + 自建菜品，无完整材料库/审核/地域出池；
- 无账号/多人角色、无库存扣减、无采购下单、无商户下单、无支付、无做饭打卡；
- 前端是网页，不是微信小程序工程。

它足以让你自己部署一套「排菜 + 清单」工具并二次开发，但不等于线上小程序。

## 许可

CC BY-NC-SA 4.0：署名、非商业、相同方式共享。详见 [LICENSE](LICENSE)。**禁止商用。**
