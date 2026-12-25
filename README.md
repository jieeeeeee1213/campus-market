# 校园二手交易小程序

一个面向校园场景的二手物品交易小程序。用户注册登录后可以发布闲置物品、浏览列表、搜索、查看详情，并管理自己发布的物品。

本项目为课程期末作业，前端基于 uni-app + Vue3 + JavaScript，后端使用 uniCloud 支付宝云的数据库与云对象。

---

## 一、项目简介

- 用户注册 / 登录 / 退出登录
- 首页物品列表：分页、关键词搜索、下拉刷新、上拉加载更多
- 物品详情：图片、标题、价格、描述、发布者、发布时间
- 发布 / 编辑物品：标题、价格、分类、描述、最多 3 张图片
- 权限控制：只有发布者本人能看到并执行编辑 / 删除
- 前后端双重校验：前端失焦与提交校验，云对象后端再次校验
- 异常处理：加载骨架屏、空数据、加载失败重试、网络异常重试

---

## 二、技术栈与版本

| 类别 | 选型 |
|---|---|
| 开发工具 | HBuilderX（建议使用较新的 4.x 版本，需支持 Vue3 项目与 uniCloud 支付宝云） |
| 前端框架 | uni-app + Vue 3，`<script setup>` 语法 |
| 开发语言 | JavaScript（不使用 TypeScript） |
| 样式 | SCSS，单位统一使用 rpx，布局使用 flex |
| 后端 | uniCloud 支付宝云（云对象 + 云数据库） |
| 数据库 | users、goods 两张表，使用 DB Schema 描述结构 |
| 第三方依赖 | 无。未使用任何 npm 第三方库，未使用 uni-ui、uView 等组件库 |
| 兼容端 | H5、微信小程序 |

---

## 三、目录结构

```text
campus-market/
├─ App.vue                          # 应用根组件，全局生命周期与全局样式
├─ main.js                          # 应用入口，创建 Vue3 实例
├─ manifest.json                    # 应用配置（AppID、uniCloud 服务空间关联等）
├─ pages.json                       # 页面路由与 tabBar 配置
├─ index.html                       # H5 端页面模板
├─ uni.scss                         # 全局 SCSS 变量
├─ uni.promisify.adaptor.js         # uni-app 内置 promisify 适配
├─ README.md                        # 项目说明文档
├─ .gitignore                       # Git 忽略配置
│
├─ pages/                           # 页面目录，一个页面一个子目录
│  ├─ index/index.vue               # 首页：搜索、列表、骨架屏、空态、失败重试
│  ├─ detail/detail.vue             # 物品详情：展示信息、联系卖家、编辑/删除
│  ├─ edit/edit.vue                 # 发布/编辑：表单、校验、图片上传
│  ├─ login/login.vue               # 登录/注册
│  └─ mine/mine.vue                 # 我的：用户信息、我发布的、退出登录
│
├─ components/                      # 可复用组件目录
│  └─ goods-card/goods-card.vue     # 物品卡片组件（左图右文，首页等列表复用）
│
├─ utils/                           # 工具函数目录
│  ├─ auth.js                       # 登录态：token、用户信息、登录回跳、页面守卫
│  ├─ request.js                    # 云对象调用封装、图片上传、fileID 转临时链接
│  ├─ store.js                      # 详情页到发布页的待编辑 id 中转
│  └─ validate.js                   # 前端校验规则（与后端规则一致）
│
├─ static/                          # 静态资源目录
│  ├─ logo.png                      # 应用 Logo / 图片占位图
│  ├─ avatar.jpg                    # 默认头像
│  └─ items/item1.jpg ~ item5.jpg   # 示例物品图片
│
├─ uniCloud-alipay/                 # uniCloud 支付宝云目录
│  ├─ database/                     # 数据库 Schema
│  │  ├─ users.schema.json          # 用户表结构、必填、长度、权限
│  │  ├─ goods.schema.json          # 物品表结构、必填、枚举、权限
│  │  └─ JQL查询.jql                 # 云控制台 JQL 查询记录（可忽略）
│  └─ cloudfunctions/               # 云函数/云对象目录
│     ├─ user-obj/                  # 用户云对象：register/login/logout/getProfile
│     │  ├─ index.obj.js
│     │  ├─ package.json
│     │  └─ user-obj.param.js       # 本地运行参数文件（仅本地测试，勿提交真实账号）
│     └─ goods-obj/                 # 物品云对象：list/detail/add/update/remove/myList
│        ├─ index.obj.js
│        └─ package.json
│
└─ uni_modules/                     # HBuilderX / uniCloud 自带模块
   ├─ uni-config-center/            # 配置中心模块（本项目未直接使用）
   └─ uni-id-common/                # uni-id 公共模块（本项目未直接使用）
```

### 各目录作用

| 目录 | 作用 |
|---|---|
| `pages/` | 存放所有页面，一个页面一个子目录，路径与 `pages.json` 中 `path` 对应 |
| `components/` | 存放可复用组件，按“组件名/组件名.vue”组织，符合 easycom 规范 |
| `utils/` | 存放与 UI 无关的工具函数，页面统一从这里引用，避免逻辑散落 |
| `static/` | 存放图片等静态资源，打包时原样拷贝 |
| `uniCloud-alipay/` | uniCloud 支付宝云的数据库 Schema 与云对象代码 |
| `uni_modules/` | HBuilderX / uniCloud 提供的内置模块，本项目未改动 |

---

## 四、用 HBuilderX 导入并运行（H5）

1. 安装 HBuilderX，并登录 DCloud 账号。
2. 打开 HBuilderX，选择「文件 → 导入 → 从本地目录导入」，选择本项目根目录 `campus-market`。
3. 等待 HBuilderX 完成项目识别（右上角不再显示索引中）。
4. 顶部菜单选择「运行 → 运行到浏览器 → Chrome」。
5. 首次运行会自动安装内置编译器，稍等片刻浏览器会打开 H5 页面。

> 如果浏览器打开后是空白页，先看 HBuilderX 控制台是否有报错；常见原因是未关联云服务空间或云对象未部署。

---

## 五、开通 uniCloud 并同步数据库

> 本项目使用**支付宝云**，云目录为 `uniCloud-alipay`，不要改成 `uniCloud-aliyun`。

### 1. 开通服务空间

1. 在 HBuilderX 左侧项目树中右键 `uniCloud-alipay` 目录。
2. 选择「关联云服务空间」。
3. 若没有可用空间，点击「创建服务空间」，服务商选择**支付宝云**，按提示完成开通。
4. 关联成功后，`manifest.json` 中会自动记录服务空间信息（请勿把真实空间信息提交到公开仓库）。

### 2. 同步数据库 Schema

1. 右键 `uniCloud-alipay/database` 目录。
2. 选择「上传所有 DB Schema」。
3. 打开 [uniCloud 控制台](https://unicloud.dcloud.net.cn)，进入对应服务空间 → 云数据库，确认出现 `users`、`goods` 两张表，且字段与 Schema 一致。

> 两张表的权限均为「所有用户不可读写」，这是刻意配置：前端不能直连数据库，所有读写必须经过云对象。

### 3. 部署云对象

1. 右键 `uniCloud-alipay/cloudfunctions/user-obj` → 「上传部署」。
2. 右键 `uniCloud-alipay/cloudfunctions/goods-obj` → 「上传部署」。
3. 部署完成后，客户端才能通过 `uniCloud.importObject` 调用到这两个云对象。

### 4. 建议：给用户名加唯一索引

在云控制台的 `users` 表 → 索引管理 → 为 `username` 建立唯一索引，作为云对象查重之外的双保险。

---

## 六、运行到微信小程序

1. 安装并登录微信开发者工具。
2. 在 HBuilderX 中打开「工具 → 设置 → 运行配置」，填写微信开发者工具的安装路径。
3. 打开 `manifest.json` → 「微信小程序配置」，填入**你自己的**小程序 AppID。
   - 文档与公开仓库中不要写入真实 AppID。
4. 在微信公众平台中，把当前开发者加入该小程序的开发者名单。
5. HBuilderX 选择「运行 → 运行到小程序模拟器 → 微信开发者工具」。
6. 微信开发者工具首次打开时，若提示域名不合法：
   - 本地调试：在「详情 → 本地设置」勾选「不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书」。
   - 正式发布：在微信公众平台「开发管理 → 开发设置 → 服务器域名」中，把 uniCloud 服务空间的请求域名加入 request 合法域名。
7. 确认小程序端已关联同一个 uniCloud 服务空间，否则会出现云对象调用失败。

---

## 七、常见问题

### 1. 提示“未开通云服务空间”或云对象调用失败

- 右键 `uniCloud-alipay` → 「关联云服务空间」，确认已选择服务空间。
- 确认 `user-obj`、`goods-obj` 已「上传部署」。
- 确认客户端运行控制台连接的是「云端云函数」或「本地云函数」，且与当前调试方式一致。

### 2. 本地调试报 `request has expired`

这是本地调试请求签名过期，通常是**电脑系统时间不准**导致。把 Windows 时间设置为自动同步，或手动校准到北京时间，然后停止运行并重新运行云对象。

### 3. 运行云对象报 `Method name is required`

云对象的运行参数文件 `xxx.param.js` 必须写成「方法名(参数)」的调用形式，例如：

```js
register({
	username: '测试账号',
	password: '测试密码'
})
```

不能写成 `module.exports = { method, params }`。

### 4. 云数据库点开提示无权限

正常现象。`users`、`goods` 的 Schema 权限已设为「所有用户不可读写」，前端直连会被拒绝，所有读写都走云对象（云对象拥有 admin 权限）。在云控制台后台仍可正常查看数据。

### 5. 图片上传失败

- 确认云存储已开通，且当前服务空间允许客户端上传。
- H5 端 `uni.chooseImage` 返回的是 `blob:` 地址，代码已改为从 URL 末尾正则取扩展名，取不到时默认 `jpg`。
- 单条物品最多 3 张图片，超出会提示「最多上传 3 张图片」。

### 6. 微信小程序端请求失败

- 本地调试先勾选「不校验合法域名」。
- 正式环境需在小程序后台配置 request 合法域名。
- 确认 `manifest.json` 中已填写自己的 AppID，且当前微信号在开发者名单内。

### 7. 控制台提示 showLoading 与 hideLoading 未配对

`utils/request.js` 已处理：先关闭 loading 再弹 toast，并用状态标记避免重复关闭。若仍出现，检查是否在页面里额外调用了 `uni.showLoading` / `uni.hideLoading`。

### 8. 登录后仍提示未登录

- 检查 `utils/auth.js` 中 token 是否成功写入。
- 检查云对象返回的 `token` 是否为空。
- 检查电脑时间是否准确，token 带有时间戳与有效期。

---

## 八、安全说明

1. 密码不以明文入库。注册时生成随机 `salt`，只保存 `sha256(salt + 明文密码)` 的结果。
2. 云对象内部不打印密码、密码哈希、salt。
3. `users`、`goods` 两张表的数据库权限均为「所有用户不可读写」，前端不能直连数据库。
4. 发布、修改、删除时，`user_id` 一律从 token 解析，不信任前端传入的 `user_id`。
5. `update`、`remove` 在云对象内部再次校验物品归属，越权返回 `{ code: 403, message: '无权操作他人发布的物品' }`。
6. `myList` 只按 token 解析出的 `user_id` 查询，前端无法指定别人的用户 id。
7. `user-obj.param.js` 仅用于本地运行云对象，内含测试参数，不应提交到公开仓库，也不要写入真实密码。

---

## 九、开发约定

- 页面只调用 `utils/request.js`，不直接写 `uniCloud.importObject`。
- 登录态只通过 `utils/auth.js` 读写，不在页面里直接操作 storage。
- 校验规则统一放在 `utils/validate.js`，并与云对象中的后端校验保持一致。
- 样式单位统一使用 rpx，布局使用 flex，不使用 `position: fixed` 做整页布局。
- 不使用 DOM API（`document`、`window`、`localStorage`），存储统一使用 `uni.setStorageSync` / `uni.getStorageSync`。
