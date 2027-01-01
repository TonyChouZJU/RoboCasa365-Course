# RoboCasa365 中文交互课程

[开始学习](https://tonychouzju.github.io/RoboCasa365-Course/) · [任务库](https://tonychouzju.github.io/RoboCasa365-Course/#tasks) · [术语表](https://tonychouzju.github.io/RoboCasa365-Course/#terms)

这门非官方课程面向有机器学习基础、首次接触具身智能的读者。网页可以直接在浏览器中使用。课程里的 Python 实验需要在独立环境中运行。

## 学习路线

| 章节 | 动手练习 |
| --- | --- |
| [01 初识 RoboCasa365](https://tonychouzju.github.io/RoboCasa365-Course/#lesson/1) | 旋转厨房，暂停抓放过程，检查目标条件 |
| [02 仿真环境与任务](https://tonychouzju.github.io/RoboCasa365-Course/#lesson/4) | 比较布局与风格，拆分长任务，启动仿真 |
| [03 机器人运动与控制](https://tonychouzju.github.io/RoboCasa365-Course/#lesson/7) | 旋转局部坐标，计算齐次变换，换算控制周期 |
| [04 数据与模仿学习](https://tonychouzju.github.io/RoboCasa365-Course/#lesson/10) | 识别数据划分，读取 LeRobot 示范，检查行为克隆的局限 |
| [05 策略模型与训练](https://tonychouzju.github.io/RoboCasa365-Course/#lesson/13) | 比较加噪与插值，阅读多任务训练配方，复核论文表 4 |
| [06 评测与实践](https://tonychouzju.github.io/RoboCasa365-Course/#lesson/16) | 选择实验协议，计算成功率区间，设计并导出对照实验 |
| [07 MuJoCo 实战](https://tonychouzju.github.io/RoboCasa365-Course/#lesson/19) | 在 PickPlaceCounterToCabinet 采集、训练、闭环评测与回放 |

- [Python 环境和实验代码](practical/README.md) · [下载实验包](https://tonychouzju.github.io/RoboCasa365-Course/cabinet/cabinet-lab.zip) · [训练集与验证集](https://tonychouzju.github.io/RoboCasa365-Course/cabinet/samples.zip)
- 第 7 章使用官方任务类与 MuJoCo 3.3.1 生成实际轨迹。网页支持逐帧比较全部 50 对测试回合，导入本地实验导出的 .rcp 文件。机器人网格源自 [robosuite](public/cabinet/robosuite-LICENSE.txt)，网页使用精简几何。实验只衡量同一示范附近的起点变化。
- 按 Ctrl+K 或 ⌘K 搜索课程。当前浏览器的 localStorage 保存进度、收藏和笔记，可把笔记导出为 Markdown。
- 第 1 章的三维厨房由 Three.js 建模。机械臂使用简化的平面逆运动学，橙子跟随预设轨迹。画面用于解释概念，不运行 MuJoCo、真实策略或碰撞求解。WebGL 2 不可用时显示同一模型预渲染的抓取序列，视角固定。
- 公式由 KaTeX 生成。坐标实验采用右手系和列向量，数值按未舍入的角度计算，显示结果至多保留三位小数。
- 前六章训练与评测的示例命令依据官方文档编写。执行前请按上游仓库说明安装依赖，下载相应数据或可信的模型权重。

## 开发与检验

建议使用 Node.js 24 和 npm。

```sh
npm ci
npm run dev
```

在另一个终端运行测试。浏览器测试默认访问 http://127.0.0.1:5173/ 。可用 BASE 指定其他地址，使用已有 Chromium 时可将 CHROMIUM_PATH 设为其可执行文件路径。

```sh
npm test
npx playwright install chromium
npm run test:browser
npm run build
```

单元测试覆盖任务分组、公式解析、坐标变换和统计计算。浏览器测试覆盖交互、笔记持久化、搜索、页面宽度和 WebGL 降级路径。

## 维护与发布

- 课程正文和测验在 `src/course.ts`，交互实验在 `src/Labs.tsx`。三维模型、渲染和交互分别在 `src/kitchen.ts`、`src/renderer.ts` 和 `src/Scene.tsx`。
- `python scripts/registry.py` 从固定版本的官方 Python 文件中解析任务清单，生成 `src/tasks.json`。中文简译及分类在 `src/taskNames.json`。未提供的步数上限保留为空，任务名链接到相同版本的源码。
- 源码分支为 `main`。GitHub Pages 从 `gh-pages` 根目录发布。源码更新并推送后，运行 `npm run deploy` 可重新执行单元测试、构建并发布静态文件。Vite 使用相对资源路径和哈希路由，以支持项目子目录和深链接。

## 资料与许可

[项目主页](https://robocasa.ai/) · [论文](https://arxiv.org/abs/2603.04356) · [官方文档](https://robocasa.ai/docs/build/html/introduction/overview.html) · [任务与数据版本](https://github.com/robocasa/robocasa/tree/8471065f52d088a0070d310c0d6ed599d099089e)

课程按 RoboCasa v1.0.1 的任务定义与数据表组织。网页中的预训练数据总量采用项目主页的概数，各分组时长采用数据文档，实验对比采用论文相应表格的数值。官方后续更新可能改变数据或评测协议。

[RoboCasa 许可](public/RoboCasa-LICENSE.txt) · [第三方组件许可](public/third-party-licenses.txt)

## 更新第 7 章实验数据

在 practical 目录完成默认参数的全流程与 verify.py 检查后，回到仓库根目录，运行下列命令。只改实验源码时只需要重新打包下载文件。提交网页前要确认教学案例、统计数字与测试预期和本次结果一致。

```sh
node scripts/replay-assets.mjs practical/runs/cabinet/web
practical/.venv/bin/python scripts/package-lab.py practical/runs/cabinet
npm test
```
