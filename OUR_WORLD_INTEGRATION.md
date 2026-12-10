# Our World 接入与验收

工作分支：`feature/our-world-integration`。未合并 `main`。

保留最近完成的生日网站 `2671799bf68081872b7a0d1e861b898b7454520f`，从最新 `main`（`77a5fd3cb2163537f7f891b10591023d5434eb84`）单独引入地球模块。没有用 `main` 中较早的生日页面覆盖已完成的花海和故事。

## 接入结果

- 原导航旁新增独立的 **Our World**。Cosmos 的全屏对话框内也有入口。
- 无需生日解锁；支持 `/#our-world` 和 `/#our-world/fuji`。
- 本地 ES 模块挂载到同一文档的 ShadowRoot，完全不使用 atlas iframe。
- 进入不调用生日 `showPage()`，原页面、编辑数据和滚动容器始终保留。退出恢复 URL、焦点、滚动位置；浏览器后退与前进由专属宿主管理。
- `app.js` 只增加 Our World 历史事件的隔离，避免 Chrome 在收到未知片段时先把原章节重置为 Home。
- 地球保留原有投影、纹理和光照，改为 GPU 球面投影以支持 Retina。增加双指缩放、时间制惯性和可恢复的 WebGL context。无 WebGL 时保留原来的 CPU 球面兼容渲染。
- 地球被明信片覆盖、模块关闭或文档隐藏时停止 RAF。Home 花海及摄像头推理在被 Atlas 覆盖时暂停，回到原章节后恢复；音乐系统不重建、不停止。

## 摄影归档

原线上 **269 张原图**全部下载到 `dist/our-world/photos/`，逐张 SHA-256 与字节数和原清单一致。补充 **31 张真实摄影**后，100 个景点各有 3 张，总计 **300 张**。

原图合计 **1,056,041,492 字节**；600 张 WebP 展示图、缩略图合计 **191,094,900 字节**。常规展示图最长边 2400 像素；16 张宽幅照片提高到最多 3840 像素，确保明信片的摄影区域至少有 1080 像素高度。缩略图 420 像素，不放大低分辨率来源。原图、原色彩资料和摄影许可保留。

`photo-credits.json` 提供逐文件作者、来源、许可、分辨率与哈希；`photo-supplements.json` 记录新增作品；`archive/` 留存迁移前的清单与报告。旧归档中的历史摄影也完整保留，未将它们冒称为新拍摄作品。

900 个图片文件（原图和衍生图）的实际像素尺寸均与清单匹配。所有网页摄影 URL 指向本项目；Commons 链接仅用于来源、作者和许可说明。进入地球时不请求摄影文件，详情和明信片按需读取。

## 明信片

保留真实摄影排版、照片选择、照片邮票、邮戳、日期、收件人与寄件人、留言和地址区。草稿与收藏保存在原有本地存储命名空间。

- 单面 PNG：**2400 × 1440**。
- 合并 PNG：**2400 × 2928**，含两面之间 48 像素间隔。
- 文件先生成，再由第二次明确点击唤起系统文件分享，保留 Safari 的用户激活。
- 浏览器下载已实际得到 PNG 文件。系统分享接口做了明确标注的 mock 验证，未声称已经存入真机相册。

## 浏览器验收

截图、MP4 录屏和机器报告在 `dist/our-world/review/`，部署后可打开 `/our-world/review/`。

| 引擎              | 视口               | 检查                                                                                             |
| ----------------- | ------------------ | ------------------------------------------------------------------------------------------------ |
| Chromium          | 1440 × 1000，DPR 2 | 鼠标旋转、惯性、搜索、分类、收藏、真实照片切换、明信片翻面与实际下载、返回与前进后退、独立深链接 |
| Chromium 触屏仿真 | 1376 × 1032，DPR 2 | 单指旋转、双指缩放、原生纵向滑动，以及上述完整流程                                               |
| WebKit            | 1376 × 1032，DPR 2 | 单指、双指、完整流程、布局、下载与返回                                                           |
| WebKit            | 1032 × 1376，DPR 2 | 同上，iPad 竖屏                                                                                  |
| WebKit            | 688 × 1032，DPR 2  | 同上，分屏                                                                                       |
| WebKit            | 390 × 844，DPR 2   | 同上，手机竖屏                                                                                   |

WebKit 使用 WPE 浏览器和原生输入协议；其触摸协议可触发 Pointer Events，但没有 UIKit 默认滚动手势识别器。纵向滚动范围在 WebKit 检查，真正的默认触摸滚动另在 Chromium 触屏仿真验证。不能将这些结果称为实体 iPad Safari 测试。

另外实际检查了资源读取失败与重试、单张照片失败、WebGL context 丢失及恢复、CPU 兼容模式、Escape 逐层退出、分享文件与用户激活。机器结果见 `recovery-report.json`。

生日回归运行了真实 MediaPipe 初始化和测试摄像头，用明确的手部坐标 fixture 验证：2/5 蜡烛进度进入 Atlas 后不变；返回能完成 5/5、吹蜡烛并继续信件；蛋糕与石板几何不变；Cosmos 保留原阶段；花海渲染暂停、恢复。没有将测试摄像头或 fixture 描述为真人手势实测。

原 Home 引擎文件 SHA-256 保持为：

`93e3b3118a1de60b350c0962662a47b19660b2f6cd728728b560d515fb814372`

## 修改文件

接入：`dist/index.html`、`dist/app.js`、`dist/our-world-host.js`、`dist/our-world-integration.css`。`dist/gesture-controls.js` 仅加 Atlas 覆盖期间的推理暂停条件。

模块及资源：`dist/our-world/`，含渲染、触控、摄影、明信片、归档、清单和验收材料。

维护与检查：`tools/collect-atlas-photos.mjs`、`tools/optimize-atlas-photos.py`、`tests/our-world*`。采集器改读 JSON 并优先校验、保留现有原图；不再因 HTML 拆分而覆盖已有照片。

没有修改 Home 引擎、音乐脚本、信封、蛋糕模型、五根蜡烛逻辑、真实照片、22 张便签、Journey 内容或 Cosmos 内容。

## 运行

```sh
python -m http.server 4304 --directory dist
node --test tests/*.test.cjs
node tools/collect-atlas-photos.mjs --verify
node tests/our-world.browser.cjs
node tests/our-world-lifecycle.browser.cjs
node tests/our-world-recovery.browser.cjs
```

浏览器脚本可用 `WINTER_PREVIEW_URL=https://.../` 测试远端。WebKit 设 `WINTER_ENGINE=webkit`，并安装 Playwright WebKit 运行库。

## 实测范围的边界

物理 iPad/iPhone/Mac Safari、系统相册最终存储、真实人手与硬件 GPU 的稳定帧率尚未实机验证。录屏来自实际运行的浏览器仿真，不是合成宣传片。软件 GPU 的帧率不代表 iPad 性能，不据此声称达到 60 FPS。
