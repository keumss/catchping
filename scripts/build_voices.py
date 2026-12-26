#!/usr/bin/env python3
"""
Generate Microsoft Neural Korean MP3 voice clips for all 179 Catch! Teenieping
characters (public/audio/chars/<id>.mp3) and 10 UI/gacha/quiz/attendance prompts
(public/audio/ui/<key>.mp3) using edge-tts.
"""
from __future__ import annotations

import asyncio
import json
import re
from pathlib import Path
import edge_tts

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "src" / "data" / "teeniepings.json"
RAW_WIKI_PATH = Path("/tmp/raw_teeniepings.json")
CHAR_DIR = ROOT / "public" / "audio" / "chars"
UI_DIR = ROOT / "public" / "audio" / "ui"

FEMALE_VOICE = "ko-KR-SunHiNeural"
MALE_VOICE = "ko-KR-InJoonNeural"

GENTLE_FEMALE_NAMES = {
    "오로라핑", "이클립스핑", "차차핑", "사뿐핑", "아름핑",
    "빛나핑", "꾸래핑", "다이아나핑", "뮤즈핑", "디바핑",
    "포실핑", "프린세스 포실핑", "토닥핑", "포근핑", "이슬핑", "슈슈핑", "쿨쿨핑",
}

KNOWN_MALE_NAMES = {
    "바로핑", "아자핑", "믿어핑", "솔찌핑", "키키핑", "부투핑", "깜빡핑",
    "차나핑", "따라핑", "무셔핑", "떠벌핑", "화나핑", "시러핑", "덜덜핑",
    "그림핑", "무거핑", "꺼꿀핑", "씽씽핑", "코자핑", "플라핑", "노라핑",
    "노리핑", "똑똑핑", "꽁꽁핑", "찌릿핑", "홀로핑", "쪼꼼핑", "짝짝핑",
    "뚝딱핑", "빨리핑", "고쳐핑", "꼼딱핑", "뿌뿌핑", "와플핑", "왕자핑",
    "샤를핑", "트롯핑", "깨굴핑", "젠틀핑", "아서핑",
}

UI_CLIPS: list[tuple[str, str, str, str, str]] = [
    ("catch_single", "짜잔! 티니핑을 캐치했어요!", FEMALE_VOICE, "+4%", "+12Hz"),
    ("catch_royal", "반짝반짝! 로열 티니핑을 캐치했어요!", FEMALE_VOICE, "+3%", "+12Hz"),
    ("catch_legend", "와아! 대박! 전설의 레전드 티니핑이 나타났어요!", FEMALE_VOICE, "+3%", "+14Hz"),
    ("catch_multi", "와아! 티니핑 다섯 명을 한꺼번에 만났어요!", FEMALE_VOICE, "+4%", "+12Hz"),
    ("quiz_silhouette", "이 검은 그림자의 티니핑 이름은 무엇일까요?", FEMALE_VOICE, "+2%", "+8Hz"),
    ("quiz_magic", "힌트를 잘 보고 어떤 티니핑인지 맞혀보세요!", FEMALE_VOICE, "+2%", "+8Hz"),
    ("quiz_correct", "딩동댕! 정답이에요! 정말 잘했어요!", FEMALE_VOICE, "+4%", "+12Hz"),
    ("quiz_wrong", "아쉬워요! 다음 문제에 다시 도전해 봐요!", FEMALE_VOICE, "+2%", "+8Hz"),
    ("attendance_claim", "출석 도장 꾹! 오늘의 선물을 받았어요!", FEMALE_VOICE, "+4%", "+12Hz"),
    ("milestone_claim", "축하해요! 누적 출석 특별 선물을 받았어요!", FEMALE_VOICE, "+3%", "+13Hz"),
]


def strip_emojis(text: str) -> str:
    s = re.sub(r"[\U0001F300-\U0001FAFF\u2600-\u27BF\uFE0F]", "", text)
    s = re.sub(r"[~]+", " ", s)
    s = re.sub(r"\s+", " ", s)
    return s.strip()


def load_male_kr_names() -> set[str]:
    males = set(KNOWN_MALE_NAMES)
    if RAW_WIKI_PATH.exists():
        try:
            raw = json.loads(RAW_WIKI_PATH.read_text(encoding="utf-8"))
            for row in raw:
                gender = str(row.get("gender", "")).lower()
                kr = str(row.get("kr", "")).strip()
                if kr and "male" in gender and "female" not in gender:
                    males.add(kr)
        except Exception as e:
            print(f"Warning: could not parse {RAW_WIKI_PATH}: {e}")
    return males


def pick_voice_params(rec: dict, male_names: set[str]) -> tuple[str, str, str]:
    base_name = rec.get("baseName", rec["name"])
    name = rec["name"]
    rarity = rec.get("rarity", "common")

    if base_name in male_names or name in male_names:
        return (MALE_VOICE, "+4%", "+12Hz")
    if name in GENTLE_FEMALE_NAMES or base_name in GENTLE_FEMALE_NAMES:
        return (FEMALE_VOICE, "+0%", "+5Hz")
    if "하츄핑" in name or rarity in ("legend", "royal"):
        return (FEMALE_VOICE, "+3%", "+12Hz")
    return (FEMALE_VOICE, "+4%", "+10Hz")


async def synth_one(
    sem: asyncio.Semaphore,
    out_path: Path,
    text: str,
    voice: str,
    rate: str,
    pitch: str,
) -> tuple[str, bool, str]:
    if out_path.exists() and out_path.stat().st_size > 1000:
        return (out_path.name, True, "cached")

    async with sem:
        last_err = ""
        for attempt in range(3):
            try:
                communicate = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
                await communicate.save(str(out_path))
                if out_path.exists() and out_path.stat().st_size > 1000:
                    return (out_path.name, True, f"{out_path.stat().st_size}B")
                last_err = "file too small"
            except Exception as e:
                last_err = str(e)
                await asyncio.sleep(0.8 * (2 ** attempt))
        return (out_path.name, False, last_err)


async def main() -> None:
    CHAR_DIR.mkdir(parents=True, exist_ok=True)
    UI_DIR.mkdir(parents=True, exist_ok=True)

    records = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    male_names = load_male_kr_names()
    print(f"Loaded {len(records)} characters ({len(male_names)} male names tracked).")

    sem = asyncio.Semaphore(6)
    tasks = []

    for rec in records:
        voice, rate, pitch = pick_voice_params(rec, male_names)
        spoken = strip_emojis(f"{rec['name']}! {rec['catchphrase']}")
        tasks.append(synth_one(sem, CHAR_DIR / f"{rec['id']}.mp3", spoken, voice, rate, pitch))

    for key, text, voice, rate, pitch in UI_CLIPS:
        tasks.append(synth_one(sem, UI_DIR / f"{key}.mp3", text, voice, rate, pitch))

    print(f"Synthesizing {len(tasks)} neural Korean MP3 clips...")
    results = await asyncio.gather(*tasks)

    failures = [r for r in results if not r[1]]
    ok_count = len(results) - len(failures)
    char_bytes = sum(p.stat().st_size for p in CHAR_DIR.glob("*.mp3"))
    ui_bytes = sum(p.stat().st_size for p in UI_DIR.glob("*.mp3"))
    total_mb = (char_bytes + ui_bytes) / (1024 * 1024)

    print(f"Done: {ok_count}/{len(results)} clips ready.")
    print(f"  chars: {len(list(CHAR_DIR.glob('*.mp3')))} files ({char_bytes / 1024 / 1024:.2f} MB)")
    print(f"  ui:    {len(list(UI_DIR.glob('*.mp3')))} files ({ui_bytes / 1024:.1f} KB)")
    print(f"  total: {total_mb:.2f} MB")

    if failures:
        print("FAILURES:", failures)
        raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(main())
