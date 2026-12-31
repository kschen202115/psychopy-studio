# 在浏览器中使用 PsychoPy Studio

建议使用最新版 Chrome，允许站点打开新标签页。使用已部署的站点时，直接进入 Builder 或 Coder 即可。只有自行构建站点时才需要在电脑上安装开发工具。

## 编辑和保存

1. 在 **Builder** 里打开已有的 `.psyexp`，或展开 **Stimuli**，向默认的 `trial` 添加 Text、Image 等组件。
2. 如果需要在运行前浏览嵌套素材或读取循环条件表，打开 **File → Select experiment folder for resources**，选择包含 `.psyexp` 的实验根目录。也可以在首次试运行时按提示选择该目录。
3. 在组件或循环的文件参数旁点击浏览按钮。Chrome 已获目录权限时，选中的文件会按相对路径记录，例如 `素材/图片 1.png`。只选单个文件时通常只能得到文件名。请保留原有目录结构。
4. **Save file** 保存到已授权的文件，**Save file as** 另选位置。不支持原生文件选择器的浏览器会下载副本，原文件保持不变。另存实验不会复制素材。
5. **Coder** 可以打开、编辑和保存 Python、JavaScript、CSV 和 JSON 等文本文件。

实验和脚本保存在用户选择的位置。刷新或关闭标签页前请保存。重新打开实验后，需重新选择素材目录。浏览器内的偏好设置只在当前页面生效。

## 编译和预览

| Builder 的 Run 菜单 | 结果 |
| --- | --- |
| Compile Python | 用官方编译器生成一个 `.py` 脚本 |
| Compile JS | 生成一个 `.js` 脚本，运行时还需要 PsychoJS 库、网页和实验素材 |
| Pilot in browser | 在 Chrome 中保存实验和网页文件，打开新标签页，在参与者信息页确认后运行 |

浏览器中的 Python 环境负责读取组件参数、转换代码、解析 CSV 和 XLSX 条件表、编译实验。运行桌面 Python 脚本、使用 Runner、管理硬件或插件、同步 Pavlovia 项目请使用 Electron 桌面版。

### 试运行和导出

1. 点击 **Pilot in browser**。新实验先保存为 `.psyexp`。首次运行时，请选择该文件所在的文件夹并允许读写。当前标签页再次运行同一个实验时会复用目录授权。
2. Builder 会保存修改，并在实验目录生成 `index.html`、与实验同名的 `.js`、编译器提供的兼容版脚本和 `lib/` 运行库。原有图片和条件表保留在原位置。遇到内容不同的已有网页或脚本时，确认后才会覆盖。
3. 试运行时保持 Builder 打开。关闭预览页后，临时网址失效，导出的文件保留。要单独测试导出结果，可在实验目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，再打开 [本地实验](http://127.0.0.1:8000/?__pilotToken=local)。

预览需要 HTTPS 或 localhost、Service Worker 和新标签页权限。不支持目录写入的浏览器仅预览当前内容。缺少 PsychoJS 运行库时会从 `lib.pavlovia.org` 下载，官方 HTML 模板还会从 jsDelivr 加载第三方脚本。部分刺激素材和 Coder 的 Monaco 编辑器也可能需要联网。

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
