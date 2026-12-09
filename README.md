# Bookmark Category

![Bookmark Category 界面截图](docs/screenshot.png)

**English** · A Chrome extension for visually sorting, categorizing and renaming your existing Chrome bookmarks, with a dark grid, pixel-style UI. Unsorted bookmarks sit on the left, your folders on the right — click a bookmark to drop it into the selected folder. All changes are made directly to Chrome's own bookmarks.

**Install:** open `chrome://extensions`, turn on Developer mode, click "Load unpacked" and choose this folder (the one containing `manifest.json`). Then click the pencil icon in the toolbar.

Code is released under the [MIT License](LICENSE); bundled fonts are under the SIL Open Font License 1.1.

---

这是 Chrome 书签整理扩展。左边显示待整理书签，右边显示分类。页面采用深色网格背景、直角卡片和像素风格文字。

## 在 Chrome 中使用

1. 打开 `chrome://extensions`，开启“开发者模式”。
2. 点击“加载已解压的扩展程序”，选择本扩展所在的文件夹（包含 `manifest.json` 的那一层）。如果之前加载过，请点击扩展卡片上的“重新加载”。
3. 点击工具栏里的铅笔图标打开管理页面。
4. 页面会自动读取并同步当前 Chrome 的书签和已有分类。左侧只显示还没有放入分类的书签；“同步”按钮可手动刷新。
5. 在右侧新建或选中一个分类，再点击左边的书签，即可将书签移入该分类。移入后它会从左侧待整理列表消失，显示在右侧分类中。

左侧书签的“详情”按钮会展开名称、完整网址、收藏时间、打开网页和删除入口，方便分类前查看。右侧分类中的书签每行最多三条，分类标题旁可切换收藏时间的新旧排序。卡片上方只显示收藏日期，下方的铅笔可以重命名；直接点击书签名称或域名即可在新标签页打开网站。卡片左下角可“移到其他分类”，右下角的返回图标会取消分类并把书签移回 Chrome 书签栏；垃圾桶图标会在确认后删除书签。卡片不显示完整网址，也没有单独的“打开网页”按钮。移动、重命名和删除会直接修改 Chrome 原有书签。页面在普通文件预览中无法访问 Chrome 书签，需要按上述方式加载为扩展。

左栏右上角的箭头可收起或展开待整理书签，并会记住上次状态。再次点击当前分类卡片可收起右侧详情。搜索框位于右侧顶部，可查找分类名称和书签名称、网址；分类卡片会显示包含匹配书签的文件夹。

分类内按收藏时间标记颜色：最新 5 条为绿色，其余较新的半段为黄色，最早的半段为红色。颜色跟随收藏时间，不受排序按钮影响。界面采用深色网格和像素风格字体。左上角标题使用 [Press Start 2P](https://github.com/google/fonts/tree/main/ofl/pressstart2p)，许可证与字体日志见 `PressStart2P-OFL.txt` 和 `PressStart2P-FONTLOG.txt`；其他英文使用 [Pixelify Sans](https://github.com/google/fonts/tree/main/ofl/pixelifysans)，许可证见 `PixelifySans-OFL.txt`；分类名称中的简体中文使用 [Fusion Pixel](https://github.com/TakWolf/fusion-pixel-font)，许可证与上游字体许可证见 `FusionPixel-licenses.txt`。字体均按 SIL Open Font License 1.1 提供。

## 许可证

代码以 [MIT License](LICENSE) 开源。随附字体不属于 MIT 授权范围，各自遵循其 SIL Open Font License 1.1（见上方对应的许可证文件）。
