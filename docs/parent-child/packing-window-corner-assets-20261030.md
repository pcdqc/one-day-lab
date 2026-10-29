# 收纳 B 素材清单与来源草稿

2026-10-30。用于用户选定的「窗边出发角」。通过内置 image_gen 独立生成场景、空环境、透明箱体和六件物件，再用本地 Pillow 矩形裁切、contain 缩放、90°旋转及格式压缩；无运行依赖或远程素材请求。来源/权利仍为内部草稿，未取得市场发布签收。

完整生成源、精确提示词、alpha16边界与母图裁切坐标、导出脚本和逐文件hash保留在 `artifacts/gamehouse-product-20261029/` 下的 `layer-prompts.json`、`prompts.json`、`export-packing-art.py` 和 `exported-v2/manifest.json`；母图和旧导出不进入运行包。图中文字均为真实UI文字，不烘焙进素材；背景没有可移动物件。

运行位置为 `miniprogram/src/subpackages/packing-box/assets/window-corner/`，仅以下16张图片，合计534,962B。包预算以本次实际构建为准。图片加载/失败不决定动作准入。命中、占地、旋转与扫掠仍来自packing模型。

| 文件 | 像素 | 字节 | SHA-256 |
|---|---|---:|---|
| background.jpg | 750×1206 | 85649 | `e20be4ed286c8b216bfa706bdbd85b2711df5fdd5353c79dd0cb5ee1581f7800` |
| mat.png | 256×256 | 157067 | `b9ff83d874039ce4a590dd2b5655c4b54d236ecc5180ca1d395d3c860df99e9a` |
| tube.png | 112×336 | 74806 | `0be644495bcb4ef64a1e4e520701307831a0d0d9da16e7ec509afc3b38ae292f` |
| box.png | 128×256 | 37912 | `08c36cc60db1e7a0bb7bbe4e14c156665243c4e0ee34f3dad4af65cc3e5055be` |
| book.png | 128×128 | 27117 | `4c39f2fcffeb5aee5a26158b651f1551c2d7b021e8071565ddab186381e3a4c1` |
| cup.png | 128×128 | 26714 | `306221064cd92c364da88b3a187a5d0682bbe7145050875dcf934d8fd2bdeaa0` |
| ball.png | 128×128 | 28186 | `bc383e2027d968e4101876ded968811aad049013177731d9f68458a48e3f233f` |
| tray-00.png | 48×48 | 4049 | `4f3bab9ac4395b21dbc9925bc3d4c587973230ceca5341e952e6ba30316104ce` |
| tray-01.png | 160×48 | 13158 | `361c839750167f76057bdd0ed410e15ec92e688958de6b579f5533a4b0e63883` |
| tray-02.png | 48×48 | 4529 | `5c7232bbe70247e0e8077ac88522f707fcbca97056410c5de8ad403df848ac2c` |
| tray-10.png | 48×128 | 10686 | `b9a543565194fd718db0fd74e77ecd416058fa3bff0292b037c874ced69628bd` |
| tray-11.png | 160×128 | 34486 | `0700160593826524619243cf0013746d8f0ed28424582c9dc90ad278f3205eb4` |
| tray-12.png | 48×128 | 10750 | `c97bbac8a92a06b802ef39a76a1dd1ee8386d80b584519e0beec86b4f0df5eee` |
| tray-20.png | 48×48 | 4107 | `121960b0ffb68b88a90fe40e055ee57804ee98bde703e651b7b30ffe1ba5c1ec` |
| tray-21.png | 160×48 | 11613 | `ced602465af1f0e133ff12c8f2ab891ec57c84fe820ee4bc27b03c9c6814cb51` |
| tray-22.png | 48×48 | 4133 | `52ce542a143f41d2cc594c4356c6900086554b07beaee37bc5470ba95c894fa9` |
