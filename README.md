# 洛阳 · 掌上牡丹瓷

拖动观察一朵瓷花，拆开花瓣，导出可编辑的三维模型。下载 1.3.0 发布页中的 ZIP，解压后打开 `index.html` 即可。若想直接试用三维编辑器，另有五层分解图的 OBJ 示例。

**Pocket Peony** · Rotate a porcelain flower, separate its petals and export the geometry as a layered OBJ. Download the release ZIP and open `index.html` offline. A five-layer OBJ is also available separately.

[中英导览 / Bilingual tour](guide/index.html) 可切换中英解说，探索花蕊遮挡、层次和釉色，并完成一道来源辨析题。打开本地的 `guide/index.html` 即可。

在最近版本的 Chrome、Safari 或 Firefox 中直接打开 [自由展台](index.html) 即可。页面使用同目录的 `museum.css`、`flower.js`、`viewer.js`、`obj.js`、`card.js`、`card.css`、`recipe.js` 和 `restore.js`。无需服务器、账号、联网或显卡加速。

**30 秒演示**　先拖动花朵，观察瓣缘反光。切到分层，减少层数再逐层加回。切到俯看，把花开程度从 0 调到 100，换一种釉色，再点复位。键盘可用 Tab 选中花朵，方向键转动，空格切换自动旋转，Home 复位。

六层共 50 片花瓣与 68 枚花蕊由参数曲面生成。分层沿花轴平移各层。软件渲染器用正交投影、三角形深度测试、顶点光照和屏幕空间遮蔽绘制到 Canvas 2D。旋转时降低渲染分辨率，静止后重新细绘。

花形、层数、颜色与光照均为原创艺术示意，未用实物扫描或馆藏素材。未校准真实釉料，极端角度可能看到花瓣相交。手机尺寸在桌面浏览器模拟验证，真机性能有待验证。

## 1.3.0 · 从自由展台导出 3D 模型

1. 在展台点 **复位 → 导出 3D 模型 OBJ**，保存默认六层整花。也可以从「读回观赏卡」按 Tab 到导出按钮，再按 Enter 或空格。
2. 点 **分层**，把花瓣层数调到 5，花开调到 89%，再导出一次。用支持 OBJ 的编辑器按对象或组导入，单独选择 `petals_03` 可见第三圈的 9 片花瓣。选择 `flower_center` 可单独查看花心与花蕊。
3. 试着转个角度、换一种釉色再导出。模型文件保持相同。需要把视角、釉色一起带走时，另存原始 PNG 观赏卡。导览中的分层间距也能保留，先在导览保存 PNG，再到自由展台预览并应用，直接导出 OBJ。

| 花开 / 分层间距 / 层数 | 花瓣 | 顶点与顶点法线各 | 三角面 | 组数（含花心） |
| --- | ---: | ---: | ---: | ---: |
| 90% / 0% / 6 | 50 | 31,671 | 55,584 | 7 |
| 89% / 100% / 5 | 44 | 28,539 | 49,872 | 6 |

**导入方向与比例**　单文件 OBJ 保留原模型的右手坐标系，花轴沿 +Z，XY 为横截面。尺寸为相对单位，没有实物比例。导入时把源上方向设为 +Z，等比缩放。若目标场景以 +Y 为上且导入器保留原坐标，可绕 X 轴旋转 −90°，即 (x, y, z) → (x, z, −y)。已自动转轴时不用重复操作。

**保存的内容**　花开改变形状，分层沿花轴移动构件，层数从外向内取。文件使用全局正整数索引，三角面角点按 `v//vn` 引用原始顶点和法线。每层对应同名的 `o` 与 `g`，花心单列。保留原始绕序和平滑法线。方位、仰角、俯看、缩放和画面偏移属于相机，不写入模型。没有材质、纹理、釉光或配套文件。

**艺术曲面的边界**　花瓣为没有厚度的开放曲面，接缝可能重叠，个别卷边的平滑法线方向与局部三角面存在差异。建议启用双面显示。模型未经实体化或打印验证，不可直接用作打印实体。

**离线复验**　使用 Node 24 运行以下命令。后两条在保存了对应示例的目录执行，按实际位置调整检查器路径。三个参数依次为花开百分比、分层百分比和层数。检查器独立解析本项目导出的 OBJ，按外部指定的参数生成参照，比较每个坐标、法线、分组和三角面索引。坐标和法线各分量容差为 10⁻⁶，支持最多 8 MiB 的本项目文件。

```sh
node obj-test.cjs
node check-obj.cjs 90 0 6 < pocket-peony-6L-bloom90-split0.obj
node check-obj.cjs 89 100 5 < pocket-peony-5L-bloom89-split100.obj
```

**Export a 3D model.** In the gallery, choose **导出 3D 模型 OBJ** to save one triangulated file with vertex normals. The outermost ring is `petals_01`. The centre has its own group. Bloom, layer count and spacing affect the mesh. The camera and glaze stay in the PNG card. Import with +Z up and relative units, using double-sided display for these open artistic surfaces. The model has no physical scale and is not a printable solid.

## 1.2.0 · 从原始观赏卡读回视角

1. 在展台选「分层」，调到五层，换成青瓷绿，点「保存观赏卡 PNG」。按「复位」。也可用随附的合成样卡 `card-celadon.png`。
2. 点「读回观赏卡」，只选刚保存的原始 PNG。预览由本地模型重绘。先按 Esc 或点「取消」，确认原画面没变。再选同一张卡，按 Tab 从「取消」到「应用视角」，回车确认。焦点回到花朵，可按方向键旋转。
3. 在双语导览里也能打开两种卡片。确认只替换模型，保留当前站点、语言和作答。展台确认后停止自动旋转。跨页面载入时保留原投影。展台改动花开、层数或模式，导览换站或调整分层间距，会切回所在页面的标准模型设置。

**Open an original PNG.** In the English tour, choose **Open card**. Check the locally rendered flower and its settings. Press Escape to cancel or Tab to **Apply view** and press Enter. Your current step and answer stay in place.

仅处理主动选中的单个原始 PNG，最大 10 MiB。浏览器须支持原生对话框和 DecompressionStream。只接受本项目 1.1.0、1.2.0 和 1.3.0 导出的 1200 × 1600、8 位非交错 RGB 或 RGBA 文件及其紧凑参数格式。检查数据块范围、CRC、压缩流、扫描行、重复字段、取值和投影关系。CRC 不能验证作者或证明图片对应所写参数。重新编码或移除参数后，请改用原文件。文件及预览不上传，不保存选择历史。

## 1.1.0 · 保存一张离线观赏卡

在自由展台拖动花朵，调整花开程度、层数和釉色。也可以在中英导览中调节分层距离，或试试青瓷绿。点 **保存观赏卡 PNG**，用键盘可按 Tab 选中按钮，再按 Enter 或空格。得到一张 1200 × 1600 的双语 PNG。旋转时取点击瞬间的角度，导览中的进度和回答不会写进卡片。

**Save an art card.** Choose a glaze and angle in the gallery or tour. Select **Save art card PNG** to keep a bilingual image of that view. The model is an original digital artwork. Card generation runs locally with system fonts and the included renderer.

卡片上的角度保留一位小数。原始 PNG 的 `PocketPeony` 文本块保存完整角度（弧度）、花开、层数、分层、RGB 和投影参数。转发平台或图片编辑器可能清除参数，复现时请保留原文件。系统字体影响文字外观。花形、釉色和分层皆为艺术设定。

离线使用时请将 `card.js` 和 `card.css` 与 `flower.js` 放在同一层目录，保留 `guide/` 的相对位置。

[查看青瓷绿观赏卡原图](card-celadon.png) · [打开中英导览](guide/index.html)

用 Node.js 24 可在项目根目录执行以下检查。第一项核对文件结构和参数后输出读数。第二项重绘随附样图，比较完全不透明的模型像素，不含背景、文字和投影。第三项检验损坏、超限和不一致的合成输入。

```sh
node read-card.cjs < card-celadon.png
node card-test.cjs
node restore-test.cjs
```

另装 Playwright 和 Chrome 后，运行 `node card-smoke.cjs` 在离线浏览器中测试实际下载、参数重放、键盘操作和失败重试。执行 `node restore-smoke.cjs` 可测试七条保存、预览、取消、确认和重新导出的路径，包括把展台最低仰角的卡交给导览后水平旋转。还会检查中英文错误提示、延迟取消和重新选择。窄屏测试使用桌面浏览器模拟视口。

## 早期版本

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
