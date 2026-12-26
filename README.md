# 小满食记

一款给个人和家庭用的离线饮食日记。吃之前试着搭一餐，看看个人忌口和常用药提醒。吃完按实际份量记录，查看食物搭配、三大营养素和训练日目标。

**[下载电脑单文件版](https://github.com/sunzhe12/meal/raw/refs/heads/main/release/小满食记.html)** · **[下载 Android 体验包](https://github.com/sunzhe12/meal/raw/refs/heads/main/release/小满食记.apk)** · [两分钟上手](docs/MEAL_GUIDE.md) · [产品设计](docs/PERSONAL.md) · [校验值](release/小满食记-SHA256.txt)

<p>
  <img width="30%" src="docs/preview/meal-home.png" alt="每日餐盘首页">
  <img width="30%" src="docs/preview/meal-alerts.png" alt="试搭时的两种提醒">
  <img width="30%" src="docs/preview/meal-balance.png" alt="全天营养估算和食物重量占比">
</p>

## 先试试，再记到自己的日记里

电脑上把 HTML 下载到本地，用近期 Chrome 或 Edge 打开。安卓体验包使用演示签名，无需网络权限，建议使用近期系统 WebView。两端日记各自保存在本机。

1. **吃前查**。在示例日记中点“花生＋西柚汁”，查看个人忌口和药食提醒。退出试查，已记的摄入量保持不变。
2. **今日餐盘**。点午餐，修改米饭克数，观察本餐估算和全天预计变化。食物重量占比与碳水、蛋白质、脂肪的供能比各自展示。
3. **个人日记**。点右上角切换到空白日记。可以只记饮食，也可以在“我的”里选择忌口、常用药和训练日蛋白质目标。

[电脑预览](docs/preview/meal-desktop.png) · [午餐分析](docs/preview/meal-analysis.png) · [药品规则资料](docs/SOURCES.md)

## 开发调研 · 拍照记餐和中式家常菜

[调研报告](research/README.md)对照了公开识别模型、Android 示例和饮食记录项目，逐项检查了 [30 个常见餐品的标签覆盖](research/coverage.csv)。

可以单独[下载家常菜分餐试算页](https://github.com/sunzhe12/meal/raw/refs/heads/main/research/kitchen.html)，用浏览器打开。调整 8 道菜的食材、油量和个人份额，查看配米饭后的热量变化。试算页与日记独立，未加入相机或识别模型。

## 使用边界

内置 52 种食物，基础营养值取自 [USDA FoodData Central SR Legacy](https://fdc.nal.usda.gov/download-datasets/)。碗、杯等常用份量为估算。食物类别只记录有无，不能说明营养一定充足。当前版本手动选食物和份量，不采集照片。

可选的提醒覆盖 27 项制剂、5 类饮食与部分配对规则。未命中不代表安全，不能排除过敏原、混合配方和其他用药风险。药品规则未经临床审校，不能据此自行停药、换药或改量。日记未单独加密，卸载应用、清空存储或移动 HTML 文件可能导致记录丢失或无法读取。

## 本地开发

克隆本仓库即可独立运行。`meal/` 包含界面和营养计算，`web/` 保留共用的药品数据、规则引擎与 [Lucide 许可](web/icons/LUCIDE-LICENSE.txt)。运行应用无需安装 Node、SDK 或配置密钥。

| 任务 | 命令与条件 |
| --- | --- |
| 构建单文件 | Python 3.10+ 执行 `python meal/bundle.py` |
| 构建安卓包 | Windows 配置 `JAVA_HOME` 指向 JDK 17，`ANDROID_HOME` 指向含平台 35 和 Build Tools 35.0.0 的 Android SDK，执行 `python android/build.py`。加 `--smoke` 仅试编译、验证签名、权限及资源，不覆盖现有 APK |
| 规则测试 | Node.js 22 或更新版本执行 `node --test tests/engine.cjs tests/meal.cjs` |
| 断网交互测试 | 本机安装 Chrome 和测试依赖 `npm install --no-save --package-lock=false playwright jszip`，执行 `node tests/meal-ui.cjs` |
| 生成体验压缩包 | HTML 和 APK 一致时执行 `python meal/package_demo.py`，输出到 `release/` |

签名密钥只保留在开发机临时目录，请勿将其用于正式分发。测试含 Chrome 模拟 APK 页面加载，Android 实机验证仍待进行。更多复现说明见[开发说明](docs/PERSONAL.md#复现与验证)。
