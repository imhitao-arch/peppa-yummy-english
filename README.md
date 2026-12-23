# Peppa Yummy English（小猪佩奇美食互动英语）

面向 **5 岁学龄前儿童** 的《小猪佩奇》美食主题互动英语学习网站，使用 **Vite + React + Tailwind CSS** 构建，目标为 **GitHub Pages** 纯静态部署。

## 分阶段交付进度

- [x] **Phase 1：素材抓取与结构化语料处理**（接入全部 **8 个官方美食专题与 Peppa Pig Tales 短剧**，含长合集食物词密度智能切片）
- [x] **Phase 2：儿童友好型 UI 框架与核心视听模块**（8 关美食冒险地图 + 主题筛选、多源播放器、A-B 单句复读、双语点读台词本、自然拼读单词卡、iPad Autoplay 首次点击解锁）
- [x] **Phase 3：趣味识字卡片 & AI 发音跟读打分**（可点读自然拼读拆分音节卡片、Web Speech API `en-GB` 实时识别、Levenshtein 编辑距离 + 关键词命中率评分、1~3 星正向鼓励 + 跳泥坑欢呼音效 + 家长陪伴打星降级模式）
- [ ] **Phase 4：佩奇烹饪小游戏 & TensorFlow.js 摄像头识物学英语**
- [ ] **Phase 5：成长打卡贴纸墙、Canvas 成就海报 & GitHub Pages 自动部署**

## 已接入的 8 个官方 YouTube 美食专题

| 关卡 | 地图节点 | 类型 | YouTube 链接 |
| :--- | :--- | :--- | :--- |
| 1 | 🍽️ 佩奇美食城 | 官方美食专题 | https://www.youtube.com/watch?v=7e1ZlxzmSmk |
| 2 | 🥞 佩奇的厨房 | 烘焙烹饪合集 | https://www.youtube.com/watch?v=XXuImwS7of8 |
| 3 | 🍓 甜甜水果岛 | 水果专题合集 | https://www.youtube.com/watch?v=rsCychQ46LE |
| 4 | 🥕 健康蔬菜园 | 蔬菜专题合集 | https://www.youtube.com/watch?v=uZuCRHGxXes |
| 5 | 🍎 爷爷的果园 | 果园健康合集 | https://www.youtube.com/watch?v=ofYExBLGoOY |
| 6 | 🍦 冰淇淋甜品屋 | 甜品专题合集 | https://www.youtube.com/watch?v=NXva1QeD1N8 |
| 7 | 🧺 蔬果寻宝草地 | Tales 衍生短剧 | https://www.youtube.com/watch?v=CxsueKlBoiQ |
| 8 | 🍕 佩奇披萨店 | Tales 衍生短剧 | https://www.youtube.com/watch?v=EF8tylW95Tw |

## 项目目录结构

```text
03-English/
├── scripts/
│   ├── requirements.txt           # Phase 1 Python 依赖
│   ├── episodes_sources.json      # 8 个官方美食专题与地图节点配置
│   └── prepare_data.py            # 字幕提取 + 长合集智能切片 + 规则/LLM 结构化
├── public/media/.gitkeep          # 可选本地降级 MP4 存放目录
├── src/
│   ├── data/episodes.json         # 已生成并通过校验的 8 关课程 JSON
│   ├── hooks/
│   │   ├── useYouTubePlayer.js    # YouTube IFrame API + 5s 超时降级 + A-B 复读
│   │   └── useSpeechRecognition.js# Web Speech API (en-GB) 语音识别 Hook
│   ├── utils/
│   │   ├── audioManager.js        # iPad Autoplay 解锁、en-GB 英音朗读、跳泥坑音效
│   │   ├── speechScoring.js       # Levenshtein + 关键词命中率 + 1~3星鼓励评分
│   │   └── progressStore.js       # LocalStorage 学习进度与发音星级持久化
│   ├── components/
│   │   ├── common/                # AudioUnlockOverlay / KidButton / TopNavBar
│   │   ├── map/FoodAdventureMap.jsx
│   │   ├── player/                # VideoStage / InteractiveTranscript / VocabPopoverModal / EpisodePlayerPage
│   │   └── learn/                 # FlashcardsView / PronunciationPractice / LearnHubPage
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
└── package.json / vite.config.js / tailwind.config.js
```

## 快速启动

### 1. 前端开发与构建

```bash
npm install
npm run dev      # 启动本地开发服务（支持手机/iPad 局域网访问）
npm run build    # 打包静态产物至 dist/
```

### 2. Python 字幕抓取与数据更新

```bash
# 离线示例模式（生成全部 8 关完整课程数据）
python3 scripts/prepare_data.py --use-sample --validate

# 抓取真实 YouTube 字幕（对长合集自动挑选食物词密度最高的精华片段）
python3 scripts/prepare_data.py --validate

# 可选：接入 Gemini API 自动生成中文翻译
GEMINI_API_KEY=你的密钥 python3 scripts/prepare_data.py --llm gemini --validate
```

> 也可在 `scripts/episodes_sources.json` 的任意剧集条目中添加 `clipStart` / `clipEnd`（秒）或修改 `maxSentences` 来手动指定合集片段。
