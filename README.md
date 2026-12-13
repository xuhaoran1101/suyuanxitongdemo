# 基于区块链的自贸港跨境电商溯源与存证系统

三端结构，符合课程考核要求：

| 端 | 技术栈 | 目录 |
| --- | --- | --- |
| 区块链端 | Node.js（.js）原生实现 P2P 联盟链 | `blockchain/` |
| 后端 | Node.js + Express（.js） | `backend/` |
| 前端 | Vue 3 + Element Plus（.vue 组件为主） | `frontend/` |

三个链节点分别代表 **海外供应商（gongyingshang）**、**保税物流仓（wuliu）**、**自贸港海关（haiguan）**。

## 一、目录结构

```
suyuanxitongdemo/
├─ blockchain/                 区块链端
│  ├─ index.js                 节点启动入口：--juese / --p2p / --api / --peers
│  ├─ Block.js                 区块结构与创世区块
│  ├─ Blockchain.js            挖矿、校验、替换、持久化
│  ├─ P2p.js                   P2P 组网、握手、区块广播、整链同步
│  ├─ messages.js / messages-type.js   节点间消息协议
│  ├─ jiedianFuwu.js           节点 HTTP API（/nodeinfo /blocks /validate /mineBlock /peers /addPeer /sync）
│  ├─ bendiCunchu.js           本地账本 JSON 读写
│  ├─ cli.js                   Vorpal 交互式命令行
│  ├─ shuruShanglian.js        交互式录入工具（npm run shuru）
│  └─ data/                    运行时自动生成：chain-2727/2728/2729.json
├─ backend/                    后端（默认 4000）
│  ├─ index.js                 服务入口
│  ├─ peizhi/juesePeizhi.js    节点地址、角色可写环节、环节与单证字典
│  ├─ gongju/bendiShuju.js     商品台账、单证记录读写
│  ├─ gongju/qukuailianKehu.js 节点调用、全网一致性、账本读取
│  ├─ gongju/qianmingGongju.js Ed25519 签名 / 验签 / 文件指纹
│  ├─ luyou/suyuanLuyou.js     流转事件上链、溯源时间轴
│  ├─ luyou/shangpinLuyou.js   商品批次档案
│  ├─ luyou/danzhengLuyou.js   单证上传存证、核验、下载
│  ├─ luyou/jiedianLuyou.js    节点状态、账本、同步
│  ├─ ceshiBackend.js          接口冒烟测试（npm run ceshi）
│  ├─ keys/                    首次启动自动生成的 Ed25519 密钥对
│  ├─ data/                    shangpin.json、danzheng.json
│  └─ uploads/                 单证原件
└─ frontend/                   前端（默认 5173）
   ├─ public/                  favicon.svg、icons.svg、pic2.png（校徽）
   ├─ vite.config.js           /api 代理到 127.0.0.1:4000
   └─ src/
      ├─ App.vue               布局：左侧 Cebianlan + 右侧 router-view
      ├─ main.js / style.css
      ├─ router/index.js       三条路由：/jiankong /luru /chaxun
      ├─ peizhi/jueseZidian.js 角色与环节字典
      ├─ gongju/               syGeshihua.js 格式化、syShuaxinTongzhi.js 全网刷新信号
      ├─ api/                  syQingqiu.js + suyuan / jiedian / shangpin / danzheng 四个接口模块
      ├─ components/
      │  ├─ Cebianlan.vue              侧边栏：校徽品牌、菜单、刷新全网状态、后端连通状态
      │  ├─ jiankong/JiedianKapianZu.vue   三节点卡片组
      │  ├─ jiankong/QukuaiLiulanqi.vue    区块账本浏览器（可展开看 JSON 载荷）
      │  ├─ luru/                      ShangpinDangan / LiuzhuanBiaodan / DanzhengShangchuan
      │  └─ chaxun/                    Shijianzhou / DanzhengHeyan
      └─ pages/                JiedianJiankong.vue、LiuzhuanLuru.vue、SuyuanChaxun.vue
```

## 二、端口

| 节点 / 服务 | 角色 | P2P | HTTP API |
| --- | --- | --- | --- |
| gongyingshang | 海外供应商 | 2727 | 3001 |
| wuliu | 保税物流仓 | 2728 | 3002 |
| haiguan | 自贸港海关 | 2729 | 3003 |
| backend | 业务后端 | — | 4000 |
| frontend | 前端开发服务器 | — | 5173 |

## 三、启动（5 个终端，或双击 qidong.bat）

依赖已安装，直接启动：

```bash
# 终端 1（必须先起）
cd blockchain && npm run node:gongyingshang
# 终端 2
cd blockchain && npm run node:wuliu
# 终端 3
cd blockchain && npm run node:haiguan
# 终端 4
cd backend && npm start
# 终端 5
cd frontend && npm run dev
```

浏览器打开 <http://127.0.0.1:5173>（vite 只监听 127.0.0.1，不要用 localhost）。

三个页面：

- `/jiankong` 联盟链与港口节点监控（节点卡片、账本浏览器、手动同步）
- `/luru` 跨境流转与存证（商品建档、流转事件上链、单证上传存证）
- `/chaxun` 扫码溯源与验真（时间轴、单证核验）

可选命令：

```bash
cd blockchain && npm run shuru   # 命令行交互录入
cd backend && npm run ceshi      # 接口冒烟测试（需后端已启动）
```

## 四、接口对照

| 前端模块 | 方法与路径 | 返回要点 |
| --- | --- | --- |
| syQingqiu | `GET /api/jiankang` | `zhuangtai: 'ok'` 表示后端在线 |
| suyuanApi | `POST /api/suyuan/shijian` | 后端签名后路由到角色节点出块，返回 `qukuai` |
| suyuanApi | `GET /api/suyuan/:suyuanMa` | `shijianzhou` + 商品档案 + 单证 + 链校验 |
| jiedianApi | `GET /api/jiedian/zhuangtai` | `quanwangYizhi`、`jiedianLiebiao`（含 apiPort / p2pPort / invalidIndex / jiaoyanYuanyin） |
| jiedianApi | `GET /api/jiedian/qukuai` | `qukuaiLiebiao`、`laiyuanMingcheng`、`lianYouxiao` |
| jiedianApi | `POST /api/jiedian/tongbu/:juese` | `xiaoxi` |
| shangpinApi | `GET /api/shangpin?suyuanMa=` | `shuju` |
| shangpinApi | `POST /api/shangpin` | `shuju`、`shangLian` |
| danzhengApi | `GET /api/danzheng` | `shuju` |
| danzhengApi | `POST /api/danzheng/shangchuan` | `shuju.danzhengHash`、`shuju.shangLian` |
| danzhengApi | `POST /api/danzheng/heyan` | `shuju.yizhi`（原件与链上指纹是否一致） |
| danzhengApi | `GET /api/danzheng/xiazai/:bianhao` | 下载原件 |

## 五、业务与存证规则

1. **角色与环节绑定**：供应商只能写「出厂备案、海外离港发货」；物流仓只能写「国际海运运输、自贸港保税入库、保税仓温控巡检」；海关只能写「报关单证核验、自贸港海关查验放行」，越权写入被后端拒绝。
2. **建档即上链**：商品建档同步写入一条「商品建档」事件。
3. **Ed25519 签名上链**：每条上链数据的 `qianming` 字段为「除 qianming 外全部字段」的签名值，区块浏览器据此显示「Ed25519 已签名」。
4. **单证存证**：原件留链下 `uploads/`，SHA-256 指纹随数据上链；核验时重算指纹与链上比对。
5. **链上不可改**：台账可改可删，链上区块只增不改。

## 六、哈希与校验

- 区块哈希：`sha256(index | previousHash | timestamp | JSON.stringify(data) | nonce)`
- 难度：3 个前导 0；创世区块 hash `000b46a6…df7ab`，nonce `1030`
- 链校验：创世哈希重算一致 + 逐块「高度连续、前序指向、哈希重算、难度满足」
- 全网一致：所有在线节点块高与最新哈希相同，且各自链校验通过

## 七、常见问题

1. **端口被占用**：关闭占用进程，或改 `package.json` 脚本与 `peizhi/juesePeizhi.js` 地址。
2. **侧边栏显示「业务后端 未连接」**：确认 `cd backend && npm start` 的终端在运行。
3. **上链失败**：多为对应链节点未启动。
4. **重新演示**：删除 `blockchain/data/*.json`、`backend/data/*.json`、`backend/uploads/*` 后重启，即从创世区块重新开始。
