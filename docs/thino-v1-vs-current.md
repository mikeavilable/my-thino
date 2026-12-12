# Obsidian Memos v1 与当前 Thino 调研

核对日期：2026-10-17（Asia/Hong_Kong）。

本文件用于决定新首页插件是否复用旧版源码。当前阶段只调查和整理需求，没有建立插件工程、安装插件或修改用户的笔记库。

## 比较基准与证据边界

- 用户所说的“Thino 1.0”在这里按旧的开源 1.x 系列理解。官方保留的 `v1` 分支自称 **Obsidian Memos 1.9.7**，不是字面意义的 1.0.0。[v1 manifest](https://github.com/Quorafind/Obsidian-Thino/blob/v1/manifest.json)
- `1.9.7` Release 对应提交 `2c8121f`；`v1` 分支当前最近提交为 `f126db5`，日期为 2024-03-12。因此，“1.9.7 发布包”与“保留分支的源码快照”要分别对待；以后复用代码应固定到审核过的提交。[1.9.7 Release](https://github.com/Quorafind/Obsidian-Thino/releases/tag/1.9.7)、[v1 历史](https://github.com/Quorafind/Obsidian-Thino/commits/v1/)
- 当前官方 latest Release 和 main 的 manifest 均指向 **3.2.2**。[当前 Release](https://github.com/Quorafind/Obsidian-Thino/releases/latest)、[当前 manifest](https://github.com/Quorafind/Obsidian-Thino/blob/main/manifest.json)
- 旧版依据公开源码与文档核对；新版依据官方 README、文档及公开变更日志核对。新版完整实现闭源，无法做完整源码差异审计。本次也没有进行运行、性能或数据迁移测试。
- 部分功能文档仍以 2.x 为背景，可能落后于 3.x。下文区分累计能力与已明确记载的版本变化，不把旧文档中的付费边界当成当前所有版本的精确功能矩阵。

## 已确认的差别

| 方面 | 开源 v1 源码 | 当前 Thino 的公开能力与演进 | 对新插件的影响 |
|---|---|---|---|
| 授权 | MIT，可以按许可使用、修改和分发，需保留声明 | 2.0.0 起闭源，现为专有许可 | 可以复用 v1；后续闭源实现不在这份授权内 |
| 基础随手记 | 已有记录列表、标签、检索式、热力图、图片分享、编辑、删除和日记定位 | 继续发展同类功能 | 基础捕获与回看可参考 v1，不需要把旧版视为只有一个输入框 |
| 存储与来源 | 以日记里的带时间戳列表项为主；有 Daily/Periodic 配置及 Dataview 取其他笔记 memos 的实验选项 | 已有单文件、独立笔记、Canvas 等来源；3.0.1 又加入内置 JOURNAL 模式 | 要先决定新插件的数据模型，不能直接假设旧版等价于新版多来源 |
| 编辑体验 | React 界面，源码通过 textarea 和按钮选择器操作录入流程 | 官方说明 2.1.0 起使用 Obsidian 提供的所见即所得编辑器 | 直接复用旧界面不能自然得到新版编辑体验 |
| 视图 | 以随手记列表、侧栏和每日记录查看为中心 | 多布局，文档还列出聊天、表格、日历、动态等视图；3.1.0 重写多处原生界面 | 首页布局需要围绕新目标设计；不把追平所有视图作为当前需求 |
| 命令与快捷操作 | 已注册打开、聚焦输入、保存、搜索、切换任务/列表等命令 | 命令继续存在；另有 URI、本地 HTTP API 等接入入口，部分需 Pro | 基础快捷键不是新版独有；QuickAdd 式可配置动作仍需单独设计 |
| 手机端 | 有移动端编辑器位置、浮动入口、分享保存等设置 | 持续修复手机编辑、布局和系统交互问题 | 旧版已有适配起点，但不代表现在的手机体验已经合格 |
| 回顾与复习 | 有每日 memos 查看；本轮没有确认与新版等价的 FSRS 功能 | 文档有每日/随机回顾；3.0.1 日志记载 FSRS 升级和查询范围过滤 | 新版复习主要以 thinos 为对象，不能直接等同于整篇知识笔记的总览 |
| 技术与维护 | React 17、TypeScript 4.5、Vite 3；依赖配置含 Obsidian 0.16.3 | 当前最低 Obsidian 版本为 1.12.2；后续有大量兼容性与构建维护 | 复用前需要实际验证构建和 API，不能仅按版本号估算工作量 |

授权依据：[v1 MIT](https://github.com/Quorafind/Obsidian-Thino/blob/v1/LICENSE)、[当前许可](https://github.com/Quorafind/Obsidian-Thino/blob/main/LICENSE)。基础功能依据：[v1 README](https://github.com/Quorafind/Obsidian-Thino/blob/v1/README.md)。

存储依据：[v1 设置源码](https://github.com/Quorafind/Obsidian-Thino/blob/v1/src/setting.ts)、[多来源文档](https://thino.pkmer.net/en/thino/02_thino-advanced/thino-multi-souce/)、[3.x 变更日志的 3.0.1 条目](https://github.com/Quorafind/Obsidian-Thino/blob/main/CHANGELOG.md)。3.0.1 的 JOURNAL 支持日、周、月、年，并内置周期笔记实现；旧 DAILY 被标为 Deprecated。

编辑和命令依据：[v1 入口源码](https://github.com/Quorafind/Obsidian-Thino/blob/v1/src/index.ts)、[编辑器文档](https://thino.pkmer.net/en/thino/01_thino-basic/thino-editor/)、[命令文档](https://thino.pkmer.net/en/thino/01_thino-basic/thino-commands/)、[URI 文档](https://thino.pkmer.net/en/thino/02_thino-advanced/thino-uri/)。

界面与维护依据：[当前 README](https://github.com/Quorafind/Obsidian-Thino/blob/main/README.md)、[多布局文档](https://thino.pkmer.net/en/thino/01_thino-basic/thino-multi-layout/)、[v1 package.json](https://github.com/Quorafind/Obsidian-Thino/blob/v1/package.json)。

回顾依据：[回顾文档](https://thino.pkmer.net/en/thino/01_thino-basic/thino-review/)、[公开变更日志](https://github.com/Quorafind/Obsidian-Thino/blob/main/CHANGELOG.md)。此外，新版已有 AI/语义搜索和 Web 相关能力；它们没有被列入本项目当前需求。日志曾说明本地向量引擎被暂时移除，因此不能笼统宣称所有早期 AI 实现仍可用。

## 需要特别注意的技术问题

1. **v1 可以从非日记读取 memos，但仍不等于读取整篇知识笔记。** `FetchMemosFromNote`、`FetchMemosMark` 是实验选项，后者接受 Dataview 查询；实际匹配和提取应继续核对解析代码。用户的新想法关注文档本身以及归类后的知识全貌，需要另定义文件集合和状态。
2. **文件来源的兼容性要按模式评估。** 现代单文件、独立文件和 Canvas 模式会使用 `id`、`createdAt` 等元数据；这些格式不能假定会被旧版日记解析器正确处理。[多来源格式](https://thino.pkmer.net/en/thino/02_thino-advanced/thino-multi-souce/)
3. **旧版结构需要整理。** 已查看的入口和视图源码存在直接查询界面元素、导出的全局配置及修改后重新获取 memos 的流程。它们可供理解原有行为，但新首页若逐渐加入其他模块，建议将文件读写、索引、命令和界面分开。这是工程判断，不是本轮已经实施的改动。[v1 视图源码](https://github.com/Quorafind/Obsidian-Thino/blob/v1/src/memos.ts)、[memo 服务](https://github.com/Quorafind/Obsidian-Thino/blob/v1/src/services/memoService.ts)
4. **不以缺少文档证明功能不存在。** 对 v1 的 FSRS、完整外部 API、某些复杂视图等，本轮未确认等价实现；需要时再进行范围更完整的源码核查。

## 当前选型判断（待决定）

基于 v1 开发，可以复用成熟的基础随手记思路及部分代码，但不会自动获得后续 Thino 的存储、编辑和复习系统。对于“电脑与手机上的日常首页”这一独立产品，较合适的评估方式是：先确定第一版数据与操作流程，再挑选可复用的 v1 模块；是否采用整仓分叉，仍未决定。

后续如进入技术验证，优先检查：固定源码提交的可构建性、当前桌面/手机 API 兼容性、日记写入与多行编辑的正确性、重命名/移动/删除后的索引更新。此前不承诺迁移兼容或性能收益。
