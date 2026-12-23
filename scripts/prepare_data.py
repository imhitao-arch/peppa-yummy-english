#!/usr/bin/env python3
"""Peppa Yummy English - Phase 1 自动化字幕提取与教学结构化脚本.

功能：
1. 从 YouTube URL / ID 提取英文字幕（优先 youtube-transcript-api，备选 yt-dlp + VTT 解析）。
2. 针对长合集（如 Peppa's Best Bites、Cooking & Baking 等），支持 clipStart/clipEnd 指定的区间，
   或自动滑动窗口挑选“食物核心词密度最高”的精华片段（默认 10 句），更适合 5 岁儿童专注精听。
3. 通过内置食物/水果/蔬菜/甜品/烹饪动词规则引擎或可选大模型 API（Gemini / OpenAI）
   抽取自然拼读词汇卡片与听音选图测验题。
4. 输出结构化 JSON 至 src/data/episodes.json，并支持 Schema 校验。

使用示例：
  # 离线示例模式（无需网络与 API Key，快速生成 8 关完整可玩数据）
  python3 scripts/prepare_data.py --use-sample --validate

  # 抓取真实 YouTube 字幕（需要可访问 YouTube 的网络环境）
  python3 scripts/prepare_data.py --validate

  # 抓取真实字幕并使用 Gemini API 增强中文翻译
  GEMINI_API_KEY=xxx python3 scripts/prepare_data.py --llm gemini --validate
"""

from __future__ import annotations

import argparse
import datetime
import json
import os
import random
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_INPUT = ROOT_DIR / "scripts" / "episodes_sources.json"
DEFAULT_OUTPUT = ROOT_DIR / "src" / "data" / "episodes.json"


# ---------------------------------------------------------------------------
# 核心食物/水果/蔬菜/甜品/烹饪动词规则词典（支持自然拼读与 AI 识物 COCO 映射）
# ---------------------------------------------------------------------------
FOOD_LEXICON: Dict[str, Dict[str, Any]] = {
    "pancake": {
        "word": "pancake",
        "phonics": "pan-cake",
        "phonetic": "/ˈpænkeɪk/",
        "meaningZh": "煎饼",
        "category": "food",
        "emoji": "🥞",
        "cocoClass": "cake",
        "variants": ["pancake", "pancakes"],
    },
    "flour": {
        "word": "flour",
        "phonics": "fl-our",
        "phonetic": "/ˈflaʊə/",
        "meaningZh": "面粉",
        "category": "ingredient",
        "emoji": "🌾",
        "cocoClass": "bowl",
        "variants": ["flour"],
    },
    "egg": {
        "word": "egg",
        "phonics": "e-gg",
        "phonetic": "/eɡ/",
        "meaningZh": "鸡蛋",
        "category": "food",
        "emoji": "🥚",
        "cocoClass": "bowl",
        "variants": ["egg", "eggs"],
    },
    "milk": {
        "word": "milk",
        "phonics": "m-i-lk",
        "phonetic": "/mɪlk/",
        "meaningZh": "牛奶",
        "category": "drink",
        "emoji": "🥛",
        "cocoClass": "cup",
        "variants": ["milk"],
    },
    "bowl": {
        "word": "bowl",
        "phonics": "b-owl",
        "phonetic": "/bəʊl/",
        "meaningZh": "大碗",
        "category": "kitchen",
        "emoji": "🥣",
        "cocoClass": "bowl",
        "variants": ["bowl", "bowls"],
    },
    "kitchen": {
        "word": "kitchen",
        "phonics": "kit-chen",
        "phonetic": "/ˈkɪtʃɪn/",
        "meaningZh": "厨房",
        "category": "kitchen",
        "emoji": "👩‍🍳",
        "cocoClass": "oven",
        "variants": ["kitchen"],
    },
    "mix": {
        "word": "mix",
        "phonics": "m-i-x",
        "phonetic": "/mɪks/",
        "meaningZh": "搅拌",
        "category": "verb",
        "emoji": "🥄",
        "cocoClass": "spoon",
        "variants": ["mix", "mixes", "mixing", "mixed"],
    },
    "flip": {
        "word": "flip",
        "phonics": "fl-i-p",
        "phonetic": "/flɪp/",
        "meaningZh": "翻面/甩饼",
        "category": "verb",
        "emoji": "🍳",
        "cocoClass": "bowl",
        "variants": ["flip", "flips", "flipping", "flipped"],
    },
    "lemon": {
        "word": "lemon",
        "phonics": "lem-on",
        "phonetic": "/ˈlemən/",
        "meaningZh": "柠檬",
        "category": "fruit",
        "emoji": "🍋",
        "cocoClass": "orange",
        "variants": ["lemon", "lemons"],
    },
    "sugar": {
        "word": "sugar",
        "phonics": "su-gar",
        "phonetic": "/ˈʃʊɡə/",
        "meaningZh": "糖",
        "category": "ingredient",
        "emoji": "🍬",
        "cocoClass": "cup",
        "variants": ["sugar"],
    },
    "fruit": {
        "word": "fruit",
        "phonics": "fr-uit",
        "phonetic": "/fruːt/",
        "meaningZh": "水果",
        "category": "fruit",
        "emoji": "🍓",
        "cocoClass": "apple",
        "variants": ["fruit", "fruits", "fruity"],
    },
    "strawberry": {
        "word": "strawberry",
        "phonics": "straw-ber-ry",
        "phonetic": "/ˈstrɔːbəri/",
        "meaningZh": "草莓",
        "category": "fruit",
        "emoji": "🍓",
        "cocoClass": "apple",
        "variants": ["strawberry", "strawberries"],
    },
    "blackberry": {
        "word": "blackberry",
        "phonics": "black-ber-ry",
        "phonetic": "/ˈblækbəri/",
        "meaningZh": "黑莓",
        "category": "fruit",
        "emoji": "🫐",
        "cocoClass": "apple",
        "variants": ["blackberry", "blackberries"],
    },
    "watermelon": {
        "word": "watermelon",
        "phonics": "wa-ter-mel-on",
        "phonetic": "/ˈwɔːtəmelən/",
        "meaningZh": "西瓜",
        "category": "fruit",
        "emoji": "🍉",
        "cocoClass": "apple",
        "variants": ["watermelon", "watermelons"],
    },
    "cherry": {
        "word": "cherry",
        "phonics": "cher-ry",
        "phonetic": "/ˈtʃeri/",
        "meaningZh": "樱桃",
        "category": "fruit",
        "emoji": "🍒",
        "cocoClass": "apple",
        "variants": ["cherry", "cherries"],
    },
    "apple": {
        "word": "apple",
        "phonics": "ap-ple",
        "phonetic": "/ˈæpəl/",
        "meaningZh": "苹果",
        "category": "fruit",
        "emoji": "🍎",
        "cocoClass": "apple",
        "variants": ["apple", "apples"],
    },
    "banana": {
        "word": "banana",
        "phonics": "ba-na-na",
        "phonetic": "/bəˈnɑːnə/",
        "meaningZh": "香蕉",
        "category": "fruit",
        "emoji": "🍌",
        "cocoClass": "banana",
        "variants": ["banana", "bananas"],
    },
    "orange": {
        "word": "orange",
        "phonics": "or-ange",
        "phonetic": "/ˈɒrɪndʒ/",
        "meaningZh": "橙子",
        "category": "fruit",
        "emoji": "🍊",
        "cocoClass": "orange",
        "variants": ["orange", "oranges"],
    },
    "grape": {
        "word": "grape",
        "phonics": "gr-ape",
        "phonetic": "/ɡreɪp/",
        "meaningZh": "葡萄",
        "category": "fruit",
        "emoji": "🍇",
        "cocoClass": "apple",
        "variants": ["grape", "grapes"],
    },
    "pear": {
        "word": "pear",
        "phonics": "p-ear",
        "phonetic": "/peə/",
        "meaningZh": "梨子",
        "category": "fruit",
        "emoji": "🍐",
        "cocoClass": "apple",
        "variants": ["pear", "pears"],
    },
    "smoothie": {
        "word": "smoothie",
        "phonics": "smoo-thie",
        "phonetic": "/ˈsmuːði/",
        "meaningZh": "水果奶昔",
        "category": "drink",
        "emoji": "🥤",
        "cocoClass": "cup",
        "variants": ["smoothie", "smoothies"],
    },
    "vegetable": {
        "word": "vegetable",
        "phonics": "veg-e-ta-ble",
        "phonetic": "/ˈvedʒtəbəl/",
        "meaningZh": "蔬菜",
        "category": "vegetable",
        "emoji": "🥦",
        "cocoClass": "broccoli",
        "variants": ["vegetable", "vegetables", "veggie", "veggies"],
    },
    "carrot": {
        "word": "carrot",
        "phonics": "car-rot",
        "phonetic": "/ˈkærət/",
        "meaningZh": "胡萝卜",
        "category": "vegetable",
        "emoji": "🥕",
        "cocoClass": "carrot",
        "variants": ["carrot", "carrots"],
    },
    "broccoli": {
        "word": "broccoli",
        "phonics": "broc-co-li",
        "phonetic": "/ˈbrɒkəli/",
        "meaningZh": "西兰花",
        "category": "vegetable",
        "emoji": "🥦",
        "cocoClass": "broccoli",
        "variants": ["broccoli"],
    },
    "pea": {
        "word": "pea",
        "phonics": "p-ea",
        "phonetic": "/piː/",
        "meaningZh": "青豆/豌豆",
        "category": "vegetable",
        "emoji": "🫛",
        "cocoClass": "broccoli",
        "variants": ["pea", "peas"],
    },
    "cucumber": {
        "word": "cucumber",
        "phonics": "cu-cum-ber",
        "phonetic": "/ˈkjuːkʌmbə/",
        "meaningZh": "黄瓜",
        "category": "vegetable",
        "emoji": "🥒",
        "cocoClass": "carrot",
        "variants": ["cucumber", "cucumbers"],
    },
    "potato": {
        "word": "potato",
        "phonics": "po-ta-to",
        "phonetic": "/pəˈteɪtəʊ/",
        "meaningZh": "土豆",
        "category": "vegetable",
        "emoji": "🥔",
        "cocoClass": "apple",
        "variants": ["potato", "potatoes"],
    },
    "corn": {
        "word": "corn",
        "phonics": "c-orn",
        "phonetic": "/kɔːn/",
        "meaningZh": "玉米",
        "category": "vegetable",
        "emoji": "🌽",
        "cocoClass": "banana",
        "variants": ["corn"],
    },
    "lettuce": {
        "word": "lettuce",
        "phonics": "let-tuce",
        "phonetic": "/ˈletɪs/",
        "meaningZh": "生菜",
        "category": "vegetable",
        "emoji": "🥬",
        "cocoClass": "broccoli",
        "variants": ["lettuce"],
    },
    "tomato": {
        "word": "tomato",
        "phonics": "to-ma-to",
        "phonetic": "/təˈmɑːtəʊ/",
        "meaningZh": "西红柿",
        "category": "vegetable",
        "emoji": "🍅",
        "cocoClass": "apple",
        "variants": ["tomato", "tomatoes"],
    },
    "mushroom": {
        "word": "mushroom",
        "phonics": "mush-room",
        "phonetic": "/ˈmʌʃrʊm/",
        "meaningZh": "蘑菇",
        "category": "vegetable",
        "emoji": "🍄",
        "cocoClass": "broccoli",
        "variants": ["mushroom", "mushrooms"],
    },
    "ice cream": {
        "word": "ice cream",
        "phonics": "ice-cream",
        "phonetic": "/ˈaɪs kriːm/",
        "meaningZh": "冰淇淋",
        "category": "food",
        "emoji": "🍦",
        "cocoClass": "cake",
        "variants": ["ice cream", "ice creams", "icecream"],
    },
    "popsicle": {
        "word": "popsicle",
        "phonics": "pop-si-cle",
        "phonetic": "/ˈpɒpsɪkəl/",
        "meaningZh": "水果冰棒",
        "category": "food",
        "emoji": "🍭",
        "cocoClass": "cake",
        "variants": ["popsicle", "popsicles"],
    },
    "scoop": {
        "word": "scoop",
        "phonics": "sc-oop",
        "phonetic": "/skuːp/",
        "meaningZh": "一勺/冰淇淋球",
        "category": "kitchen",
        "emoji": "🍨",
        "cocoClass": "spoon",
        "variants": ["scoop", "scoops"],
    },
    "cone": {
        "word": "cone",
        "phonics": "c-one",
        "phonetic": "/kəʊn/",
        "meaningZh": "甜筒",
        "category": "food",
        "emoji": "🧇",
        "cocoClass": "cake",
        "variants": ["cone", "cones"],
    },
    "sprinkle": {
        "word": "sprinkle",
        "phonics": "sprin-kle",
        "phonetic": "/ˈsprɪŋkəl/",
        "meaningZh": "撒一撒",
        "category": "verb",
        "emoji": "✨",
        "cocoClass": "cake",
        "variants": ["sprinkle", "sprinkles", "sprinkling"],
    },
    "cold": {
        "word": "cold",
        "phonics": "c-old",
        "phonetic": "/kəʊld/",
        "meaningZh": "冰凉的",
        "category": "adjective",
        "emoji": "❄️",
        "cocoClass": "cup",
        "variants": ["cold"],
    },
    "garden": {
        "word": "garden",
        "phonics": "gar-den",
        "phonetic": "/ˈɡɑːdən/",
        "meaningZh": "花园/菜园",
        "category": "activity",
        "emoji": "🌻",
        "cocoClass": "potted plant",
        "variants": ["garden", "gardens"],
    },
    "seed": {
        "word": "seed",
        "phonics": "s-eed",
        "phonetic": "/siːd/",
        "meaningZh": "种子",
        "category": "ingredient",
        "emoji": "🌱",
        "cocoClass": "potted plant",
        "variants": ["seed", "seeds"],
    },
    "grow": {
        "word": "grow",
        "phonics": "gr-ow",
        "phonetic": "/ɡrəʊ/",
        "meaningZh": "长大/种植",
        "category": "verb",
        "emoji": "🌿",
        "cocoClass": "potted plant",
        "variants": ["grow", "grows", "growing", "grew"],
    },
    "crunchy": {
        "word": "crunchy",
        "phonics": "crun-chy",
        "phonetic": "/ˈkrʌntʃi/",
        "meaningZh": "脆脆的",
        "category": "adjective",
        "emoji": "😋",
        "cocoClass": "carrot",
        "variants": ["crunchy", "crunch"],
    },
    "hunt": {
        "word": "hunt",
        "phonics": "h-u-nt",
        "phonetic": "/hʌnt/",
        "meaningZh": "寻宝/找一找",
        "category": "activity",
        "emoji": "🔍",
        "cocoClass": "apple",
        "variants": ["hunt", "hunting"],
    },
    "sauce": {
        "word": "sauce",
        "phonics": "s-au-ce",
        "phonetic": "/sɔːs/",
        "meaningZh": "酱汁",
        "category": "ingredient",
        "emoji": "🫙",
        "cocoClass": "bowl",
        "variants": ["sauce"],
    },
    "slice": {
        "word": "slice",
        "phonics": "sl-ice",
        "phonetic": "/slaɪs/",
        "meaningZh": "切片/一块",
        "category": "verb",
        "emoji": "🔪",
        "cocoClass": "pizza",
        "variants": ["slice", "slices", "slicing", "sliced"],
    },
    "basket": {
        "word": "basket",
        "phonics": "bas-ket",
        "phonetic": "/ˈbɑːskɪt/",
        "meaningZh": "果篮/野餐篮",
        "category": "kitchen",
        "emoji": "🧺",
        "cocoClass": "bowl",
        "variants": ["basket", "baskets"],
    },
    "pick": {
        "word": "pick",
        "phonics": "p-i-ck",
        "phonetic": "/pɪk/",
        "meaningZh": "采摘",
        "category": "verb",
        "emoji": "🤲",
        "cocoClass": "apple",
        "variants": ["pick", "picks", "picking", "picked"],
    },
    "wash": {
        "word": "wash",
        "phonics": "w-a-sh",
        "phonetic": "/wɒʃ/",
        "meaningZh": "洗一洗",
        "category": "verb",
        "emoji": "💧",
        "cocoClass": "cup",
        "variants": ["wash", "washes", "washing", "washed"],
    },
    "bread": {
        "word": "bread",
        "phonics": "br-ead",
        "phonetic": "/bred/",
        "meaningZh": "面包",
        "category": "food",
        "emoji": "🍞",
        "cocoClass": "sandwich",
        "variants": ["bread"],
    },
    "cheese": {
        "word": "cheese",
        "phonics": "ch-ee-se",
        "phonetic": "/tʃiːz/",
        "meaningZh": "奶酪/芝士",
        "category": "food",
        "emoji": "🧀",
        "cocoClass": "sandwich",
        "variants": ["cheese"],
    },
    "sandwich": {
        "word": "sandwich",
        "phonics": "sand-wich",
        "phonetic": "/ˈsænwɪdʒ/",
        "meaningZh": "三明治",
        "category": "food",
        "emoji": "🥪",
        "cocoClass": "sandwich",
        "variants": ["sandwich", "sandwiches"],
    },
    "cake": {
        "word": "cake",
        "phonics": "c-a-ke",
        "phonetic": "/keɪk/",
        "meaningZh": "蛋糕",
        "category": "food",
        "emoji": "🍰",
        "cocoClass": "cake",
        "variants": ["cake", "cakes"],
    },
    "chocolate": {
        "word": "chocolate",
        "phonics": "choc-o-late",
        "phonetic": "/ˈtʃɒklət/",
        "meaningZh": "巧克力",
        "category": "food",
        "emoji": "🍫",
        "cocoClass": "cake",
        "variants": ["chocolate"],
    },
    "juice": {
        "word": "juice",
        "phonics": "j-ui-ce",
        "phonetic": "/dʒuːs/",
        "meaningZh": "果汁",
        "category": "drink",
        "emoji": "🧃",
        "cocoClass": "cup",
        "variants": ["juice"],
    },
    "picnic": {
        "word": "picnic",
        "phonics": "pic-nic",
        "phonetic": "/ˈpɪknɪk/",
        "meaningZh": "野餐",
        "category": "activity",
        "emoji": "🧺",
        "cocoClass": "sandwich",
        "variants": ["picnic", "picnics"],
    },
    "share": {
        "word": "share",
        "phonics": "sh-are",
        "phonetic": "/ʃeə/",
        "meaningZh": "分享",
        "category": "verb",
        "emoji": "🤝",
        "cocoClass": "cake",
        "variants": ["share", "shares", "sharing", "shared"],
    },
    "pizza": {
        "word": "pizza",
        "phonics": "piz-za",
        "phonetic": "/ˈpiːtsə/",
        "meaningZh": "披萨",
        "category": "food",
        "emoji": "🍕",
        "cocoClass": "pizza",
        "variants": ["pizza", "pizzas"],
    },
    "dough": {
        "word": "dough",
        "phonics": "d-ough",
        "phonetic": "/dəʊ/",
        "meaningZh": "面团",
        "category": "ingredient",
        "emoji": "🥟",
        "cocoClass": "pizza",
        "variants": ["dough"],
    },
    "oven": {
        "word": "oven",
        "phonics": "ov-en",
        "phonetic": "/ˈʌvən/",
        "meaningZh": "烤箱",
        "category": "kitchen",
        "emoji": "🔥",
        "cocoClass": "oven",
        "variants": ["oven"],
    },
    "bake": {
        "word": "bake",
        "phonics": "b-a-ke",
        "phonetic": "/beɪk/",
        "meaningZh": "烘烤",
        "category": "verb",
        "emoji": "👩‍🍳",
        "cocoClass": "oven",
        "variants": ["bake", "bakes", "baking", "baked"],
    },
    "roll": {
        "word": "roll",
        "phonics": "r-o-ll",
        "phonetic": "/rəʊl/",
        "meaningZh": "擀平/滚动",
        "category": "verb",
        "emoji": "🫓",
        "cocoClass": "pizza",
        "variants": ["roll", "rolls", "rolling", "rolled"],
    },
    "salad": {
        "word": "salad",
        "phonics": "sal-ad",
        "phonetic": "/ˈsæləd/",
        "meaningZh": "沙拉",
        "category": "food",
        "emoji": "🥗",
        "cocoClass": "bowl",
        "variants": ["salad", "salads"],
    },
    "eat": {
        "word": "eat",
        "phonics": "ea-t",
        "phonetic": "/iːt/",
        "meaningZh": "吃",
        "category": "verb",
        "emoji": "😋",
        "cocoClass": "spoon",
        "variants": ["eat", "eats", "eating", "ate"],
    },
    "yummy": {
        "word": "yummy",
        "phonics": "yum-my",
        "phonetic": "/ˈjʌmi/",
        "meaningZh": "真好吃",
        "category": "expression",
        "emoji": "😋",
        "cocoClass": "cake",
        "variants": ["yummy", "yum"],
    },
    "sweet": {
        "word": "sweet",
        "phonics": "sw-ee-t",
        "phonetic": "/swiːt/",
        "meaningZh": "甜甜的",
        "category": "adjective",
        "emoji": "🍯",
        "cocoClass": "cake",
        "variants": ["sweet", "sweeter"],
    },
    "hot": {
        "word": "hot",
        "phonics": "h-o-t",
        "phonetic": "/hɒt/",
        "meaningZh": "热腾腾的",
        "category": "adjective",
        "emoji": "♨️",
        "cocoClass": "cup",
        "variants": ["hot"],
    },
    "drink": {
        "word": "drink",
        "phonics": "dr-i-nk",
        "phonetic": "/drɪŋk/",
        "meaningZh": "喝",
        "category": "verb",
        "emoji": "🥤",
        "cocoClass": "cup",
        "variants": ["drink", "drinks", "drinking"],
    },
    "cup": {
        "word": "cup",
        "phonics": "c-u-p",
        "phonetic": "/kʌp/",
        "meaningZh": "杯子",
        "category": "kitchen",
        "emoji": "🥤",
        "cocoClass": "cup",
        "variants": ["cup", "cups"],
    },
}


# ---------------------------------------------------------------------------
# 离线示例台词库（对应全部 8 个官方 YouTube 美食专题 / Tales 短剧）
# ---------------------------------------------------------------------------
SAMPLE_EPISODE_TRANSCRIPTS: Dict[str, List[Dict[str, Any]]] = {
    "ep-best-bites": [
        {"speaker": "Peppa", "avatar": "🐷", "text": "Welcome to Peppa's Best Bites in our kitchen!", "zh": "欢迎来到佩奇的厨房美食总动员！", "start": 0.0, "end": 3.8},
        {"speaker": "Mummy Pig", "avatar": "👩", "text": "Today we have soft bread, cheese, and fresh fruit.", "zh": "今天我们有松软的面包、奶酪和新鲜水果。", "start": 4.1, "end": 8.0},
        {"speaker": "George", "avatar": "🦖", "text": "Can I eat a sweet strawberry and a red apple?", "zh": "我可以吃一颗甜草莓和一个红苹果吗？", "start": 8.3, "end": 12.2},
        {"speaker": "Daddy Pig", "avatar": "👨", "text": "Look! Here is a warm sandwich and hot pizza!", "zh": "看！这里还有热三明治和热腾腾的披萨！", "start": 12.5, "end": 16.4},
        {"speaker": "Peppa", "avatar": "🐷", "text": "Let us share a slice of chocolate cake together!", "zh": "让我们一起分享一块巧克力蛋糕吧！", "start": 16.7, "end": 20.6},
        {"speaker": "Mummy Pig", "avatar": "👩", "text": "Pour some cold milk or apple juice in your cup.", "zh": "往杯子里倒一点冰牛奶或苹果汁吧。", "start": 20.9, "end": 24.8},
        {"speaker": "George", "avatar": "🦖", "text": "Yummy! Cooking makes a happy picnic day!", "zh": "真好吃！做美食让每一天都像快乐野餐！", "start": 25.1, "end": 28.9},
        {"speaker": "Peppa", "avatar": "🐷", "text": "Hooray! Let us drink, eat, and share!", "zh": "好耶！我们一起喝、一起吃、一起分享！", "start": 29.2, "end": 32.8},
    ],
    "ep-cooking-baking": [
        {"speaker": "Peppa", "avatar": "🐷", "text": "Hooray! It is pancake and cake day in the kitchen!", "zh": "好耶！今天是厨房里的煎饼和蛋糕日！", "start": 0.0, "end": 3.8},
        {"speaker": "Mummy Pig", "avatar": "👩", "text": "First, put the white flour into the big bowl.", "zh": "首先，把白白的面粉放进大碗里。", "start": 4.1, "end": 7.9},
        {"speaker": "George", "avatar": "🦖", "text": "Crack an egg and pour in the milk!", "zh": "打一颗鸡蛋，再倒入牛奶！", "start": 8.2, "end": 11.9},
        {"speaker": "Peppa", "avatar": "🐷", "text": "Let us mix, mix, mix the smooth dough.", "zh": "让我们一起搅拌呀搅拌光滑的面糊。", "start": 12.2, "end": 15.8},
        {"speaker": "Daddy Pig", "avatar": "👨", "text": "Watch me flip the golden pancake up high!", "zh": "看我把金黄色的煎饼高高甩起来翻面！", "start": 16.1, "end": 20.0},
        {"speaker": "Mummy Pig", "avatar": "👩", "text": "Now bake the chocolate cake in the hot oven.", "zh": "现在把巧克力蛋糕放进热烤箱里烘烤。", "start": 20.3, "end": 24.2},
        {"speaker": "Peppa", "avatar": "🐷", "text": "Add a squeeze of lemon and a little sweet sugar.", "zh": "挤一点柠檬汁，再撒一点甜甜的糖。", "start": 24.5, "end": 28.4},
        {"speaker": "George", "avatar": "🦖", "text": "Mmm, yummy! Hot pancakes are the best!", "zh": "嗯，真好吃！热腾腾的煎饼最棒啦！", "start": 28.7, "end": 32.5},
    ],
    "ep-loves-fruit": [
        {"speaker": "Peppa", "avatar": "🐷", "text": "I love sweet fruit! Let us pick a red strawberry!", "zh": "我爱甜水果！我们来摘一颗红草莓！", "start": 0.0, "end": 3.9},
        {"speaker": "Grandpa Pig", "avatar": "👴", "text": "Look! Juicy blackberries are growing on the bush!", "zh": "看呀！灌木丛上长着多汁的黑莓呢！", "start": 4.2, "end": 8.2},
        {"speaker": "George", "avatar": "🦖", "text": "Can we eat a big green watermelon today?", "zh": "今天我们可以吃大大的西瓜吗？", "start": 8.5, "end": 12.3},
        {"speaker": "Peppa", "avatar": "🐷", "text": "Add a yellow banana and a shiny red cherry.", "zh": "加上一根黄香蕉和一颗亮晶晶的红樱桃。", "start": 12.6, "end": 16.6},
        {"speaker": "Mummy Pig", "avatar": "👩", "text": "Don't forget a crunchy apple and a sweet orange.", "zh": "别忘了脆脆的苹果和甜甜的橙子。", "start": 16.9, "end": 20.8},
        {"speaker": "Peppa", "avatar": "🐷", "text": "Wash the grapes clean and put them in the bowl.", "zh": "把葡萄洗干净，放进大碗里。", "start": 21.1, "end": 25.0},
        {"speaker": "Daddy Pig", "avatar": "👨", "text": "Mix with cold milk to make a pink smoothie!", "zh": "和冰牛奶搅拌在一起做成粉红水果奶昔！", "start": 25.3, "end": 29.3},
        {"speaker": "George", "avatar": "🦖", "text": "Drink up! Fruit smoothies are so yummy!", "zh": "快喝呀！水果奶昔太好喝啦！", "start": 29.6, "end": 33.2},
    ],
    "ep-loves-veggies": [
        {"speaker": "Grandpa Pig", "avatar": "👴", "text": "Every vegetable in my garden helps you grow!", "zh": "我菜园里的每一种蔬菜都能帮你长高！", "start": 0.0, "end": 4.0},
        {"speaker": "Peppa", "avatar": "🐷", "text": "Look at this bright orange crunchy carrot!", "zh": "看这根亮橙色、脆脆的胡萝卜！", "start": 4.3, "end": 8.2},
        {"speaker": "George", "avatar": "🦖", "text": "Little green broccoli looks like tiny trees!", "zh": "绿绿的小西兰花看起来像迷你小树！", "start": 8.5, "end": 12.4},
        {"speaker": "Mummy Pig", "avatar": "👩", "text": "We have sweet green peas and a cool cucumber.", "zh": "我们还有甜甜的青豆和清爽的黄瓜。", "start": 12.7, "end": 16.6},
        {"speaker": "Daddy Pig", "avatar": "👨", "text": "Let us add a red tomato and fresh green lettuce.", "zh": "我们再加一个红西红柿和新鲜绿生菜。", "start": 16.9, "end": 20.8},
        {"speaker": "Peppa", "avatar": "🐷", "text": "Dig up a round potato and yellow sweet corn!", "zh": "挖出一个圆土豆和黄澄澄的甜玉米！", "start": 21.1, "end": 25.0},
        {"speaker": "Mummy Pig", "avatar": "👩", "text": "Mix them all together for a crunchy salad!", "zh": "把它们拌在一起做一碗脆爽蔬菜沙拉！", "start": 25.3, "end": 29.2},
        {"speaker": "George", "avatar": "🦖", "text": "Yummy dino salad! Crunch, crunch, crunch!", "zh": "美味恐龙沙拉！咔嚓、咔嚓、咔嚓！", "start": 29.5, "end": 33.1},
    ],
    "ep-fruitful-garden": [
        {"speaker": "Grandpa Pig", "avatar": "👴", "text": "Welcome to my sunny garden full of wonders!", "zh": "欢迎来到我充满惊喜的阳光果园！", "start": 0.0, "end": 3.9},
        {"speaker": "Peppa", "avatar": "🐷", "text": "First, we plant a tiny seed in the ground.", "zh": "首先，我们把一粒小种子种进土里。", "start": 4.2, "end": 8.0},
        {"speaker": "Grandpa Pig", "avatar": "👴", "text": "Give it sunshine and watch the fruit grow!", "zh": "晒晒太阳，看着果树慢慢长大结果！", "start": 8.3, "end": 12.2},
        {"speaker": "George", "avatar": "🦖", "text": "Pick a crunchy apple and a soft green pear.", "zh": "摘一个脆苹果和一个软软的绿梨子。", "start": 12.5, "end": 16.4},
        {"speaker": "Peppa", "avatar": "🐷", "text": "Put purple grapes and yellow corn in our basket.", "zh": "把紫葡萄和黄玉米装进我们的果篮里。", "start": 16.7, "end": 20.6},
        {"speaker": "Mummy Pig", "avatar": "👩", "text": "Always wash the fruit before we eat it.", "zh": "吃之前一定要先把水果洗干净哦。", "start": 20.9, "end": 24.7},
        {"speaker": "Daddy Pig", "avatar": "👨", "text": "Let us slice a juicy orange to share!", "zh": "让我们切一个多汁的橙子一起分享吧！", "start": 25.0, "end": 28.8},
        {"speaker": "Peppa", "avatar": "🐷", "text": "Garden fruit is sweet and super yummy!", "zh": "果园里的水果又甜又超级美味！", "start": 29.1, "end": 32.8},
    ],
    "ep-ice-cream": [
        {"speaker": "Peppa", "avatar": "🐷", "text": "Ding dong! I want cold ice cream today!", "zh": "叮咚！今天我想吃冰凉凉的冰淇淋！", "start": 0.0, "end": 3.8},
        {"speaker": "Daddy Pig", "avatar": "👨", "text": "Would you like a crunchy cone or a bowl?", "zh": "你想要脆脆的甜筒还是小碗呀？", "start": 4.1, "end": 7.9},
        {"speaker": "George", "avatar": "🦖", "text": "Two big scoops of chocolate and strawberry!", "zh": "我要两大勺巧克力和草莓口味的！", "start": 8.2, "end": 12.2},
        {"speaker": "Mummy Pig", "avatar": "👩", "text": "Let us make a sweet fruit popsicle too!", "zh": "我们再来做一根甜甜的水果冰棒吧！", "start": 12.5, "end": 16.4},
        {"speaker": "Peppa", "avatar": "🐷", "text": "Pour cold orange juice and sliced banana inside.", "zh": "往里面倒冰橙汁和香蕉片。", "start": 16.7, "end": 20.7},
        {"speaker": "Daddy Pig", "avatar": "👨", "text": "Put a bright red cherry right on the top!", "zh": "在最上面放一颗亮晶晶的红樱桃！", "start": 21.0, "end": 24.8},
        {"speaker": "Peppa", "avatar": "🐷", "text": "Now sprinkle lots of sweet rainbow sugar!", "zh": "现在撒上好多甜甜的彩虹糖碎！", "start": 25.1, "end": 29.0},
        {"speaker": "George", "avatar": "🦖", "text": "Cold, sweet, and yummy! Hooray for ice cream!", "zh": "冰凉、香甜又好吃！冰淇淋万岁！", "start": 29.3, "end": 33.0},
    ],
    "ep-veg-hunt": [
        {"speaker": "Peppa", "avatar": "🐷", "text": "Let us go on a fruit and vegetable hunt!", "zh": "我们一起去参加蔬果大寻宝吧！", "start": 0.0, "end": 3.8},
        {"speaker": "George", "avatar": "🦖", "text": "I have my big basket ready to pick!", "zh": "我准备好大篮子啦，出发采摘！", "start": 4.1, "end": 7.8},
        {"speaker": "Peppa", "avatar": "🐷", "text": "Aha! I found a yellow banana by the tree!", "zh": "啊哈！我在树旁边找到一根黄香蕉！", "start": 8.1, "end": 12.0},
        {"speaker": "Daddy Pig", "avatar": "👨", "text": "Look under the leaf! A crunchy orange carrot!", "zh": "快看叶子下面！一根脆脆的橙胡萝卜！", "start": 12.3, "end": 16.3},
        {"speaker": "George", "avatar": "🦖", "text": "Here is a round orange and a sweet strawberry!", "zh": "这里有一个圆橙子和一颗甜草莓！", "start": 16.6, "end": 20.5},
        {"speaker": "Mummy Pig", "avatar": "👩", "text": "Can you spot the green cucumber and red tomato?", "zh": "你能找到绿黄瓜和红西红柿吗？", "start": 20.8, "end": 24.8},
        {"speaker": "Peppa", "avatar": "🐷", "text": "And a huge juicy watermelon for our picnic!", "zh": "还有一只大大的多汁西瓜带去野餐！", "start": 25.1, "end": 29.0},
        {"speaker": "George", "avatar": "🦖", "text": "We won the hunt! Time to eat yummy fruit!", "zh": "寻宝成功！快吃美味的水果吧！", "start": 29.3, "end": 33.1},
    ],
    "ep-making-pizza": [
        {"speaker": "Peppa", "avatar": "🐷", "text": "Welcome to Peppa's pizza shop! Let us bake!", "zh": "欢迎来到佩奇的披萨店！我们开始烤吧！", "start": 0.0, "end": 3.8},
        {"speaker": "Mummy Pig", "avatar": "👩", "text": "Sprinkle some flour and roll the soft dough.", "zh": "撒上一点面粉，把软软的面团擀平。", "start": 4.1, "end": 8.0},
        {"speaker": "George", "avatar": "🦖", "text": "Spread red tomato sauce all over the pizza!", "zh": "把红红的番茄酱涂满整个披萨！", "start": 8.3, "end": 12.3},
        {"speaker": "Daddy Pig", "avatar": "👨", "text": "Now add lots of yummy yellow cheese on top!", "zh": "现在在上面撒好多美味的黄芝士！", "start": 12.6, "end": 16.5},
        {"speaker": "Peppa", "avatar": "🐷", "text": "I want little mushrooms and green broccoli.", "zh": "我想要小蘑菇和绿色的西兰花。", "start": 16.8, "end": 20.7},
        {"speaker": "Mummy Pig", "avatar": "👩", "text": "Bake the pizza carefully in the hot oven.", "zh": "小心地把披萨放进热烤箱里烘烤。", "start": 21.0, "end": 24.9},
        {"speaker": "Daddy Pig", "avatar": "👨", "text": "Ding! Slice the hot pizza into big pieces!", "zh": "叮！把热腾腾的披萨切成大大一块！", "start": 25.2, "end": 29.0},
        {"speaker": "Peppa", "avatar": "🐷", "text": "Let us share this yummy pizza together!", "zh": "让我们一起分享这块超级美味的披萨吧！", "start": 29.3, "end": 33.1},
    ],
}


# ---------------------------------------------------------------------------
# YouTube ID 提取与字幕抓取
# ---------------------------------------------------------------------------
def extract_youtube_id(url_or_id: str) -> str:
    """从 YouTube 链接或裸 ID 中提取 11 位视频 ID."""
    value = (url_or_id or "").strip()
    if re.fullmatch(r"[A-Za-z0-9_-]{11}", value):
        return value
    patterns = [
        r"(?:v=)([A-Za-z0-9_-]{11})",
        r"(?:youtu\.be/)([A-Za-z0-9_-]{11})",
        r"(?:shorts/)([A-Za-z0-9_-]{11})",
        r"(?:embed/)([A-Za-z0-9_-]{11})",
    ]
    for pattern in patterns:
        match = re.search(pattern, value)
        if match:
            return match.group(1)
    raise ValueError(f"无法从 '{url_or_id}' 中提取有效的 YouTube ID")


def clean_caption_text(raw: str) -> str:
    """清洗字幕中的音乐符号、HTML 标签、多余空白."""
    text = re.sub(r"<[^>]+>", " ", raw)
    text = re.sub(r"\[[^\]]*\]", " ", text)
    text = re.sub(r"\([^)]*music[^)]*\)", " ", text, flags=re.IGNORECASE)
    text = text.replace("♪", " ").replace("♫", " ").replace("\n", " ")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def fetch_transcript_api(video_id: str) -> List[Dict[str, Any]]:
    """使用 youtube-transcript-api 抓取英文字幕（兼容新旧版本 API）."""
    from youtube_transcript_api import YouTubeTranscriptApi  # type: ignore

    preferred_langs = ["en-GB", "en", "en-US"]
    items: List[Dict[str, Any]] = []

    if hasattr(YouTubeTranscriptApi, "get_transcript"):
        raw = YouTubeTranscriptApi.get_transcript(video_id, languages=preferred_langs)
        for row in raw:
            start = float(row.get("start", 0.0))
            duration = float(row.get("duration", 2.0))
            items.append({"start": start, "end": start + duration, "text": str(row.get("text", ""))})
    else:
        api = YouTubeTranscriptApi()
        fetched = api.fetch(video_id, languages=preferred_langs)
        for snippet in fetched:
            start = float(getattr(snippet, "start", 0.0))
            duration = float(getattr(snippet, "duration", 2.0))
            items.append({"start": start, "end": start + duration, "text": str(getattr(snippet, "text", ""))})
    return items


def _vtt_time_to_seconds(time_str: str) -> float:
    parts = time_str.strip().replace(",", ".").split(":")
    if len(parts) == 3:
        return int(parts[0]) * 3600 + int(parts[1]) * 60 + float(parts[2])
    if len(parts) == 2:
        return int(parts[0]) * 60 + float(parts[1])
    return float(parts[0])


def parse_vtt(vtt_content: str) -> List[Dict[str, Any]]:
    """解析 WebVTT 字幕文件，自动去除 YouTube 滚动重复行."""
    blocks = re.split(r"\n\s*\n", vtt_content)
    results: List[Dict[str, Any]] = []
    time_re = re.compile(
        r"(\d{1,2}:\d{2}:\d{2}[.,]\d{3}|\d{1,2}:\d{2}[.,]\d{3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[.,]\d{3}|\d{1,2}:\d{2}[.,]\d{3})"
    )
    last_text = ""

    for block in blocks:
        lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
        if not lines:
            continue
        match = None
        text_lines: List[str] = []
        for idx, line in enumerate(lines):
            found = time_re.search(line)
            if found:
                match = found
                text_lines = lines[idx + 1 :]
                break
        if not match or not text_lines:
            continue
        start = _vtt_time_to_seconds(match.group(1))
        end = _vtt_time_to_seconds(match.group(2))
        text = clean_caption_text(" ".join(text_lines))
        if not text or text == last_text or end <= start:
            continue
        last_text = text
        results.append({"start": round(start, 2), "end": round(end, 2), "text": text})
    return results


def fetch_transcript_ytdlp(video_id: str) -> List[Dict[str, Any]]:
    """备选方案：调用 yt-dlp 下载 VTT 字幕并解析."""
    url = f"https://www.youtube.com/watch?v={video_id}"
    with tempfile.TemporaryDirectory() as tmpdir:
        out_tmpl = str(Path(tmpdir) / "%(id)s.%(ext)s")
        cmd = [
            "yt-dlp",
            "--write-sub",
            "--write-auto-sub",
            "--sub-lang",
            "en-GB,en,en-US",
            "--sub-format",
            "vtt",
            "--skip-download",
            "-o",
            out_tmpl,
            url,
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        vtt_files = sorted(Path(tmpdir).glob("*.vtt"))
        if not vtt_files:
            raise FileNotFoundError(f"yt-dlp 未找到视频 {video_id} 的英文字幕文件")
        content = vtt_files[0].read_text(encoding="utf-8", errors="ignore")
        return parse_vtt(content)


def fetch_youtube_transcript(video_id: str) -> List[Dict[str, Any]]:
    """依次尝试 youtube-transcript-api 和 yt-dlp 抓取字幕."""
    errors: List[str] = []
    try:
        items = fetch_transcript_api(video_id)
        if items:
            return items
    except Exception as exc:
        errors.append(f"youtube-transcript-api: {exc}")

    try:
        items = fetch_transcript_ytdlp(video_id)
        if items:
            return items
    except Exception as exc:
        errors.append(f"yt-dlp: {exc}")

    raise RuntimeError(f"字幕抓取失败 ({video_id}): " + " | ".join(errors))


# ---------------------------------------------------------------------------
# 长合集智能切片：优先选用美食词汇密度最高的短句窗口
# ---------------------------------------------------------------------------
def _score_food_hits(text: str) -> int:
    lower = text.lower()
    hits = 0
    for info in FOOD_LEXICON.values():
        for variant in info["variants"]:
            if re.search(rf"\b{re.escape(variant)}\b", lower):
                hits += 1
                break
    return hits


def select_best_compilation_segment(
    raw_items: List[Dict[str, Any]],
    clip_start: Optional[float] = None,
    clip_end: Optional[float] = None,
    max_sentences: int = 10,
) -> List[Dict[str, Any]]:
    """从长合集中按指定区间或食物词密度最高窗口挑选适合 5 岁儿童精听的短句."""
    cleaned = [item for item in raw_items if clean_caption_text(str(item.get("text", "")))]
    if not cleaned:
        return []

    if clip_start is not None or clip_end is not None:
        lo = float(clip_start or 0.0)
        hi = float(clip_end) if clip_end is not None else float("inf")
        sliced = [item for item in cleaned if float(item.get("start", 0.0)) >= lo and float(item.get("end", 0.0)) <= hi]
        if sliced:
            return sliced[:max_sentences]

    if len(cleaned) <= max_sentences:
        return cleaned

    scores = [_score_food_hits(str(item.get("text", ""))) for item in cleaned]
    best_idx = 0
    best_score = -1
    for i in range(0, len(cleaned) - max_sentences + 1):
        window_score = sum(scores[i : i + max_sentences])
        if window_score > best_score:
            best_score = window_score
            best_idx = i
    return cleaned[best_idx : best_idx + max_sentences]


# ---------------------------------------------------------------------------
# 规则引擎：句子合并、核心词抽取与趣味听音选图题生成
# ---------------------------------------------------------------------------
def build_sentences_from_raw(raw_items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """将零碎字幕清洗并整理成适合 5 岁儿童跟读的短句列表."""
    sentences: List[Dict[str, Any]] = []
    idx = 1
    for item in raw_items:
        text = clean_caption_text(str(item.get("text", "")))
        if not text:
            continue
        start = round(float(item.get("start", 0.0)), 2)
        end = round(max(start + 1.2, float(item.get("end", start + 2.5))), 2)
        speaker = str(item.get("speaker") or "Peppa")
        avatar = str(item.get("avatar") or "🐷")
        zh = str(item.get("zh") or "（可运行 --llm gemini 自动生成中文翻译）")
        sentences.append(
            {
                "id": f"s-{idx}",
                "speaker": speaker,
                "avatar": avatar,
                "en": text,
                "zh": zh,
                "start": start,
                "end": end,
                "keywords": [],
            }
        )
        idx += 1
    return sentences


def extract_vocabulary_and_tag_sentences(
    sentences: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """从句子中匹配核心食物/水果/蔬菜/甜品/烹饪动词（支持多词短语如 ice cream）."""
    found: Dict[str, Dict[str, Any]] = {}
    ordered_lexicon = sorted(
        FOOD_LEXICON.items(),
        key=lambda kv: max(len(v) for v in kv[1]["variants"]),
        reverse=True,
    )

    for sentence in sentences:
        en_lower = sentence["en"].lower()
        sentence_keywords: List[str] = []
        for base_word, info in ordered_lexicon:
            matched_token = None
            for variant in sorted(info["variants"], key=len, reverse=True):
                if re.search(rf"\b{re.escape(variant)}\b", en_lower):
                    matched_token = variant
                    break
            if matched_token:
                if base_word not in sentence_keywords:
                    sentence_keywords.append(base_word)
                if base_word not in found:
                    found[base_word] = {
                        "id": f"vocab-{base_word.replace(' ', '-')}",
                        "word": info["word"],
                        "variants": info["variants"],
                        "phonics": info["phonics"],
                        "phonetic": info["phonetic"],
                        "meaningZh": info["meaningZh"],
                        "category": info["category"],
                        "emoji": info["emoji"],
                        "cocoClass": info["cocoClass"],
                        "exampleEn": sentence["en"],
                        "exampleZh": sentence["zh"],
                        "timestamp": sentence["start"],
                        "sentenceId": sentence["id"],
                    }
        sentence["keywords"] = sentence_keywords

    priority = {
        "food": 0,
        "fruit": 0,
        "vegetable": 1,
        "drink": 1,
        "ingredient": 2,
        "kitchen": 3,
        "verb": 4,
        "adjective": 5,
        "activity": 5,
        "expression": 6,
    }
    ordered = sorted(
        found.values(),
        key=lambda v: (priority.get(v["category"], 9), v["timestamp"]),
    )
    return ordered[:10]


def generate_quiz(
    episode_id: str,
    vocabulary: List[Dict[str, Any]],
    seed: int = 42,
) -> List[Dict[str, Any]]:
    """基于本集核心词汇生成 4 道适合 5 岁儿童的听音选图题."""
    rng = random.Random(f"{episode_id}-{seed}")
    pool = [v for v in vocabulary if v["category"] not in ("expression",)]
    if len(pool) < 4:
        pool = list(vocabulary)
    if not pool:
        return []

    targets = pool[:4]
    praise_bank = [
        "Hooray! Clever little piggy!",
        "Yummy! Well done!",
        "Fantastic! Jump in a muddy puddle!",
        "Brilliant job! You got it right!",
    ]

    quiz_items: List[Dict[str, Any]] = []
    all_fallback_pool = list(FOOD_LEXICON.values())

    for i, target in enumerate(targets, start=1):
        distractors = [v for v in pool if v["word"] != target["word"]]
        rng.shuffle(distractors)
        chosen = distractors[:2]
        if len(chosen) < 2:
            extras = [
                x
                for x in all_fallback_pool
                if x["word"] != target["word"]
                and all(c["word"] != x["word"] for c in chosen)
            ]
            rng.shuffle(extras)
            chosen.extend(extras[: 2 - len(chosen)])

        options_raw = [target] + chosen
        rng.shuffle(options_raw)
        options = [
            {
                "id": f"opt-{idx + 1}",
                "word": item["word"],
                "labelZh": item["meaningZh"],
                "emoji": item["emoji"],
                "isCorrect": item["word"] == target["word"],
            }
            for idx, item in enumerate(options_raw)
        ]

        prompt_en = f"Find the {target['word']}!"
        if target["category"] in ("food", "fruit", "vegetable", "drink"):
            audio_text = f"Give George a {target['word']}!"
            prompt_zh = f"听声音，找出「{target['meaningZh']}」！"
        else:
            audio_text = f"Tap the picture for {target['word']}!"
            prompt_zh = f"听一听，哪张图是「{target['meaningZh']}」？"

        quiz_items.append(
            {
                "id": f"{episode_id}-q{i}",
                "targetWord": target["word"],
                "promptEn": prompt_en,
                "promptZh": prompt_zh,
                "audioText": audio_text,
                "options": options,
                "praiseEn": praise_bank[(i - 1) % len(praise_bank)],
            }
        )
    return quiz_items


# ---------------------------------------------------------------------------
# 可选大模型增强（Gemini / OpenAI），失败时自动回退规则引擎
# ---------------------------------------------------------------------------
def structure_with_llm(
    provider: str,
    episode_meta: Dict[str, Any],
    sentences: List[Dict[str, Any]],
) -> Optional[Dict[str, Any]]:
    if provider == "none":
        return None

    prompt = (
        "You are a gentle British English teacher for 5-year-old Chinese children.\n"
        f"Translate the following Peppa Pig food episode lines ('{episode_meta['title']}') "
        "into short, playful Simplified Chinese sentences.\n"
        "Return ONLY a JSON object with key 'translations' containing an array of strings "
        "matching the input length.\n"
        f"Lines: {json.dumps([s['en'] for s in sentences], ensure_ascii=False)}"
    )

    try:
        if provider == "gemini":
            api_key = os.environ.get("GEMINI_API_KEY")
            if not api_key:
                print("  [提示] 未检测到 GEMINI_API_KEY，回退到规则引擎。")
                return None
            from google import genai  # type: ignore

            client = genai.Client(api_key=api_key)
            resp = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=prompt,
            )
            text = resp.text or ""
        elif provider == "openai":
            api_key = os.environ.get("OPENAI_API_KEY")
            if not api_key:
                print("  [提示] 未检测到 OPENAI_API_KEY，回退到规则引擎。")
                return None
            from openai import OpenAI  # type: ignore

            client = OpenAI(api_key=api_key)
            resp = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[{"role": "user", "content": prompt}],
                response_format={"type": "json_object"},
            )
            text = resp.choices[0].message.content or ""
        else:
            return None

        match = re.search(r"\{[\s\S]*\}", text)
        if not match:
            return None
        return json.loads(match.group(0))
    except Exception as exc:
        print(f"  [提示] 大模型调用失败（{exc}），已自动回退到规则引擎。")
        return None


# ---------------------------------------------------------------------------
# 数据校验
# ---------------------------------------------------------------------------
def validate_dataset(data: Dict[str, Any]) -> Tuple[bool, List[str]]:
    errors: List[str] = []
    episodes = data.get("episodes", [])
    if not isinstance(episodes, list) or not episodes:
        return False, ["episodes 必须为非空数组"]

    required_ep_keys = [
        "id",
        "title",
        "titleZh",
        "youtubeId",
        "youtubeUrl",
        "coverEmoji",
        "mapNode",
        "vocabulary",
        "sentences",
        "quiz",
    ]
    for ep in episodes:
        ep_id = ep.get("id", "<unknown>")
        for key in required_ep_keys:
            if key not in ep or ep[key] in (None, ""):
                errors.append(f"[{ep_id}] 缺少必填字段: {key}")

        sentences = ep.get("sentences", [])
        if not sentences:
            errors.append(f"[{ep_id}] sentences 不能为空")
        for s in sentences:
            if float(s["end"]) <= float(s["start"]):
                errors.append(f"[{ep_id}/{s.get('id')}] 时间戳非法: start={s['start']}, end={s['end']}")

        vocab = ep.get("vocabulary", [])
        if not vocab:
            errors.append(f"[{ep_id}] vocabulary 不能为空")
        for v in vocab:
            if not v.get("word") or not v.get("meaningZh") or not v.get("phonics"):
                errors.append(f"[{ep_id}] 词汇字段不完整: {v}")

        quiz = ep.get("quiz", [])
        if len(quiz) < 3:
            errors.append(f"[{ep_id}] quiz 题目少于 3 道（当前 {len(quiz)}）")
        for q in quiz:
            correct_count = sum(1 for opt in q.get("options", []) if opt.get("isCorrect"))
            if correct_count != 1:
                errors.append(f"[{ep_id}/{q.get('id')}] 必须有且仅有 1 个正确选项，当前 {correct_count}")

    return len(errors) == 0, errors


# ---------------------------------------------------------------------------
# 主流程
# ---------------------------------------------------------------------------
def build_episode(
    meta: Dict[str, Any],
    use_sample: bool,
    llm_provider: str,
) -> Dict[str, Any]:
    ep_id = meta["id"]
    youtube_url = meta.get("youtubeUrl") or f"https://www.youtube.com/watch?v={meta.get('youtubeId', '')}"
    youtube_id = extract_youtube_id(meta.get("youtubeId") or youtube_url)
    max_sentences = int(meta.get("maxSentences", 10))

    if use_sample:
        raw_lines = SAMPLE_EPISODE_TRANSCRIPTS.get(ep_id)
        if not raw_lines:
            raise KeyError(f"SAMPLE_EPISODE_TRANSCRIPTS 中未找到剧集 '{ep_id}' 的示例台词")
        source_mode = "sample"
    else:
        print(f"  -> 正在抓取 YouTube 字幕: {youtube_id}")
        fetched_lines = fetch_youtube_transcript(youtube_id)
        raw_lines = select_best_compilation_segment(
            fetched_lines,
            clip_start=meta.get("clipStart"),
            clip_end=meta.get("clipEnd"),
            max_sentences=max_sentences,
        )
        print(f"  -> 原始字幕 {len(fetched_lines)} 条，已智能精选 {len(raw_lines)} 句食物高密度台词")
        source_mode = "youtube"

    sentences = build_sentences_from_raw(raw_lines)

    llm_data = structure_with_llm(llm_provider, meta, sentences)
    if llm_data and isinstance(llm_data.get("translations"), list):
        translations = llm_data["translations"]
        for i, s in enumerate(sentences):
            if i < len(translations) and isinstance(translations[i], str):
                s["zh"] = translations[i]

    vocabulary = extract_vocabulary_and_tag_sentences(sentences)
    quiz = generate_quiz(ep_id, vocabulary)
    duration_sec = round(max((s["end"] for s in sentences), default=0.0), 1)

    return {
        "id": ep_id,
        "order": int(meta.get("order", 1)),
        "title": meta["title"],
        "titleZh": meta["titleZh"],
        "youtubeId": youtube_id,
        "youtubeUrl": youtube_url,
        "fallbackVideoUrl": meta.get("fallbackVideoUrl", f"./media/{ep_id}.mp4"),
        "seriesType": meta.get("seriesType", "compilation"),
        "seriesLabelZh": meta.get("seriesLabelZh", "主题合集"),
        "themeCategory": meta.get("themeCategory", "cooking"),
        "coverEmoji": meta["coverEmoji"],
        "welcomeSpeech": meta.get("welcomeSpeech", f"Welcome to {meta['title']}!"),
        "summaryZh": meta.get("summaryZh", ""),
        "durationSec": duration_sec,
        "sourceMode": source_mode,
        "mapNode": meta["mapNode"],
        "cookingRecipe": meta.get("cookingRecipe", {}),
        "vocabulary": vocabulary,
        "sentences": sentences,
        "quiz": quiz,
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Peppa Yummy English - 字幕抓取与教学结构化工具"
    )
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT, help="剧集源配置 JSON 路径")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT, help="输出 episodes.json 路径")
    parser.add_argument(
        "--use-sample",
        action="store_true",
        help="使用内置离线示例台词生成 episodes.json（无需网络与 API Key）",
    )
    parser.add_argument(
        "--llm",
        choices=["none", "gemini", "openai"],
        default="none",
        help="可选大模型翻译增强引擎（默认 none 使用规则引擎）",
    )
    parser.add_argument(
        "--validate",
        action="store_true",
        help="生成后校验输出 JSON 的完整性与时间戳合法性",
    )
    args = parser.parse_args()

    if not args.input.exists():
        print(f"[错误] 找不到配置文件: {args.input}", file=sys.stderr)
        return 1

    config = json.loads(args.input.read_text(encoding="utf-8"))
    sources = config.get("episodes", [])
    print(f"开始处理 {len(sources)} 集《小猪佩奇》美食剧集（模式: {'离线示例' if args.use_sample else 'YouTube 抓取'}）...")

    built_episodes: List[Dict[str, Any]] = []
    for meta in sources:
        print(f"\n[{meta['id']}] {meta['titleZh']}")
        try:
            episode = build_episode(meta, use_sample=args.use_sample, llm_provider=args.llm)
            built_episodes.append(episode)
            print(
                f"  OK: {len(episode['sentences'])} 句台词 | "
                f"{len(episode['vocabulary'])} 个核心词 | "
                f"{len(episode['quiz'])} 道测验题 | 时长 {episode['durationSec']}s"
            )
        except Exception as exc:
            print(f"  [失败] {exc}")
            if not args.use_sample and meta["id"] in SAMPLE_EPISODE_TRANSCRIPTS:
                print("  -> 自动回退使用内置示例台词，确保学习流程可运行。")
                episode = build_episode(meta, use_sample=True, llm_provider="none")
                built_episodes.append(episode)
            else:
                return 1

    dataset = {
        "schemaVersion": "1.1.0",
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "project": "Peppa Yummy English",
        "episodes": built_episodes,
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(dataset, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"\n已成功写入: {args.output}")

    if args.validate:
        ok, errors = validate_dataset(dataset)
        if not ok:
            print("[校验失败]")
            for err in errors:
                print(f"  - {err}")
            return 2
        print("[校验通过] 所有剧集、时间戳、词汇卡片与听音选图题均合法！")

    return 0


if __name__ == "__main__":
    sys.exit(main())
