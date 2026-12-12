# 洛阳 · 掌上牡丹瓷

[中英导览 / Bilingual tour](guide/index.html) 可切换中英解说，探索花蕊遮挡、层次和釉色，并完成一道来源辨析题。打开本地的 `guide/index.html` 即可。

在最近版本的 Chrome、Safari 或 Firefox 中直接打开 `index.html` 即可。页面只需同目录的 `museum.css`、`flower.js`、`viewer.js`。无需服务器、账号、联网或显卡加速。

**30 秒演示**　先拖动花朵，观察瓣缘反光。切到分层，减少层数再逐层加回。切到俯看，把花开程度从 0 调到 100，换一种釉色，再点复位。键盘可用 Tab 选中花朵，方向键转动，空格切换自动旋转，Home 复位。

六层共 50 片花瓣与 68 枚花蕊由参数曲面生成。分层沿花轴平移各层。软件渲染器用正交投影、三角形深度测试、顶点光照和屏幕空间遮蔽绘制到 Canvas 2D。旋转时降低渲染分辨率，静止后重新细绘。

花形、层数、颜色与光照均为原创艺术示意，未用实物扫描或馆藏素材。未校准真实釉料，极端角度可能看到花瓣相交。手机尺寸在桌面浏览器模拟验证，真机性能有待验证。

**1.0.3 窄屏导览**　在手机宽度打开中英导览，点「拆开花瓣」再点「全部拉开」。前三步向下滚动时，画布留在顶部，可以边调间距边看花瓣，下一步还能直接对比釉色。进入问答或展开资料后，正文可使用整个窗口。宽度不超过 800、高度至少 480 CSS 像素且支持 `svh` 和 `:has()` 的浏览器启用此布局，短横屏沿用原布局。小屏上的花朵可能略小。

**1.0.2 键盘与窄屏更新**　两处画布只处理未带修饰键、未被其他控件处理、且未在输入法组字中的按键。导览的窄屏按钮可自动换行。

**1.0.1 键盘更新**　中英导览换步时将焦点移到当前标题，方便按 Tab 到达下一项控件。运行 `node guide/focus.test.cjs` 可对比有无此处理时的焦点与画面。

## 验证

- `node guide/test.cjs` 检查双语切换、四站交互、问答及实际渲染。
- `node test.cjs` 在 12 组参数下检查坐标、三角形、分层刚性、转动及渲染可复现性。只需 Node.js。
- `node smoke.cjs` 使用另装的 Playwright 和本机 Chrome，在离线上下文中检查桌面和手机尺寸、键盘、分层、换色、旋转与复位。新增五种视口的中英路径，核对操作时画布与按钮能否同时点到、问答和资料页是否释放空间，以及短横屏的回退布局。设置 `PREVIEW=1` 可重新生成两张预览。

## Pocket Peony · Interactive porcelain study

On narrow portrait screens, open `guide/index.html` and choose English. Tap **Separate layers**, then **Separate**. The flower stays in view as you adjust the spacing or compare glazes. The quiz and expanded sources use the full screen.

![Desktop preview of the procedural flower](preview1360.png)

Open `index.html` locally, drag to rotate and switch to the exploded view to inspect six layers of petals. Use the arrow keys, Space and Home for keyboard controls. The flower is drawn from parametric meshes with software depth testing. No downloaded models, textures, frameworks or network connections are required.

This AI-assisted study is an artistic interpretation of Luoyang porcelain flowers. It makes no claim of measured ceramic properties or a scientifically reconstructed specimen. The source is available under the MIT license.
