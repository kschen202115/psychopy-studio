# 在浏览器中使用 PsychoPy Studio

建议使用最新版 Chrome，允许站点打开新标签页。使用已部署的站点时，可直接进入 Builder、Coder 或 Runner。只有自行构建站点时才需要在电脑上安装开发工具。

## 编辑和保存

1. 在 **Builder** 里打开已有的 `.psyexp`，或展开 **Stimuli**，向默认的 `trial` 添加 Text、Image 等组件。
2. 如果需要在运行前浏览嵌套素材或读取循环条件表，打开 **File → Select experiment folder for resources**，选择包含 `.psyexp` 的实验根目录。也可以在首次试运行时按提示选择该目录。
3. 在组件或循环的文件参数旁点击浏览按钮。Chrome 已获目录权限时，选中的文件会按相对路径记录，例如 `素材/图片 1.png`。只选单个文件时通常只能得到文件名。请保留原有目录结构。
4. **Save file** 保存到已授权的文件，**Save file as** 另选位置。不支持原生文件选择器的浏览器会下载副本，原文件保持不变。另存实验不会复制素材。
5. **Coder** 可以打开、编辑和保存 Python、JavaScript、CSV 和 JSON 等文本文件。

实验和脚本保存在用户选择的位置。刷新或关闭标签页前请保存。重新打开实验后，需重新选择素材目录。浏览器内的偏好设置只在当前页面生效。

## 从示例开始

在 Builder 左上角打开 **菜单 → Demos**。每个示例都会在新的 Builder 标签页中打开，原来的编辑保留。示例可以修改、另存、发送到 Runner，首次保存时请为每个实验选择单独的文件夹，避免共用同一个 `index.html`。

| 示例 | 操作 |
| --- | --- |
| Text timing | 观察注视点和文字依次出现，修改 Text 组件的起始时间或持续时间后重试 |
| Reaction time | 看到 GO 后按空格，完成后查看 CSV 中的 `response.rt` |
| Stroop task | 按空格开始，根据字的颜色按 R（红）或 B（蓝），在 CSV 中查看按键和正确性 |

## 编译和运行

| Builder 的 Run 菜单 | 结果 |
| --- | --- |
| Compile Python | 用官方编译器生成一个 `.py` 脚本 |
| Compile JS | 生成一个 `.js` 脚本，运行时还需要 PsychoJS 库、网页和实验素材 |
| Send to Runner | 在 Chrome 中保存当前实验并将其加入 Runner 列表 |
| Pilot in browser | 按照 PsychoJS 试运行模式启动，网址带 `?__pilotToken=local` |
| Run in browser | 按照 PsychoJS 正式模式在本机启动，网址不带试运行参数 |

使用工具栏 **Pilot / Run** 开关选择模式。两种模式均在本地运行，均可按实验设置下载结果。完成后在浏览器的下载记录里查找 CSV，结果和导出的网页文件分开保存。Web Run 不会发布到 Pavlovia 或为你集中收集参与者数据。

浏览器中的 Python 环境负责读取组件参数、转换代码、解析 CSV 和 XLSX 条件表、编译实验。运行桌面 Python 脚本、管理硬件或插件、同步 Pavlovia 项目请使用 Electron 桌面版。

### 使用 Runner

1. 从首页或 Builder、Coder 的 **Views → Runner** 打开。可以在 Builder 点击 **Send to Runner**，也可以在 Runner 用 **Add file** 添加一个或多个 `.psyexp`。Chrome 中再次发送同一文件会更新条目。
2. 在左侧选择实验，切换 **Pilot / Run**，点击浏览器运行按钮。Runner 会读取最新保存的文件，单独应用列表中的模式，不会修改源实验。右侧 Output 显示载入、编译、启动和错误消息。点击 **Open selection in Builder** 可在新标签页编辑源实验。
3. 使用 **Save configuration** 保存 `.psyrun`，其中记录文件名、顺序和模式。用 **Open configuration → Choose files** 重新选择列出的实验文件，可按文件夹分批选择。同名文件按列表顺序选择。列表不包含实验内容或目录权限，取消时保留原列表。
4. 不支持原生保存对话框时，Builder 会将当前内容的副本发送到 Runner。修改后需重新发送，刷新前请另存。

### 运行和导出

1. 点击 **Pilot in browser** 或 **Run in browser**。新实验先保存为 `.psyexp`。首次运行时，请选择该文件所在的文件夹并允许读写。当前标签页再次运行同一个实验时会复用目录授权。
2. Builder 会保存修改，并在实验目录生成 `index.html`、与实验同名的 `.js`、编译器提供的兼容版脚本和 `lib/` 运行库。原有图片和条件表保留在原位置。遇到内容不同的已有网页或脚本时，确认后才会覆盖。
3. 运行期间保持发起本次运行的 Builder 或 Runner 标签页打开。关闭预览页后，临时网址失效，导出的文件保留。要单独测试导出结果，可在实验目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，再打开 [Pilot](http://127.0.0.1:8000/?__pilotToken=local) 或 [Run](http://127.0.0.1:8000/)。

预览需要 HTTPS 或 localhost、Service Worker 和新标签页权限。不支持目录写入的浏览器仅预览当前内容。缺少 PsychoJS 运行库时会从 `lib.pavlovia.org` 下载，官方 HTML 模板还会从 jsDelivr 加载第三方脚本。部分刺激素材和 Coder 的 Monaco 编辑器也可能需要联网。

后续功能安排见 [浏览器版开发计划](web/PLAN.md)。

## 从源码启动

准备 Node.js 22 或 24、npm、Bash、Git、curl、zip 和带 pip 的 Python 3。在仓库根目录执行

```sh
npm ci
npm run web:prepare
npm run svelte:dev
```

打开终端显示的本地网址。首次进入 Builder 时，等待组件列表与 `trial` 出现。浏览器会从站点加载 Pyodide、NumPy、pandas 和精简的 PsychoPy 编译器，无需另开 Python 服务。

## 生产构建和验收

```sh
npm run web:build
npm run test:web
```

构建产物在 `dist/`。只修改了前端且运行库已就绪时，可以用 `npm run svelte:build` 更新静态站点。部署到子目录时，构建和测试都要设置同一个 `BASE_PATH`，例如 `/psychopy-studio`。静态服务器需支持目录首页，并将 `.wasm` 文件按 `application/wasm` 返回。

`npm run test:web` 用本机 Chrome 打开生产构建，临时服务只监听本机。测试自动代选文件，实际读写使用浏览器提供的文件句柄，不接触个人实验。预览测试会下载官方运行库。单独执行 `npm test` 运行的是 Electron 回归测试。

编译器源码版本固定在 [构建脚本](web/backend/pyodide/build_archive.sh) 中。已有对应源码时，可通过 `PSYCHOPY_CORE_SRC` 指向包含 `psychopy/` 的源码根目录。详见 [编译器说明](web/backend/pyodide/README.md)。
