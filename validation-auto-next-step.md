# Continue-doings v0.2.0 — 自动下一步检测验收补充

- 追加日期：2026-12-31（用户要求：在 Freehand 复现与发布前，先让悬停卡自动显示 7 天内会话最新回答的待进行任务）
- 对应规格：[auto-next-step spec](./openspec/specs/session-next-step-suggestions/spec.md)（实现后归档）
- 版本：`dsh-continue-doings@0.2.0`

## 本次调整的成功口径

> 对最近 7 天内使用过的每个顶层 SESSION，检查最新助手回答的最后段落；有明确下一步行动、等待依赖或需要用户决定的，自动显示在原生黑色悬停卡里；已显示完成或无需进一步动作、以及只有客套式可选帮助的，不显示。

## 验收清单

| # | 要求 | 证据 | 状态 |
|---|---|---|---|
| 1 | `Workbuddy付费插件市场设想` 的最后段落进入悬停卡 | 实机截图：[`assets/auto-next-step.png`](./assets/auto-next-step.png)。黑框标题“最新回答的下一步”+“自动”，主标题“下一步（接 WorkBuddy，需要时我继续）”，摘要含 MCP server 第一步、官方码表第二步和“共 4 步”；原生标题、时间和“空闲”状态保留（发布截图中本机用户路径已隐去） | 已验证 |
| 2 | 有下一步行动 / 等你确认 / 等待外部结果才显示 | 分类器单元测试覆盖 WorkBuddy 型标题+编号步骤、直接二选一提问、英文 `Next steps`；实机 WorkBuddy 命中 | 已验证（自动） |
| 3 | 已完成 / 无需进一步动作 / 客套式帮助不显示 | 单元测试覆盖“全部完成，无需进一步操作”“不需要你再操作”“没有下一步”“All done. No further action is needed.”“Let me know if you need anything else”“如果需要，我可以继续优化。随时告诉我。”“目前没有需要你确认的事情”“答案就是 42” | 已验证（自动） |
| 4 | 只扫描最近 7 天、顶层、当前回答 | Scanner 测试覆盖七天内/外、subagent、用户新消息后旧回答抑制、新回答到来恢复、无 `readSurface` 时 observe 回退；实机扫描到 WorkBuddy | 已验证（自动） |
| 5 | 自动提示只进悬停卡，不额外加行角标、不改手动 Continue-doings | 自动区块在 `sidebar.session.row.hover` 内独立渲染；客户端契约测试检查无新 leading/trailing 注册；扫描器只读会话日志、不调用 Continue-doings 存储写接口 | 已验证（代码+实机） |
| 6 | 自动提示刷新独立于手动状态版本 | HTTP 测试覆盖 `suggestionsRevision`；Scanner 测试覆盖回答变更→新增建议且只增派生版本、超出 7 天→消失、未变会话不重读 | 已验证（自动） |
| 7 | 不影响已有手动能力 | 36 项测试全部通过；插件重载后用户已点亮的“手动进行中”会话状态仍在（存储中两处 `inProgress: true` 保留，未被扫描器修改） | 已验证 |

## 实机证据

![WorkBuddy 会话悬停卡显示自动识别的下一步](assets/auto-next-step.png)

实机验证流程：插件重载到 0.2.0 → 等待后台首次扫描 → 将 DSH 窗口切回前台 → 悬停 `Workbuddy付费插件市场设想` 会话行。首轮扫描在重载后约 20 多秒内完成；之后每约 15 秒增量刷新，未变化会话使用缓存。

## 已知边界

- 检测是**确定性规则**（行动、等待、确认、决策信号 + 完成/无动作否定词 + 客套句剥离），不调用模型、不联网；语义特别含蓄或只用领域隐喻表达下一步的回答可能漏检，带行动词但并非真正待办的极端措辞可能误检。误检只影响悬停卡提示，不写入手动状态、不加行角标，下一次扫描会随新回答自动修正；用户也可以继续对话让新回答替代它。
- 只读当前会话 surface（被重写/压缩掉的旧回答不参与），不展示子代理与侧边会话；用户刚发出新消息、助手尚未回答时旧提示暂时隐藏。
- 自动提示是内存派生缓存，不持久化；插件重启后需重新扫描（首次可能数十秒）。完整桌面重启未实机执行（避免打断用户会话），首次扫描由插件重载实机验证。
- 本次只实机查看正向 `WorkBuddy` 悬停卡；负向情况由 36 项自动测试覆盖，未逐个在界面悬停确认。
- 深色、英文界面、减少动态效果未实机切换；沿用已有主题 token、hover-card token 与双语字典测试。

## 独立 fixture 闸门

`tests/fixtures.txt` 现为 12 条检查（新增 auto-next-step 分类器/扫描器测试）。阈值 90%（至少 11/12）。

```powershell
$env:PYTHONUTF8='1'; $env:PYTHONIOENCODING='utf-8'
python "$env:USERPROFILE\.dsh\skills\ai-dev-flow\scripts\fixture_gate.py" --file tests\fixtures.txt --threshold 0.9
```

结果见 [`acceptance.json`](./acceptance.json)。

## 验收问题

这次“自动下一步”调整是否通过？ **通过 / 改完再验 / 退回 P0**

建议：**通过**，然后按用户指示继续 Freehand 移植与两个项目的发布。
