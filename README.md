# ANYBODY CAN FIND LOVE (except you) — 8 关互动网页游戏

根据短片《ANYBODY CAN FIND LOVE (except you)》的风格制作的互动小游戏。英文为主，中文为注解。

## 怎么玩

双击 `index.html`，用 Chrome / Edge 打开即可（手机浏览器也能玩，竖屏）。
`css/` 和 `js/` 两个文件夹要一直跟 `index.html` 放在一起。

- 右上角 `♪ ON/OFF`：开关声音（全部是代码合成的，没有外部音频文件）
- 右上角 `MENU`：回到标题页
- `index.html#lv=6`：直接跳到第 6 关（1–8 任选）

## 8 个关卡

| # | 关卡 | 目标 | 完美（+2 分）的条件 |
|---|------|------|----------------------|
| 1 | TUNE IN 调频 | 拖动红色频段，让心跳波形和黑色频段重合，再点 LOCK IN；没对上就点会失败 | 15 秒内锁定 |
| 2 | UNDER THE HEART 爱心之下 | 挪开爱心看到藏着的内容，在黑手抓到 “love.” 之前把 `except you` 输进去；输错或超时失败 | 黑手进度不到 50% 时输对 |
| 3 | WHO FOUND LOVE 谁找到了爱 | 勾选前四个并确认；把自己也勾上会失败 | 把鸽子的爱心拖到 “you” 那一栏 |
| 4 | LIGHTS OF LOVE 爱心点灯 | 9×9 点灯：点一颗，它和上下左右一起翻转；10 步内全部点亮 | 用最少步数（PAR）完成，且不用提示 |
| 5 | PULL A SMILE 拉出微笑 | 15 秒内按住并反复向下滑，把哭脸拉成笑脸 | 剩余至少 6 秒时完成 |
| 6 | THE WATCHING EYE 凝视之眼 | 眼睛只盯着一个聊天框，找到它并把它的 4 位数字输进去；可以错一次，错两次失败 | 一次就输对 |
| 7 | WHO LOVES YOU 谁爱你 | 给认为爱你的人发消息，只有妈妈和自己会显示绿色的 Read | 妈妈和自己都是绿色已读，且没有发给其他人 |
| 8 | THE FREQUENCY 频段 | 把数字（初始 0000）拖到第 6 关的那个数字：对了变红，其余是蓝；点 PLAY 后把听到的句子输进去；可以错一次 | 一次就输对 |

第 4 关的 `HINT` 会点亮一颗该点的爱心，但用了提示这一关最多 1 分。`RESTART` 只重置棋盘，不扣步数。

## 计分与结局

每关：失败 0 分，通过 1 分，完美 2 分。一局 8 关满分 16 分，结局由**本局总分**决定：

| 总分 | 结局 | 成就 |
|------|------|------|
| 0–3 | NO SIGNAL 无信号 | Please click "OK" to stay alone. |
| 4–7 | SWIPED LEFT 被左滑 | 0 matches found near you. |
| 8–11 | HEART NOT FOUND 找不到心 | heart not found. …but something is still beating. |
| 12–15 | ONE MATCH 一个匹配 | 1 match found near you: you. |
| 16 | LOVE.EXE IS RUNNING 爱已启动 | You also deserve to be loved. |

- 过关/失败后的 `RETRY 重试` 会重开这一关，本局这一关的分数以最后一次为准。
- `LEVELS 关卡` 里可以单独重玩任意一关，只记录历史最高分；结局页的 “NEW RUN” 会清空本局分数重新开始。
- 进度保存在浏览器的 localStorage 里；在 LEVELS 页面底部点两次 `reset all save data` 可以清除。

## 文件

```
index.html      页面骨架
css/style.css   所有样式（舞台固定 360×640，再整体缩放适配屏幕）
js/audio.js     WebAudio 合成音效、背景音、朗读
js/core.js      存档、缩放、对话框、关卡运行框架
js/levels.js    8 个关卡
js/ending.js    5 个结局
```
