# 星河粒子圣诞树 · 技术交接

交接基线为 `main` 的 [6f5401b](https://github.com/eesql/galaxy-christmas-tree/commit/6f5401b)，对应 [PR #1](https://github.com/eesql/galaxy-christmas-tree/pull/1)。维护仓库为 `eesql/galaxy-christmas-tree`。本文件按合并后的实现编写，历史设计和测试记录见文末。

## 1. 接手后先跑起来

**本地查看个人版本，用 `npm run dev`，打开 `/?gift=1`。** `npm run build:gift` 只生成文件，预览已有产物需要再启动预览服务。

在仓库根目录操作。建议使用与 GitHub Actions 一致的 Node.js 22 和 npm。仓库忽略 `package-lock.json`，新环境按 CI 使用 `npm install`，依赖的实际小版本可能不同。

```sh
npm install
npm run dev
```

打开 [礼物模式](http://127.0.0.1:5173/?gift=1)，单击「拆开礼物」。若端口被占用，以终端输出为准，在页面路径后保留 `?gift=1`。点击「拆开礼物」会请求全屏，若浏览器拒绝则继续窗口播放。左上角可切换全屏和主题。点击「跳过」可快速进入自由观看，全屏时 Esc 优先退出全屏。用 Ctrl+C 停止服务。

| 目的 | 在根目录运行 | 预期结果 |
|---|---|---|
| 修改文案、替换个人素材 | `npm run dev` | 开发服务器读取本地素材，默认端口 5173 |
| 验证公开版 | `npm run build` 后运行 `npm run preview` | 服务读取 `dist/`，默认端口 4173，排除个人素材目录 |
| 验证个人版 | `npm run build:gift` 后运行 `npm run preview -- --outDir dist-gift` | 服务读取 `dist-gift/`，包含构建时匹配到的个人素材 |
| 跑回归测试 | `npm test` | Node 内置测试运行器执行 `tests/*.test.mjs` |

两种预览都需要在地址后加 `?gift=1`。预览服务器读取上次构建的快照，换素材后要重新构建。直接双击产物中的 HTML 可能导致模块和资源加载失败。

## 2. 入口和数据边界

[应用入口](../src/main.js) 调用 [modeOf](../src/config/gift.js) 选择模式。**构建命令决定包含哪些素材，URL 决定进入哪个页面。**

| URL | 页面 | 数据来源 |
|---|---|---|
| `/` | 制作与编辑 | 浏览器 localStorage 保存文案，IndexedDB 保存本机照片 |
| `/?gift=1` | 专属礼物 | 静态配置、示例素材或本地素材，不依赖 Supabase |
| `/?s=<分享ID>` | 已分享的树 | Supabase Edge Function 读取分享快照和照片地址 |

只要存在 `s` 参数就优先进入分享流程，包括空值。编辑器上传的照片不会自动进入礼物模式。分享二维码也不会复制个人版的音乐和演出流程。

## 3. 更换礼物内容

### 照片与配乐

从 Git 新拉取的仓库只带空目录。需要在新机器上复现个人版本时，另行安全传递素材，再放回下面两个目录。仅扫描第一层文件。

| 目录 | 支持格式 | 选择规则 |
|---|---|---|
| [gift-media/photos/](../gift-media/photos/) | JPG、JPEG、PNG、WebP，扩展名不区分大小写 | 以文件名自然排序，取前 25 张，每张 5 秒。有匹配文件时整组替换示例照片 |
| [gift-media/music/](../gift-media/music/) | MP3 | 按文件名自然排序，默认循环第一首，音量 0.55。至少两首时可在礼物页面手动切歌 |

推荐照片用 `01.jpg`、`02.jpg` 编号，原曲和纯音乐可分别命名为 `01-原曲.mp3`、`02-纯音乐.mp3`。封面可预选，切歌保留静音状态和演出进度，重播保留选择。HEIC 需先转换。画廊会居中裁成圆形，人物尽量靠近中心。两类素材独立回退，空目录分别使用六张示例图卡和内置合成配乐。

[localGift.js](../src/config/localGift.js) 用 Vite 的 `import.meta.glob` 枚举文件。[gift.js](../src/config/gift.js) 的 `withMedia` 负责排序和替换。Vite 已解析本地素材 URL，避免再次拼接基础路径。

### 文案与外观

在 [src/config/gift.js](../src/config/gift.js) 修改以下内容。

| 字段 | 当前行为 |
|---|---|
| `recipient` | 默认「亲爱的小朋友」。同时生成封面、来信称呼和粒子姓名 |
| `greeting`、`themeId` | 标题和主题，默认 `Merry Christmas`、`pinkGold`。可用主题见 [themes.js](../src/config/themes.js) |
| `blessing.lines`、`sender`、`fireworkText` | 逐行来信、署名及结尾烟花祝福 |
| `showCaptions` | 默认关闭照片日期和短句。个人目录只提供图片，开启字幕还需在 `withMedia` 生成的记录中补充 `date`、`caption` |
| `shapes` | 默认开启心形和姓名变形。关闭时改用静态姓名字幕 |
| `memories`、`music` | 公开示例与默认配乐配置。修改个人照片停留时间应改 `withMedia` 中的 `duration`，单位为毫秒 |

**隐私边界**  `.gitignore` 只控制 Git 跟踪。个人构建可能包含全部匹配文件，包括第 26 张以后的照片和未播放的 MP3。打包前移走不准备交付的文件，避免公开托管 `dist-gift/`。开发服务默认仅监听本机，挂载私人素材时不要随意开放到局域网。

`public/` 下的资源会进入两种构建，写在源码中的姓名和文案也会进入公开包。勿把私人照片放进 `public/memories/`，勿将敏感内容写入已跟踪的配置。提交前可运行以下检查，第一条应只列出两个 `.gitkeep`，第二条应同时命中两条忽略规则。

```sh
git ls-files gift-media
git check-ignore -v gift-media/photos/01.jpg gift-media/music/bgm.mp3
git diff --cached --stat
```

## 4. 代码结构与播放流程

项目使用原生 JavaScript ES Modules、Vite 6、Three.js、WebGL2、Canvas 2D、Web Audio 和 MediaPipe。修改礼物流程优先从 [startGift.js](../src/story/startGift.js) 开始，普通编辑器的 UI 在 [Controls.js](../src/ui/Controls.js)。

| 模块 | 维护职责 |
|---|---|
| [StoryDirector](../src/story/StoryDirector.js) | 按序运行异步阶段，使用 AbortController 取消旧流程，按可见帧计时 |
| [GiftView](../src/ui/GiftView.js) 与 [gift.css](../src/story/gift.css) | 封面、信件分页、字幕、静态图片、操作按钮和响应式布局 |
| [Experience](../src/scene/Experience.js) | 相机、渲染循环、后处理、场景模式和烟花事件 |
| [TreeParticles](../src/scene/TreeParticles.js) 与 [shapes](../src/scene/shapes.js) | GLSL 粒子动画、心形点云、姓名像素采样及变形时间曲线 |
| [MemoryPlayer](../src/story/MemoryPlayer.js) 与 [PhotoWall](../src/scene/PhotoWall.js) | 筛选就绪照片、进入星云、逐张聚焦、翻转和命中检测 |
| [PhotoFireworks](../src/scene/PhotoFireworks.js) 与 [BlessingFinale](../src/ui/BlessingFinale.js) | 照片粒子烟花与 Canvas 文字祝福 |
| [SoundEngine](../src/audio/SoundEngine.js) | 用户点击后解锁音频、播放 MP3 或合成音乐、管理音效和页面隐藏状态 |
| [GestureControls](../src/ui/GestureControls.js) 与 [HandController](../src/interaction/HandController.js) | 编辑器与礼物共用的摄像头面板、模型加载、手势识别及场景映射 |

### 播放顺序与容易出错的地方

1. 点击封面后启动音乐、树体生长和来信。照片并行预载，单张超过 8 秒或失败会移出画廊。
2. 画廊在 `SCATTER` 和 `FOCUS` 间切换。无有效照片时跳过。前 3 张有效照片用于烟花。
3. 回到 `TREE` 后用约 10 秒完成心形、姓名和复位。文字采样失败时回退字幕。系统减少动态效果时使用静态照片和祝福。
4. 有图时先播放照片烟花，再播放一次文字祝福。无图时倒计时分支已经包含文字祝福，避免再调用一次。
5. 演出自然结束进入 `explore`，自动请求摄像头权限，预览默认收起。跳过或按 Esc 直接进入自由观看，保留手动开启入口。拒绝授权后仍可触控或拖动。

新增阶段时传递 `signal`，使用 `wait(ms, signal)` 或可解绑的完成回调。跳过、重播和自然结束都会调用复位逻辑，因此自动打开摄像头只能依赖完整演出的 `play()` 返回值。手势触发的独立烟花不应再次申请权限。收起预览仍会识别手势，关闭面板、重播或页面离开时才停止摄像头。

## 5. 验收与排障

加入全屏、主题切换、握拳修复和多首 MP3 切换后，115 项自动化测试通过，生产构建通过。六图样例在桌面模拟环境约 80 秒，实际时长随图片数量及设备变化。主 JS 包约 817 kB，Vite 有超过 500 kB 的提示。历史测量与真机待验项见 [本地验收记录](gift-qa.md)。

修改后建议先运行 `npm test`，再按以下顺序验证。

- [ ] 开发模式用两张编号不同的测试图和两首 MP3，确认排序、切歌、静音、重播和隐藏字幕。移走素材后确认恢复默认内容。
- [ ] 完整播放一次，确认祝福只出现一次，随后手势自动开启且面板收起。另一次跳过，确认不自动请求摄像头。重播后检查旧动画和摄像头已停止。
- [ ] 分别预览公开包与个人包，查看浏览器网络请求，确认公开包不读取私人素材。检查普通编辑器、减少动态效果和横竖屏。
- [ ] 发布前用目标手机检查摄像头授权、音频、切后台、锁屏恢复及长时间播放。虚拟摄像头无法覆盖真人手势精度。

| 症状 | 优先检查 |
|---|---|
| 打开后看到制作工具 | 地址末尾加 `?gift=1`，删除冲突的 `s` 参数 |
| 仍播放示例内容 | 检查是否预览了 `dist/`、素材是否在第一层、扩展名是否支持。开发模式刷新，个人包重新构建 |
| 照片缺失或被裁切 | 看网络请求与解码错误，检查文件大小和预载超时，使用主体居中的图片 |
| 无声或回退到合成音乐 | 点击「开启音乐」，检查浏览器播放限制、MP3 请求和解码结果 |
| 手势没有自动启动 | 确认完整播完、浏览器允许摄像头、页面处于 HTTPS 或可信本机地址，检查 `public/mediapipe/` 下模型与 WASM 的加载 |
| 只出现静态内容 | 查看 WebGL2、硬件加速、系统减少动态效果、`shapes` 开关及字体采样结果 |

## 6. 发布与回滚

[GitHub Pages 工作流](../.github/workflows/deploy.yml) 由推送到 `main` 或手动调度触发，执行 `npm run build` 并上传 `dist/`。工作流没有运行 `npm test`，需在合并前单独验证。合并后查看目标仓库 Actions 的部署结果，用工作流返回的站点地址追加 `?gift=1` 验证。保留 [README 的原作署名与使用约定](../README.md)。

公开版出现回归时，从最新 `main` 新建修复分支，针对问题提交执行 `git revert`。若撤销整个合并提交，先核对父提交，再使用 `git revert -m 1 <合并提交>`。通过测试和 PR 重新发布。个人版回滚可恢复上一份已验证的完整产物，或用对应代码和另行备份的素材重建。

云端分享由 [TreeShare.js](../src/storage/TreeShare.js) 调用 Supabase 的 `tree-share` 函数。前端 Pages 发布不会部署数据库或函数。调整分享数据时同步检查 [清单校验](../supabase/functions/tree-share/validation.mjs)、[读写逻辑](../supabase/functions/tree-share/handler.mjs) 和 [SQL](../supabase/tree-share.sql)。后端操作见 [Supabase 部署清单](../supabase/README.md)，线上验证使用合成素材，服务端密钥不得进入前端或文档。

## 相关资料

- [体验设计](superpowers/specs/2026-12-23-gift.md)
- [原开发计划与实施记录](superpowers/plans/2026-12-23-gift.md)
- [测试目录](../tests/)
