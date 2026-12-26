#!/usr/bin/env python3
"""
Fetch all Catch! Teenieping Seasons 1-7 metadata and official renders from
catchteenieping.fandom.com, localize 100% into kid-friendly Korean, optimize
images into lightweight transparent WebP sprites, and generate PWA icons.
"""
from __future__ import annotations

import colorsys
import io
import json
import re
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
DATA_OUT = ROOT / "src" / "data" / "teeniepings.json"
IMG_DIR = ROOT / "public" / "images" / "teeniepings"
ICON_DIR = ROOT / "public" / "icons"

HEADERS = {"User-Agent": "curl/8.5.0"}

SEASON_NAMES = {
    1: "1기 감정",
    2: "2기 보석",
    3: "3기 열쇠",
    4: "4기 디저트",
    5: "5기 슈팅스타",
    6: "6기 프린세스",
    7: "7기 쥬얼스타",
}

SEASON_FULL_TITLES = {
    1: "캐치! 티니핑",
    2: "반짝반짝 캐치! 티니핑",
    3: "알쏭달쏭 캐치! 티니핑",
    4: "새콤달콤 캐치! 티니핑",
    5: "슈팅스타 캐치! 티니핑",
    6: "프린세스 캐치! 티니핑",
    7: "쥬얼스타 캐치! 티니핑",
}

# 151 exact concept translations -> Korean emotion/theme word
CONCEPT_KR = {
    "Accomplishment": "성취감", "Activity": "활동", "Adoration": "사랑스러움",
    "Adventure": "모험", "Anger": "화남", "Art": "미술", "Attachment": "애착",
    "Attention": "관심", "Attraction": "끌림", "Beat": "비트", "Beauty": "아름다움",
    "Bewitchment": "매력", "Bond": "우정", "Brightness": "반짝임", "Celebration": "축하",
    "Charity": "나눔", "Chatter": "수다", "Childishness": "동심", "Coldness": "차가움",
    "Color": "알록달록 색깔", "Comedy": "코미디", "Comfort": "위로",
    "Competitiveness": "승부욕", "Confidence": "자신감", "Courage": "용기",
    "Coziness": "포근함", "Creativity": "창의력", "Curiosity": "호기심",
    "Cuteness": "귀여움", "Decoration": "꾸미기", "Dedication": "헌신",
    "Desire": "소원", "Diligence": "성실함", "Disguise": "변장", "Dispensation": "별빛 배달",
    "Dormancy": "꿀잠", "Drowsiness": "졸음", "Elegance": "우아함", "Encouragement": "응원",
    "Enticement": "달콤한 유혹", "Environment": "자연", "Excitement": "신남",
    "Exhibition": "전시", "Expectation": "기대", "Fear": "무서움", "Fluffiness": "폭신함",
    "Freedom": "자유", "Freezing": "얼음", "Freshness": "상큼함", "Friendship": "친구",
    "Fun": "즐거움", "Giving": "선물 주기", "Glory": "영광", "Goodness": "착한 마음",
    "Grace": "우아함", "Greed": "욕심", "Growth": "성장", "Happiness": "행복",
    "Harmony": "하모니", "Healing": "치유", "Health": "건강", "Heaviness": "무거움",
    "Heroism": "영웅심", "Honesty": "솔직함", "Honor": "명예", "Hope": "희망",
    "Hunger": "배고픔", "Ice cream": "아이스크림", "Ideal": "이상", "Imagination": "상상력",
    "Imitation": "따라 하기", "Impatience": "서두름", "Innocence": "순수함",
    "Inquiry": "탐구", "Intelligence": "똑똑함", "Interest": "호기심", "Intimacy": "다정함",
    "Jealousy": "질투", "Joy": "기쁨", "Justice": "정의", "Kindness": "친절",
    "Laughter": "웃음", "Laziness": "게으름", "Lightness": "가벼움", "Loneliness": "외로움",
    "Longing": "그리움", "Love": "사랑", "Luck": "행운", "Merriness": "흥겨움",
    "Meticulousness": "꼼꼼함", "Mischief": "장난기", "Naiveness": "순진함",
    "Narcissism": "자아도취", "Neatness": "깔끔함", "Nutrition": "영양",
    "Obliviousness": "깜빡임", "Opposition": "청개구리", "Optimism": "긍정",
    "Originality": "독창성", "Overcoming": "도전", "Pain": "아픔", "Passion": "열정",
    "Peace": "평화", "Playfulness": "장난", "Politeness": "예의", "Premonition": "예감",
    "Pressure": "눌림", "Promise": "약속", "Rapidness": "스피드", "Receiving": "선물 받기",
    "Refreshment": "상쾌함", "Rejection": "거절", "Repairment": "수리",
    "Revelation": "사랑의 계시", "Rhythm": "리듬", "Rightness": "올바름", "Rotation": "빙글빙글",
    "Sadness": "슬픔", "Seclusion": "비밀", "Selfishness": "욕심", "Sharing": "나눔",
    "Shyness": "부끄러움", "Sincerity": "진심", "Slyness": "재치", "Snootiness": "새침함",
    "Speed": "빠름", "Spotlight": "스포트라이트", "Staging": "무대 연출", "Strength": "힘",
    "Style": "스타일", "Sweetness": "달콤함", "TBA": "빛나는 무대", "Talent": "재능",
    "Taste": "맛", "Teamwork": "협동심", "Tenderness": "다정함", "Thoroughness": "꼼꼼한 안전",
    "Thrill": "짜릿함", "Timidity": "소심함", "Tragedy": "감동 극장", "Transparency": "투명함",
    "Trust": "믿음", "Unknown": "수수께끼", "Usurpation": "몰래 작전", "Warmth": "따뜻함",
    "Weakness": "말랑함", "Weather": "날씨", "Whimsy": "엉뚱함", "Wholesomeness": "착한 마음",
    "Wish": "소원", "Youth": "아기 마음",
}

# 187 exact prop translations -> Korean
PROP_KR = {
    "Accordion": "아코디언", "Attachment blanket": "애착 담요", "Baby bottle": "젖병",
    "Baby stroller": "유모차", "Baby walker": "보행기", "Bag": "코디 가방",
    "Ball of yarn": "털실 뭉치", "Balloons": "풍선", "Bandage": "반창고",
    "Bass drum": "큰북", "Binoculars": "쌍안경", "Book": "지혜의 책",
    "Boomerang": "부메랑", "Bouncy ball": "통통 공", "Bow and arrow": "별빛 활과 화살",
    "Bow and arrows": "활과 화살", "Bow and love arrows": "사랑의 활과 화살",
    "Broom": "빗자루", "Brush": "메이크업 브러시", "Bubble gun": "비눗방울 총",
    "Bugle": "나팔", "Bunny plush": "토끼 인형", "Camera": "카메라",
    "Cane and Erlenmeyer Flask": "마법 지팡이와 플라스크", "Car": "마법 자동차",
    "Carriage": "마차", "Carrot cushion": "당근 쿠션", "Castanet": "캐스터네츠",
    "Clothes liner": "빨래 줄", "Collar bell": "방울", "Comb": "빗", "Conch": "소라 껍데기",
    "Cone hat": "아이스크림 콘 모자", "Confetti popper": "꽃가루 폭죽",
    "Cotton candy": "솜사탕", "Cotton doll": "인형", "Cross Sign": "엑스 팻말",
    "Cupcake basket": "컵케이크 바구니", "Dewy flower": "이슬 꽃",
    "Dinosaur costume": "공룡 옷", "Donuts": "도넛", "Drumsticks": "드럼 스틱",
    "Dumbbell": "아령", "Electric guitar": "일렉 기타", "Eraser": "지우개",
    "Eyeshadow palette": "아이섀도 팔레트", "Fairies": "미니 요정들", "Fan": "부채",
    "Feather fan": "깃털 부채", "Fire extinguisher": "소화기", "First-aid kit": "구급상자",
    "Fishing rod": "낚싯대", "Flag": "깃발", "Flashlight": "손전등", "Flute": "플루트",
    "Folding fan": "접이식 부채", "Fork": "포크", "Frying pan": "프라이팬",
    "Game console": "게임기", "Gift box": "선물 상자", "Glass jewelry box": "유리 보석함",
    "Glass slippers": "유리 구두", "Glowpuff star pillow": "별 베개", "Glue stick": "딱풀",
    "Guitar": "기타", "Gumball Dispenser": "풍선껌 뽑기 기계", "Gumball Gun": "풍선껌 총",
    "Hair": "초콜릿 머리", "Hair stick": "비녀", "Hairbrush": "머리빗", "Hairpin": "머리핀",
    "Halloween basket": "사탕 바구니", "Hammer": "망치", "Hand held mirror": "손거울",
    "Handbag": "핸드백", "Handbell": "핸드벨", "Handheld mirror": "하트 손거울",
    "Harp": "하프", "Honey Pot": "꿀단지", "Hourglass": "모래시계", "Hula Hoop": "훌라후프",
    "Ice cream cone": "아이스크림 콘", "Jar": "유리병", "Key": "비밀 열쇠",
    "Knitting needles": "뜨개바늘", "Ladle": "국자", "Leaf umbrella": "나뭇잎 우산",
    "Lightning staff": "번개 지팡이", "Lipstick": "립스틱", "Lollipop": "막대사탕",
    "Lotus leaf umbrella": "연잎 우산", "Magic Carpet": "마법 양탄자",
    "Magic Mirror": "마법 거울", "Magic lamp": "마법 램프", "Magic wand": "마법 지팡이",
    "Magician's hat": "마술 모자", "Magician's wand": "마술 지팡이", "Magnet": "자석",
    "Magnifying glass": "돋보기", "Mannequin": "마네킹", "Marshmallow plush": "마시멜로 인형",
    "Masquerade mask": "가면", "Measuring tape": "줄자", "Megaphone": "확성기",
    "Microphone": "마이크", "Mini drum set": "미니 드럼", "Mirror": "거울",
    "Motorbike": "오토바이", "Music box": "오르골", "Musical Score Book": "악보 책",
    "N/A": "구급 리본", "Opera Glasses": "오페라 망원경", "Pacifier": "쪽쪽이",
    "Paintbrush": "그림 붓", "Paper Boat": "종이배", "Parasol": "양산",
    "Party blow horn": "파티 나팔", "Pen and diary": "펜과 일기장",
    "Pencil and book": "연필과 책", "Perfume bottle": "향수병", "Piano": "피아노",
    "Picnic basket": "피크닉 바구니", "Pillow": "베개", "Pinwheel": "바람개비",
    "Piping Bag": "짤주머니", "Plush pillow": "폭신한 베개", "Pocket watch": "회중시계",
    "Pom-poms": "응원 폼폼", "Pop gun": "팝 건", "Popsicle": "아이스바",
    "Pudding jar": "푸딩 병", "Puppet Fairy": "인형 요정",
    "Rainbow paint roller": "무지개 롤러", "Rattle": "딸랑이", "Recorder": "리코더",
    "Ribbon wand": "리본 요술봉", "Rocket booster": "로켓 부스터", "Roller skates": "롤러스케이트",
    "Rose": "장미꽃", "Scepter": "홀", "Scepter/Staff": "왕관 지팡이",
    "Scissors and comb": "가위와 빗", "Scooter": "킥보드", "Shower head": "샤워기",
    "Ski poles": "스키 폴", "Skipping rope": "줄넘기", "Skis": "스키", "Sleigh": "썰매",
    "Snare drum": "작은북", "Snow globe": "스노우볼", "Snowflake clip": "눈꽃 핀",
    "Snowman Doll": "눈사람 인형", "Space Suit Helmet": "우주 헬멧", "Spatula": "뒤집개",
    "Spinning top": "팽이", "Spoon": "숟가락", "Staff": "마법 지팡이", "Stamp": "도장",
    "Standing microphone": "스탠드 마이크", "Star Candy": "별사탕",
    "Star Fairy Teeniepet": "별 요정", "Star cushion": "별 쿠션",
    "Star shaped hair": "별 모양 머리", "Star-shaped staff": "별 모양 지팡이",
    "Sticker book": "스티커북", "Stroller": "유모차", "Tarot Card": "타로 카드",
    "Teddy bear costume": "곰돌이 옷", "Three sheep": "아기 양 삼총사",
    "Toolbox": "공구 상자", "Toy hammer": "장난감 뿅망치", "Toy sword": "장난감 검",
    "Trident": "삼지창", "Umbrella": "우산", "Unicorn Teeniepet": "유니콘 요정",
    "Vacuum cleaner": "청소기", "Violin": "바이올린", "Waffle Cymbals": "와플 심벌즈",
    "Wand and Vase": "구름 요술봉", "Washing machine": "세탁기", "Watering can": "물뿌리개",
    "Whisk": "거품기", "Whistle": "호루라기", "Wings": "나비 날개", "Wrench": "렌치",
    "Yogurt Sheep": "요거트 양", "Yoyo": "요요",
}

SYMBOL_EMOJI = {
    "사랑": "💗", "행복": "☀️", "용기": "⭐", "희망": "🍀", "기쁨": "🎵", "올바름": "☁️",
    "행운": "🍀", "약속": "✨", "달콤함": "🍬", "상쾌함": "🍋", "영광": "👑", "비밀": "🌙",
    "친절": "💚", "웃음": "😄", "믿음": "💙", "평화": "❄️", "열정": "🔥", "솔직함": "💬",
    "긍정": "🍦", "순수함": "☁️", "즐거움": "🎈", "치유": "✨", "소원": "🌠", "반짝임": "🌟",
    "그리움": "🦄", "우아함": "💎", "아름다움": "🌸", "자신감": "🎀", "스포트라이트": "🎤",
    "성실함": "🍒", "비트": "🎶", "빛나는 무대": "✨", "미술": "🎨", "음악": "🎵", "리듬": "🎻",
    "장난": "😝", "장난기": "😆", "귀여움": "🎀", "부끄러움": "🥕", "승부욕": "🚩",
    "슬픔": "💧", "무서움": "👻", "화남": "🔥", "차가움": "🧊", "얼음": "❄️", "빠름": "💨",
    "호기심": "🔍", "우정": "🤝", "친구": "👫", "나눔": "🎁", "건강": "💊", "정의": "🚨",
    "자유": "🧜", "축하": "🎉", "스타일": "💇", "독창성": "👗", "포근함": "🧶", "맛": "🍳",
    "영웅심": "🦸", "다정함": "🩰", "창의력": "🔨", "꼼꼼함": "📝", "위로": "🛏️",
    "명예": "⚔️", "흥겨움": "🎤", "재치": "🐸", "예의": "🎩", "자연": "🌹", "꿀잠": "😴",
    "졸음": "💤", "아기 마음": "👶", "모험": "🧞", "따뜻함": "🐑", "협동심": "🌈",
    "달콤한 유혹": "🍭", "꾸미기": "🧁", "상큼함": "🍩", "눌림": "🧇", "빙글빙글": "🌀",
    "알록달록 색깔": "🌈", "영양": "🥣", "날씨": "🍧", "말랑함": "🍮", "폭신함": "🍡",
}

# Popularity-based rare regular Teeniepings (22% tier) so every season feels rewarding
RARE_REGULARS = {
    # S1
    "Kikiping", "Charmping", "Shyping", "Luvping", "Artping", "Toyping", "Wannabeping", "Freezeping", "Sparkping", "Goodping",
    # S2
    "Balletping", "Wonderping", "Ladyping", "Yummyping", "Cozyping", "Wishping",
    # S3
    "Cureping", "Splashping", "Fashionping", "Justiceping", "Partyping", "Ariaping", "Wizping",
    # S4
    "Candyping", "Meringueping", "Donutping", "Waffleping", "Iceflakeping", "Cupping", "Muffping", "Macaping",
    # S5
    "Allureping", "Lucyping", "Doremiping", "Snuggyping", "Togetherping", "Sneakyping",
    # S6
    "Flitterping", "Snowping", "Rellaping", "Kittyping", "Silkyping", "Cupidping",
    # S7
    "Cutieping", "Pop-popping", "Operaping", "Meowping", "Bowwowping", "Bouncyping",
}

# Extra-popular Royal Teeniepings get slightly lower drop weight inside Royal (10%)
POPULAR_ROYAL_LOWER_WEIGHT = {
    "Fluffyping": 0.65,
    "Shashaping": 0.70,
    "Jellyping": 0.75,
    "Joahping": 0.72,
    "Okeydokeyping": 0.72,
    "Happying": 0.65,
    "Shimmerping": 0.72,
    "Graceping": 0.72,
    "Lemonping": 0.75,
}

# Seasonal Heartsping display names and rich Korean metadata
HEARTSPING_SEASONS = {
    1: ("사랑의 하츄핑", "사랑과 배려가 넘치는 로미의 영원한 단짝!", "하트 손거울", "사랑의 빛", "딸기 케이크, 친구들과 함께 웃기", "다투는 것, 거짓말", "사랑해 츄~ 언제나 네 곁에 있을게!", "cake"),
    2: ("다이아 하츄핑", "핑크 다이아 보석의 힘을 품은 사랑의 요정!", "보석 하프", "다이아 하트 빛", "반짝이는 보석, 딸기 케이크", "친구가 슬퍼하는 것", "반짝반짝 빛나는 마음을 모아줘 츄~!", "cake"),
    3: ("플로라 하츄핑", "꽃잎과 열쇠 마법으로 사랑을 피우는 요정!", "꽃잎 열쇠 봉", "플로라 하트 향기", "예쁜 꽃밭, 따뜻한 차", "시든 꽃, 심술쟁이 장난", "향기로운 사랑의 마법, 플로라 하츄핑 츄~!", "macaron"),
    4: ("베리 하츄핑", "달콤한 딸기 베리 향기가 가득한 사랑의 요정!", "베리 슈가 요술봉", "베리 스윗 하트", "딸기 케이크, 디저트 마을 피크닉", "너무 쓴 음식", "달콤한 사랑을 나눠줄게 베리 츄~!", "cake"),
    5: ("스타 하츄핑", "별빛의 힘을 모아 소원을 지키는 사랑의 요정!", "별빛 하트 팩트", "슈팅스타 하트", "반짝이는 별자리, 별사탕", "어두운 먹구름", "별빛보다 더 크게 사랑해 츄~!", "star"),
    6: ("프린세스 하츄핑", "우아한 프린세스 왕관을 쓴 사랑의 대표 요정!", "프린세스 하트 봉", "로열 하트 빛", "무도회 드레스, 마카롱 파티", "예의를 지키지 않는 행동", "우리 모두가 이모션 왕국의 프린세스 츄~!", "macaron"),
    7: ("스테이지 하츄핑", "반짝이는 무대 위에서 사랑을 노래하는 요정!", "스테이지 마이크", "하트 멜로디", "신나는 노래, 팬들의 응원 소리", "음정이 틀린 마이크", "무대 위에서 함께 빛나자 츄~!", "cotton"),
}

MULTI_SEASON_NAMES = {
    (3, "Onlyping"): "열쇠 다해핑",
    (6, "Happying"): "프린세스 해핑",
    (6, "Fluffyping"): "프린세스 포실핑",
    (6, "Hopping"): "프린세스 깡총핑",
}

# Curated rich Korean profiles for famous Royals, Legends, and Villains
CURATED_PROFILES = {
    "Dadaping": ("올바름의 티니핑", "똑똑하고 정돈을 좋아하는 구름 요정!", "지혜의 책", "올바름의 구름", "책 읽기, 정리 정돈", "어지럽혀진 방", "계획대로 차근차근 해보자 바로!", "star"),
    "Gogoping": ("용기의 티니핑", "씩씩하고 도전을 사랑하는 별빛 요정!", "카메라", "용기의 별빛", "운동, 사진 찍기", "포기하는 것", "할 수 있어! 용기를 내 아자!", "star"),
    "Chachaping": ("희망의 티니핑", "따뜻하고 차분하게 희망을 심는 요정!", "물뿌리개", "희망의 새싹", "꽃 가꾸기, 자연 산책", "꽃을 꺾는 장난", "괜찮아, 꼭 좋은 일이 올 거야 차차!", "cotton"),
    "Lalaping": ("기쁨의 티니핑", "언제나 신나게 노래하는 음악 요정!", "마이크", "기쁨의 멜로디", "노래 부르기, 춤추기", "조용히만 있는 것", "다 같이 즐겁게 노래해 라라!", "macaron"),
    "Happying": ("행복의 티니핑", "모두에게 웃음과 행복을 퍼뜨리는 햇살 요정!", "비눗방울 총", "행복 비눗방울", "비눗방울 놀이, 친구 웃음", "외로운 시간", "방울방울 행복해져라 해피~!", "cotton"),
    "Giggleping": ("개구쟁이 빌런핑", "장난기 가득하지만 속마음은 따뜻한 요정!", "장난감 뿅망치", "웃음 장난", "깜짝 놀래키기, 숨바꼭질", "지루한 오후", "히히~ 날 찾아냈다니 대단한데!", "star"),
    "Egoping": ("욕심쟁이 빌런핑", "강한 마법으로 도전을 좋아하던 보라빛 요정!", "삼지창", "욕심의 회오리", "화려한 무대, 빛나는 보석", "약속 어기기", "흥! 이제부터는 나도 다정한 친구 해볼래!", "cake"),
    "Joahping": ("친절의 티니핑", "다정하고 상냥하게 친구를 도와주는 에메랄드 요정!", "보석 머리빗", "따뜻한 친절", "동물 돌보기, 예쁘게 빗기", "친구와 싸우는 일", "조아조아~ 언제나 네 편이야!", "cotton"),
    "Teeheeping": ("웃음의 티니핑", "장난과 모험으로 깔깔 웃음을 주는 루비 요정!", "꽃가루 폭죽", "하하호호 웃음", "신나는 놀이, 폭죽 터뜨리기", "울적한 분위기", "방글방글 웃으면 기분이 최고야!", "macaron"),
    "Trustping": ("믿음의 티니핑", "순수하고 초코볼을 사랑하는 사파이어 요정!", "우산", "든든한 믿음", "초코볼, 친구와의 약속", "거짓말", "믿어~ 난 널 언제나 믿어!", "cake"),
    "Maskping": ("수수께끼 가면핑", "가면 뒤에 비밀을 간직한 미스터리 요정!", "비밀 열쇠", "가면 변신", "조용한 달빛, 비밀 편지", "들키는 것", "후훗, 내 진짜 모습은 비밀이야!", "star"),
    "Onlyping": ("헌신의 티니핑", "흑진주를 품고 소중한 친구를 지키는 요정!", "마법 비녀", "헌신의 빛", "소중한 단짝, 차분한 음악", "배신", "네가 원한다면 뭐든지 다해줄게!", "macaron"),
    "Okeydokeyping": ("평화의 티니핑", "미소와 양보로 모두를 감싸주는 겨울 요정!", "눈사람 인형", "평화의 눈송이", "눈 놀이, 따뜻한 대화", "다투는 소리", "꾸래꾸래~ 우리 사이좋게 지내자!", "cotton"),
    "Nanaping": ("열정의 티니핑", "자신감 넘치고 불꽃처럼 도전하는 햇빛 요정!", "손거울", "열정의 빛", "반짝이는 도전, 응원하기", "느긋하게 기다리기", "나나핑한테 맡겨! 무조건 멋지게 해낼게!", "cake"),
    "Trueping": ("솔직함의 티니핑", "조금 투덜대도 누구보다 솔직한 구름 요정!", "솜사탕", "솔직 구름", "솔직한 이야기, 솜사탕 먹기", "빙빙 돌려 말하기", "솔직히 말하면 너랑 노는 게 제일 좋아!", "cotton"),
    "Luckyping": ("행운의 티니핑", "엉뚱하지만 위대한 기적을 부르는 레전드 요정!", "행운 열쇠 지팡이", "행운 팡팡", "클로버 찾기, 깜짝 선물", "불운한 실수", "럭키~ 오늘은 행운이 팡팡 터질 거야!", "macaron"),
    "Shashaping": ("긍정의 티니핑", "아이스크림처럼 달콤하고 긍정적인 로열 요정!", "아이스크림 콘 모자", "샤랄라 웃음", "아이스크림, 친구 이야기 듣기", "좌절하기", "괜찮아 샤샤~ 웃으면 다 잘될 거야!", "macaron"),
    "Fluffyping": ("순수함의 티니핑", "솜사탕처럼 몽글몽글하고 착한 로열 요정!", "구름 요술봉", "폭신폭신 구름", "솜사탕, 구름 위 낮잠", "나쁜 장난", "포실포실~ 기분이 솜사탕처럼 달콤해!", "cotton"),
    "Jellyping": ("즐거움의 티니핑", "통통 튀는 에너지로 놀이를 만드는 젤리 요정!", "통통 공", "탱글탱글 점프", "트램펄린, 달콤한 젤리", "가만히 앉아 있기", "말랑말랑~ 신나게 뛰어놀자!", "star"),
    "Sweetping": ("달콤함의 티니핑", "전설의 달콤한 힘으로 세상을 녹이는 요정!", "달콤 마법 지팡이", "영원의 달콤함", "사탕 정원, 따뜻한 미소", "너무 짠 맛", "달콤하게 빛나는 마법을 걸어줄게!", "cake"),
    "Tangyping": ("상쾌함의 티니핑", "톡 쏘는 새콤함으로 기운을 북돋는 레전드 요정!", "별 모양 지팡이", "상쾌한 별빛", "상큼한 레모네이드, 춤", "답답한 분위기", "새콤상콤! 기분이 번쩍 깨어날 거야!", "star"),
    "Puffping": ("호기심 빌런핑", "풍선껌을 크게 불어 하늘을 나는 장난꾸러기!", "풍선껌 기계", "커다란 풍선껌", "풍선껌 불기, 신기한 보물", "빼앗기는 것", "뿌뿌~ 내 풍선껌 엄청 크지?", "cotton"),
    "Shimmerping": ("치유의 티니핑", "부드러운 선율로 마음을 달래주는 별빛 요정!", "플루트", "치유의 별빛", "잔잔한 연주, 따뜻한 담요", "시끄러운 다툼", "빛나핑의 멜로디로 마음이 편해질 거야!", "cotton"),
    "Sparkleping": ("소원의 티니핑", "별빛 소원을 반짝이게 들어주는 로열 요정!", "별 요정 머리핀", "초롱초롱 소원", "별똥별 세기, 밤하늘 구경", "어둠 속 실수", "네 소원이 반짝반짝 이뤄지길 빌어줄게!", "star"),
    "Twinkleping": ("반짝임의 티니핑", "눈부신 빛으로 길을 비춰주는 로열 요정!", "인형 요정", "빤짝 섬광", "반짝이는 별, 친구와 수다", "흐린 날", "빤짝빤짝! 나랑 있으면 기분도 반짝!", "macaron"),
    "Princeping": ("그리움의 티니핑", "우주별 마을을 지키는 씩씩한 왕자 요정!", "마법 지팡이", "별빛 수호", "유니콘과 비행, 별 지도", "친구가 위험한 일", "언제나 널 지켜줄게, 내 손을 잡아!", "star"),
    "Auroraping": ("약속의 티니핑", "밤하늘 오로라처럼 아름다운 전설의 요정!", "별빛 활과 화살", "약속의 오로라", "별빛 노래, 밤하늘 오로라", "깨진 약속", "소중한 약속은 오로라처럼 영원히 빛나!", "star"),
    "Graceping": ("우아함의 티니핑", "부드럽지만 강한 마음을 지닌 프린세스 요정!", "마법 지팡이", "우아한 발걸음", "리본 춤, 예쁜 드레스", "서두르는 실수", "사뿐사뿐 우아하게 걸어가 볼까?", "macaron"),
    "Claireping": ("아름다움의 티니핑", "화사한 미소로 왕국을 밝히는 프린세스 요정!", "마법 지팡이", "꽃빛 아름다움", "꽃다발 만들기, 반짝 거울", "먼지 묻은 거울", "오늘도 아름답게 빛나자 아름~!", "cake"),
    "Bonnyping": ("자신감의 티니핑", "당당한 에너지로 힘을 주는 프린세스 요정!", "마법 지팡이", "자신감 반짝임", "멋진 포즈, 친구 칭찬하기", "주눅 들기", "난 할 수 있어! 자신감을 가져 뽀니!", "cotton"),
    "Dianaping": ("영광의 티니핑", "눈부신 영광의 빛을 품은 레전드 티니핑!", "마법 거울", "다이아 영광", "왕관 가꾸기, 별빛 무도회", "흐릿한 조명", "영광의 빛이 네 길을 환하게 비출 거야!", "star"),
    "Eclipseping": ("비밀의 티니핑", "신비로운 밤의 힘을 지닌 레전드 티니핑!", "신비한 거울", "이클립스 그림자", "조용한 밤, 별자리 관측", "소란스러운 낮", "조용한 달빛 아래 비밀 이야기를 들려줄게.", "macaron"),
    "Lemonping": ("스포트라이트 티니핑", "상큼하게 무대의 주인공이 되는 스테이지 요정!", "스테이지 마이크", "레몬 스포트라이트", "화려한 조명, 신나는 춤", "꺼진 무대 조명", "자, 모두 나에게 집중해! 레몬핑 등장!", "star"),
    "Cherryping": ("성실함의 티니핑", "열심히 연습해서 완벽한 무대를 여는 요정!", "스테이지 마이크", "체리 하모니", "노래 연습, 달콤한 체리", "대충 연습하기", "열심히 연습한 노래, 들려줄게 체리!", "cake"),
    "Limeping": ("비트의 티니핑", "상쾌한 리듬으로 모두를 춤추게 하는 요정!", "스테이지 마이크", "라임 비트", "리듬 게임, 댄스 무대", "느린 박자", "라임 비트에 맞춰 하나 둘 셋 점프!", "cotton"),
    "Museping": ("영감의 티니핑", "아름다운 하프 선율로 노래를 만드는 레전드!", "황금 하프", "뮤즈의 선율", "작곡하기, 빛나는 무대", "깨진 화음", "너의 마음이 아름다운 노래가 될 거야!", "macaron"),
    "Divaping": ("전설의 디바핑", "신비로운 플루트로 무대를 물들이는 레전드!", "마법 플루트", "디바의 아리아", "클래식 연주, 커다란 무대", "서투른 박자", "내 음악이 시작되면 모두 숨을 죽여봐!", "star"),
}

SNACK_LIST = ["cake", "cotton", "star", "macaron"]

LIKES_TEMPLATES = [
    "{sym} 가득한 놀이, 친구들과 웃기",
    "{prop} 놀이, {snack_kr}",
    "반짝이는 {prop}, 신나는 소풍",
    "{sym} 나누기, 칭찬 스티커",
    "다정한 인사, {snack_kr}",
]

DISLIKES_TEMPLATES = [
    "친구와 다투는 일",
    "어지럽고 깜깜한 방",
    "심술궂은 거짓말",
    "너무 시끄러운 소음",
    "약속을 어기는 장난",
]

SNACK_KR = {
    "cake": "딸기 케이크",
    "cotton": "폭신한 솜사탕",
    "star": "반짝 별사탕",
    "macaron": "달콤 마카롱",
}


def api_call(params: dict) -> dict:
    qs = urllib.parse.urlencode(params)
    url = f"https://catchteenieping.fandom.com/api.php?{qs}&format=json"
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read())


def clean_wiki_field(raw: str) -> list[str]:
    if not raw:
        return []
    s = re.sub(r"<ref[^>]*>.*?</ref>", "", raw, flags=re.S)
    s = re.sub(r"<ref[^>]*/?>", "", s)
    s = re.sub(r"<br\s*/?>", "|", s, flags=re.I)
    s = re.sub(r"\[\[[^|\]]*\|([^\]]+)\]\]", r"\1", s)
    s = re.sub(r"\[\[([^\]]+)\]\]", r"\1", s)
    s = re.sub(r"\{\{[^}]+\}\}", "", s)
    s = re.sub(r"\([^)]*\)", "", s)
    parts = [p.strip(" ,;.") for p in s.split("|")]
    return [p for p in parts if p]


def make_slug(text: str) -> str:
    s = text.lower().strip()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s


def lighten_hex(hex_color: str, amount: float = 0.86) -> str:
    hx = hex_color.lstrip("#")
    if len(hx) == 3:
        hx = "".join(c * 2 for c in hx)
    try:
        r, g, b = int(hx[0:2], 16) / 255.0, int(hx[2:4], 16) / 255.0, int(hx[4:6], 16) / 255.0
    except Exception:
        return "#FFE6F1"
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    nl = max(l, amount)
    ns = min(s, 0.72) if l < 0.25 else min(max(s, 0.35), 0.78)
    nr, ng, nb = colorsys.hls_to_rgb(h, nl, ns)
    return f"#{int(nr*255):02X}{int(ng*255):02X}{int(nb*255):02X}"


def get_name_root(kr_name: str) -> str:
    base = kr_name.split()[-1]
    if base.endswith("핑들"):
        return base[:-2]
    if base.endswith("핑"):
        return base[:-1]
    return base


def translate_concept(raw_concept: str) -> str:
    parts = clean_wiki_field(raw_concept)
    for p in parts:
        if p in CONCEPT_KR:
            return CONCEPT_KR[p]
    return "반짝임"


def translate_prop(raw_prop: str) -> str:
    parts = clean_wiki_field(raw_prop)
    for p in parts:
        if p in PROP_KR:
            return PROP_KR[p]
    return "요술 소품"


def determine_rarity_and_weight(season: int, section: str, page: str) -> tuple[str, float]:
    sec_low = section.lower()
    if page == "Heartsping" or "legend" in sec_low:
        return ("legend", 1.0)
    if sec_low.startswith("royal") or sec_low.startswith("prince"):
        w = POPULAR_ROYAL_LOWER_WEIGHT.get(page, 1.0)
        return ("royal", w)
    if "villain" in sec_low or "supporting" in sec_low or "others" in sec_low or page in RARE_REGULARS:
        return ("rare", 1.0)
    return ("common", 1.0)


def download_and_convert_image(item: tuple[str, str, Path]) -> tuple[str, bool, str]:
    char_id, url, dest = item
    if dest.exists() and dest.stat().st_size > 200:
        return (char_id, True, "cached")
    last_err = ""
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=20) as resp:
                raw = resp.read()
            img = Image.open(io.BytesIO(raw)).convert("RGBA")
            img.thumbnail((300, 300), Image.Resampling.LANCZOS)
            dest.parent.mkdir(parents=True, exist_ok=True)
            img.save(dest, format="WEBP", quality=80, method=6)
            return (char_id, True, f"{dest.stat().st_size}B")
        except Exception as e:
            last_err = str(e)
            time.sleep(0.6 * (attempt + 1))
    return (char_id, False, last_err)


def create_pwa_icons(heartsping_path: Path) -> None:
    ICON_DIR.mkdir(parents=True, exist_ok=True)
    sprite = Image.open(heartsping_path).convert("RGBA")

    def render_icon(size: int) -> Image.Image:
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        draw = ImageDraw.Draw(canvas)
        # Smooth pastel pink to lavender diagonal gradient
        for y in range(size):
            t = y / max(size - 1, 1)
            r = int(255 * (1 - t) + 199 * t)
            g = int(126 * (1 - t) + 150 * t)
            b = int(186 * (1 - t) + 255 * t)
            draw.line([(0, y), (size, y)], fill=(r, g, b, 255))

        # Apply rounded mask
        mask = Image.new("L", (size, size), 0)
        md = ImageDraw.Draw(mask)
        md.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.24), fill=255)
        canvas.putalpha(mask)

        # Glossy white inner circle pedestal
        pad = int(size * 0.11)
        cd = ImageDraw.Draw(canvas)
        cd.ellipse([pad, pad, size - pad, size - pad], fill=(255, 245, 250, 235), outline=(255, 255, 255, 255), width=max(2, size // 48))

        # Paste Heartsping centered
        sp = sprite.copy()
        target = int(size * 0.72)
        sp.thumbnail((target, target), Image.Resampling.LANCZOS)
        ox = (size - sp.width) // 2
        oy = (size - sp.height) // 2
        canvas.alpha_composite(sp, (ox, oy))
        return canvas

    render_icon(512).save(ICON_DIR / "icon-512.png", format="PNG")
    render_icon(192).save(ICON_DIR / "icon-192.png", format="PNG")
    render_icon(64).save(ICON_DIR / "favicon.png", format="PNG")
    print("Generated PWA icons: icon-512.png, icon-192.png, favicon.png")


def main() -> None:
    print("1) Fetching Seasons 1-7 roster lists from Catch! Teenieping Wiki...")
    entries = []
    for s in range(1, 8):
        wt = api_call({"action": "parse", "page": f"List_of_Teeniepings/Season_{s}", "prop": "wikitext"})["parse"]["wikitext"]["*"]
        sec = "Regular"
        for block in re.split(r"\n(?===+|\|-)", wt):
            bs = block.strip()
            hm = re.match(r"==+\s*(.+?)\s*==+", bs)
            if hm:
                sec = re.sub(r"\[\[[^|\]]*\|([^\]]+)\]\]|\[\[([^\]]+)\]\]", lambda m: m.group(1) or m.group(2), hm.group(1)).strip()
                continue
            if not bs.startswith("|-"):
                continue
            fm = re.search(r"\[\[File:([^|\]]+\.(?:png|webp|jpg|jpeg))", bs, re.I)
            if not fm:
                continue
            m_cell = re.search(r"^\|\-\s*\n\|([^\n]+)", bs)
            if not m_cell:
                continue
            nm = re.search(r"\[\[([^|\]]+)(?:\|([^\]]+))?\]\]", m_cell.group(1))
            if not nm:
                continue
            entries.append({
                "season": s,
                "section": sec,
                "page": nm.group(1).strip(),
                "display_en": (nm.group(2) or nm.group(1)).strip(),
                "file": fm.group(1).strip(),
            })

    print(f"   Found {len(entries)} entries across Seasons 1-7.")

    print("2) Batch-fetching character infobox wikitext...")
    unique_pages = sorted(set(e["page"] for e in entries))
    info = {}
    for i in range(0, len(unique_pages), 50):
        chunk = unique_pages[i:i + 50]
        res = api_call({"action": "query", "prop": "revisions", "rvprop": "content", "rvslots": "main", "titles": "|".join(chunk), "redirects": "1"})
        redir = {r["from"]: r["to"] for r in res["query"].get("redirects", [])}
        by_t = {p["title"]: p["revisions"][0]["slots"]["main"]["*"] for p in res["query"]["pages"].values() if "revisions" in p}
        for t in chunk:
            wt = by_t.get(redir.get(t, t), "")
            def getf(k: str) -> str:
                m = re.search(rf"^\|\s*{k}\s*=\s*(.*?)(?=\n\s*\||\n\s*\}}\}})", wt, re.M | re.S)
                return m.group(1).strip() if m else ""
            kr = re.search(r"\{\{KR\|([^|}]+)", wt)
            col = re.search(r"\|\s*color\s*=\s*(#[0-9a-fA-F]{3,6})", wt)
            info[t] = {
                "kr": kr.group(1).strip() if kr else "",
                "color": col.group(1).upper() if col else "#FF8DC7",
                "concept": getf("concept"),
                "prop": getf("prop"),
            }

    print("3) Batch-fetching imageinfo URLs...")
    files = [e["file"] for e in entries]
    img_urls: dict[str, str] = {}
    for i in range(0, len(files), 50):
        chunk = ["File:" + f for f in files[i:i + 50]]
        res = api_call({"action": "query", "prop": "imageinfo", "iiprop": "url", "iiurlwidth": "320", "titles": "|".join(chunk)})
        norm = {n["to"]: n["from"] for n in res["query"].get("normalized", [])}
        for p in res["query"]["pages"].values():
            ii = p.get("imageinfo")
            if ii:
                u = ii[0].get("thumburl") or ii[0].get("url")
                if u:
                    t = p["title"]
                    img_urls[t] = u
                    if t in norm:
                        img_urls[norm[t]] = u

    print("4) Building 100% pure-Korean dataset records...")
    dataset = []
    download_jobs = []
    seen_ids = set()

    for idx, e in enumerate(entries):
        s = e["season"]
        page = e["page"]
        sec = e["section"]
        meta = info[page]
        raw_kr = meta["kr"]
        if not raw_kr:
            raise ValueError(f"Missing Korean name for {page}")

        slug = make_slug(page)
        cid = f"s{s}-{slug}"
        if cid in seen_ids:
            cid = f"{cid}-{idx}"
        seen_ids.add(cid)

        color = meta["color"]
        if len(color) == 4:
            color = "#" + "".join(c * 2 for c in color[1:])
        bg_color = lighten_hex(color, 0.89)
        rarity, weight = determine_rarity_and_weight(s, sec, page)
        fav_snack = SNACK_LIST[idx % len(SNACK_LIST)]

        sym_word = translate_concept(meta["concept"])
        prop_kr = translate_prop(meta["prop"])
        sym_emoji = SYMBOL_EMOJI.get(sym_word, "✨")
        root = get_name_root(raw_kr)

        if page == "Heartsping":
            kr_name, subtitle, prop_kr, magic, likes, dislikes, catchphrase, fav_snack = HEARTSPING_SEASONS[s]
            symbol = f"사랑 {sym_emoji}"
            personality = "다정하고 친구를 아끼는 사랑둥이"
            secret_lines = [
                "항상 웃으며 응원해줘서 정말 고마워 츄~!",
                "너와 함께하는 매일이 마법처럼 반짝여 츄!",
                "영원히 최고의 단짝 프린세스로 함께하자 츄!",
            ]
        elif page in CURATED_PROFILES:
            subtitle, personality, prop_override, magic, likes, dislikes, catchphrase, fav_snack = CURATED_PROFILES[page]
            kr_name = MULTI_SEASON_NAMES.get((s, page), raw_kr)
            prop_kr = prop_override
            symbol = f"{sym_word} {sym_emoji}"
            secret_lines = [
                f"{root}~ 너랑 이야기하면 기분이 정말 좋아져!",
                f"오늘의 비밀 선물! {magic} 힘을 듬뿍 나눠줄게!",
                f"이모션 왕국에서도 제일 소중한 단짝 친구야!",
            ]
        else:
            kr_name = MULTI_SEASON_NAMES.get((s, page), raw_kr)
            subtitle = f"{sym_word}의 티니핑"
            symbol = f"{sym_word} {sym_emoji}"
            magic = f"{sym_word}의 반짝 마법"
            snack_label = SNACK_KR[fav_snack]
            likes = LIKES_TEMPLATES[idx % len(LIKES_TEMPLATES)].format(sym=sym_word, prop=prop_kr, snack_kr=snack_label)
            dislikes = DISLIKES_TEMPLATES[idx % len(DISLIKES_TEMPLATES)]
            if "Prince" in sec:
                personality = "씩씩하고 멋지게 친구들을 지키는 왕자님"
            elif "Royal" in sec:
                personality = "반짝이는 마음으로 팀을 이끄는 로열 요정"
            elif "Legend" in sec:
                personality = "특별한 힘을 품은 전설의 요정"
            elif "Villain" in sec:
                personality = "장난꾸러기지만 친구가 되면 정말 든든해!"
            else:
                personality = f"{sym_word} 매력이 가득한 귀여운 요정"
            catchphrase = f"{root}~ {root}! 나랑 같이 신나게 놀자!"
            secret_lines = [
                f"{root}~ 쓰다듬어줘서 고마워! 기분이 최고야!",
                f"{SNACK_KR[fav_snack]} 나눠 먹으면 더 친해질 것 같아!",
                f"이제 넌 내 세상에서 제일 소중한 베스트 프렌드야!",
            ]

        lines = [
            catchphrase,
            f"내 보물 소품은 {prop_kr}이야!",
            f"{sym_word} 마법이 필요하면 언제든 불러줘!",
            f"오늘도 반짝반짝 행복한 하루 보내자!",
        ]

        record = {
            "id": cid,
            "dexNo": idx + 1,
            "name": kr_name,
            "baseName": raw_kr,
            "subtitle": subtitle,
            "season": s,
            "seasonName": SEASON_NAMES[s],
            "seasonTitle": SEASON_FULL_TITLES[s],
            "rarity": rarity,
            "weight": weight,
            "color": color,
            "bgColor": bg_color,
            "image": f"images/teeniepings/{cid}.webp",
            "symbol": symbol,
            "emoji": sym_emoji,
            "prop": prop_kr,
            "magic": magic,
            "personality": personality,
            "likes": likes,
            "dislikes": dislikes,
            "favSnack": fav_snack,
            "catchphrase": catchphrase,
            "lines": lines,
            "secretLines": secret_lines,
        }

        # Strict pure-Korean validation: NO ASCII letters or wiki markup in user-facing fields
        check_fields = ["name", "baseName", "subtitle", "seasonName", "seasonTitle", "symbol", "prop", "magic", "personality", "likes", "dislikes", "catchphrase"]
        for cf in check_fields:
            val = str(record[cf])
            if re.search(r"[A-Za-z]", val) or "[[" in val or "{{" in val or "<br" in val.lower():
                raise ValueError(f"Non-Korean or raw markup in {cid}.{cf}: {val!r}")
        for lst_field in ["lines", "secretLines"]:
            for val in record[lst_field]:
                if re.search(r"[A-Za-z]", val) or "[[" in val or "{{" in val:
                    raise ValueError(f"Non-Korean or raw markup in {cid}.{lst_field}: {val!r}")

        dataset.append(record)

        url = img_urls.get("File:" + e["file"]) or img_urls.get("File:" + e["file"].replace("_", " "))
        if not url:
            raise ValueError(f"Missing image URL for {e['file']}")
        download_jobs.append((cid, url, IMG_DIR / f"{cid}.webp"))

    DATA_OUT.parent.mkdir(parents=True, exist_ok=True)
    DATA_OUT.write_text(json.dumps(dataset, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"   Saved {len(dataset)} pure-Korean records to {DATA_OUT}")

    # Verify rarity distribution across every season
    for s in range(1, 8):
        se = [r for r in dataset if r["season"] == s]
        counts = {k: sum(1 for r in se if r["rarity"] == k) for k in ("common", "rare", "royal", "legend")}
        print(f"   S{s} ({len(se)}): {counts}")
        assert all(counts[k] >= 1 for k in ("common", "rare", "royal", "legend")), f"Missing tier in S{s}: {counts}"

    print("5) Downloading & optimizing all 179 images to transparent WebP...")
    failures = []
    ok_count = 0
    with ThreadPoolExecutor(max_workers=8) as pool:
        futs = [pool.submit(download_and_convert_image, job) for job in download_jobs]
        for fut in as_completed(futs):
            cid, ok, msg = fut.result()
            if ok:
                ok_count += 1
            else:
                failures.append((cid, msg))
    total_size = sum(p.stat().st_size for p in IMG_DIR.glob("*.webp"))
    print(f"   Downloaded {ok_count}/{len(download_jobs)} WebP sprites ({total_size/1024/1024:.2f} MB total).")
    if failures:
        print("   FAILURES:", failures)
        raise SystemExit(1)

    print("6) Generating PWA icons...")
    create_pwa_icons(IMG_DIR / "s1-heartsping.webp")
    print("DONE!")


if __name__ == "__main__":
    main()
