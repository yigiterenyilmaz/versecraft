"""Versecraft aligner: song + time range -> word-level lyric timings with emphasis scores.

Usage:
  python align.py --song SONG --start 45 --end 75 --out words.json
                  [--lyrics lyrics.txt] [--artist A] [--title T] [--lang en]
                  [--ffmpeg PATH] [--model large-v3-turbo] [--device cuda|cpu]

Steps:
  1. cut [start - pad, end + pad] from the song and separate vocals with Demucs
  2. transcribe the vocals roughly with Whisper (only to locate the lyrics)
  3. get the lyrics text: --lyrics file, else LRCLIB (artist/title from args, tags or file name)
  4. find which lyric words are actually sung in the range (fuzzy match against the transcript)
  5. force-align exactly those words to the vocals (stable-ts), so no word is missed or invented
  6. measure every word (length, loudness, beat, position) and score how strongly it is stressed
All times in the output are seconds from the start of the range.
"""
import argparse
import difflib
import json
import os
import re
import shutil
import subprocess
import sys
import unicodedata
import urllib.parse
import urllib.request

import numpy as np

os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")

SR_SEP = 44100
SR_ASR = 16000
PAD_PRE = 1.0
PAD_POST = 0.6
UA = "Versecraft/0.1 (open-source lyric video tool)"

STOP = set("""
a an the and or but so to of in on at by for from with as is are was were be been am i me my you your
he she it its we our they them their this that these those do does did not no yes oh ooh ah uh yeah
just than then there here what when where who how all can could would should will i'm you're it's
don't can't won't im youre dont cant wont ill i'll we're they're gonna wanna
ve ile da de ki mi mı mu mü bu şu o ben sen biz siz onlar ama fakat için gibi daha çok en bir her ne
""".split())


def log(*a):
    print("[align]", *a, file=sys.stderr, flush=True)


# ---------------------------------------------------------------- audio io
def ffmpeg_bin(arg):
    for cand in (arg, os.environ.get("VERSECRAFT_FFMPEG"), shutil.which("ffmpeg")):
        if cand and os.path.exists(cand):
            return cand
    sys.exit("ffmpeg not found: pass --ffmpeg or set VERSECRAFT_FFMPEG")


def load_audio(ff, path, sr, ch, start=None, dur=None):
    cmd = [ff, "-v", "error", "-nostdin"]
    if start is not None:
        cmd += ["-ss", f"{max(0.0, start):.3f}"]
    cmd += ["-i", path]
    if dur is not None:
        cmd += ["-t", f"{dur:.3f}"]
    cmd += ["-vn", "-ac", str(ch), "-ar", str(sr), "-f", "f32le", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    a = np.frombuffer(raw, dtype=np.float32)
    return a.reshape(-1, ch).T.copy() if ch > 1 else a.copy()


def read_tags(ff, path):
    out = subprocess.run([ff, "-v", "error", "-nostdin", "-i", path, "-f", "ffmetadata", "-"],
                         capture_output=True).stdout.decode("utf-8", "replace")
    tags = {}
    for line in out.splitlines():
        if "=" in line and not line.startswith(";"):
            k, v = line.split("=", 1)
            tags[k.strip().lower()] = v.strip()
    return tags


def song_duration(ff, path):
    err = subprocess.run([ff, "-v", "info", "-nostdin", "-i", path], capture_output=True).stderr.decode("utf-8", "replace")
    m = re.search(r"Duration: (\d+):(\d+):(\d+\.\d+)", err)
    return int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3]) if m else None


# ---------------------------------------------------------------- vocals
def separate_vocals(mix, device):
    import torch
    from demucs.apply import apply_model
    from demucs.pretrained import get_model
    log("demucs: separating vocals")
    model = get_model("htdemucs")
    model.eval()
    wav = torch.from_numpy(mix)
    ref = wav.mean(0)
    mean, std = ref.mean(), ref.std() + 1e-8
    wav = (wav - mean) / std
    with torch.no_grad():
        src = apply_model(model, wav[None], device=device, split=True, overlap=0.25, progress=False)[0]
    src = src * std + mean
    voc = src[model.sources.index("vocals")].cpu().numpy()
    return voc.mean(0)  # mono, SR_SEP


def resample(x, sr_from, sr_to):
    import librosa
    return librosa.resample(x, orig_sr=sr_from, target_sr=sr_to).astype(np.float32)


# ---------------------------------------------------------------- text
def norm(w):
    w = unicodedata.normalize("NFKC", w).lower()
    w = w.replace("’", "'").replace("`", "'")
    return re.sub(r"[^\w']+", "", w).strip("'")


def tokenize_lines(text):
    lines = []
    for raw in text.splitlines():
        raw = re.sub(r"^\[[\d:.]+\]", "", raw).strip()          # LRC time tags
        raw = re.sub(r"\[[^\]]*\]|\([^)]*:\)", "", raw).strip()  # [Chorus] style labels
        if not raw:
            continue
        toks = [t for t in raw.split() if norm(t)]
        if toks:
            lines.append(toks)
    return lines


# ---------------------------------------------------------------- lyrics source
def http_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception as e:  # 404 or offline
        log("lrclib:", type(e).__name__, getattr(e, "code", ""))
        return None


def lrclib(artist, title, duration):
    if not title:
        return None
    q = {"track_name": title}
    if artist:
        q["artist_name"] = artist
    if artist and duration:
        hit = http_json("https://lrclib.net/api/get?" + urllib.parse.urlencode({**q, "duration": round(duration)}))
        if hit and (hit.get("plainLyrics") or hit.get("syncedLyrics")):
            return hit
    res = http_json("https://lrclib.net/api/search?" + urllib.parse.urlencode(q)) or []
    if not res and artist:
        res = http_json("https://lrclib.net/api/search?" + urllib.parse.urlencode({"q": f"{artist} {title}"})) or []
    res = [r for r in res if (r.get("plainLyrics") or r.get("syncedLyrics")) and not r.get("instrumental")]
    if not res:
        return None
    if duration:
        res.sort(key=lambda r: abs((r.get("duration") or 0) - duration))
    return res[0]


def guess_artist_title(args, tags, song):
    artist = args.artist or tags.get("artist") or tags.get("album_artist")
    title = args.title or tags.get("title")
    if not title:
        stem = os.path.splitext(os.path.basename(song))[0]
        stem = re.sub(r"[\(\[].*?[\)\]]", "", stem)
        stem = re.sub(r"(?i)\b(official|lyrics?|audio|video|hd|4k|remaster(ed)?|sped up|slowed)\b", "", stem)
        parts = re.split(r"\s+[-–—]\s+|\s*_-_\s*", stem, maxsplit=1)
        if len(parts) == 2:
            artist = artist or parts[0].strip()
            title = parts[1].strip()
        else:
            title = stem.strip(" -_")
    return artist, title


# ---------------------------------------------------------------- whisper
def load_whisper(name, device):
    import stable_whisper
    log(f"whisper: loading {name} on {device}")
    return stable_whisper.load_model(name, device=device)


def transcribe(model, audio16, lang):
    res = model.transcribe(audio16, language=lang, word_timestamps=True, vad=False,
                           condition_on_previous_text=False, verbose=None,
                           temperature=(0.0, 0.2, 0.4))
    words = [{"text": w.word.strip(), "start": float(w.start), "end": float(w.end)}
             for w in res.all_words() if norm(w.word)]
    return words, res.language


def detect_lang(model, audio16):
    import whisper
    clip = whisper.pad_or_trim(audio16)
    mel = whisper.log_mel_spectrogram(clip, n_mels=model.dims.n_mels).to(model.device)
    _, probs = model.detect_language(mel)
    return max(probs, key=probs.get)


def locate(lines, heard):
    """Find which lyric words are sung in the clip. Returns (first, last) flat indices or None."""
    flat = [norm(t) for ln in lines for t in ln]
    hw = [norm(w["text"]) for w in heard]
    if not flat or not hw:
        return None
    sm = difflib.SequenceMatcher(None, flat, hw, autojunk=False)
    blocks = [b for b in sm.get_matching_blocks() if b.size]
    if not blocks:
        return None
    # lyrics repeat (chorus): pick the densest run of matches, not the first one
    best, best_score = None, -1
    for i, b0 in enumerate(blocks):
        score, last = 0, b0
        for b in blocks[i:]:
            if b.a - (last.a + last.size) > 12:   # too big a jump in the lyrics: another part of the song
                break
            score += b.size
            last = b
        if score > best_score:
            best_score, best = score, (b0, last)
    if best_score < max(2, int(len(hw) * 0.25)):
        return None
    b0, b1 = best
    first, last = b0.a, b1.a + b1.size - 1
    # heard words before the first match / after the last one are lyric words just outside the matched run
    first = max(0, first - min(b0.b, 6))
    last = min(len(flat) - 1, last + min(len(hw) - (b1.b + b1.size), 6))
    return first, last


def slice_lines(lines, first, last):
    out, k = [], 0
    for ln in lines:
        keep = [t for j, t in enumerate(ln) if first <= k + j <= last]
        k += len(ln)
        if keep:
            out.append(keep)
    return out


def force_align(model, audio16, lines, lang):
    text = "\n".join(" ".join(ln) for ln in lines)
    res = model.align(audio16, text, language=lang, original_split=True, verbose=None)
    got = [w for w in res.all_words() if norm(w.word)]
    toks = [t for ln in lines for t in ln]
    words = []
    gi = 0
    for t in toks:  # map back by order, tolerating tokens stable-ts merged or split
        nt = norm(t)
        best = None
        for j in range(gi, min(gi + 4, len(got))):
            if norm(got[j].word) == nt or nt.startswith(norm(got[j].word)) or norm(got[j].word).startswith(nt):
                best = j
                break
        if best is None and gi < len(got):
            best = gi
        if best is None:
            words.append({"text": t, "start": None, "end": None})
            continue
        words.append({"text": t, "start": float(got[best].start), "end": float(got[best].end)})
        gi = best + 1
    return words


# ---------------------------------------------------------------- features
def clean_times(words, total):
    known = [i for i, w in enumerate(words) if w["start"] is not None]
    if not known:
        step = total / max(1, len(words))
        for i, w in enumerate(words):
            w["start"], w["end"] = i * step, (i + 1) * step
        return
    for i, w in enumerate(words):  # interpolate unaligned words between neighbours
        if w["start"] is None:
            prev = next((words[j]["end"] for j in range(i - 1, -1, -1) if words[j]["start"] is not None), 0.0)
            nxt = next((words[j]["start"] for j in range(i + 1, len(words)) if words[j]["start"] is not None), total)
            w["start"], w["end"] = prev, max(prev + 0.1, min(nxt, prev + 0.4))
    t = 0.0
    for w in words:
        w["start"] = max(w["start"], t)
        w["end"] = max(w["end"], w["start"] + 0.08)
        t = w["end"]


def score_words(words, line_of, voc, mix, sr):
    import librosa
    hop = int(sr * 0.01)
    rms = librosa.feature.rms(y=voc, frame_length=hop * 4, hop_length=hop)[0]
    db = 20 * np.log10(rms + 1e-6)
    onset = librosa.onset.onset_strength(y=mix, sr=sr, hop_length=512)
    tempo, beats = librosa.beat.beat_track(onset_envelope=onset, sr=sr, hop_length=512, units="time")
    beats = np.asarray(beats, dtype=float)
    tempo = float(np.atleast_1d(tempo)[0]) if np.size(tempo) else 0.0

    def seg_db(a, b):
        i, j = int(a * 100), max(int(a * 100) + 1, int(b * 100))
        x = db[i:j]
        return float(np.mean(np.sort(x)[len(x) // 2:])) if len(x) else -80.0

    if not words:
        # nothing was sung in the range (or every word was dropped): no emphasis to compute
        return beats, tempo, {}
    for w in words:
        w["dur"] = w["end"] - w["start"]
        w["db"] = seg_db(w["start"], w["end"])
        w["beat"] = bool(len(beats) and np.min(np.abs(beats - w["start"])) < 0.07)
    durs = np.array([w["dur"] for w in words])
    dbs = np.array([w["db"] for w in words])
    z = lambda x, v: float((x - v.mean()) / (v.std() + 1e-6))
    lines = {}
    for i, w in enumerate(words):
        lines.setdefault(line_of[i], []).append(i)
    for li, idx in lines.items():
        med = float(np.median([words[i]["dur"] for i in idx]))
        for k, i in enumerate(idx):
            w = words[i]
            n = norm(w["text"])
            stop = n in STOP
            w["held"] = bool(w["dur"] >= max(0.55, 1.8 * med))
            s = 0.9 * z(w["dur"], durs) + 0.7 * z(w["db"], dbs)
            s += 0.35 if w["beat"] else 0
            s += 0.45 if k == len(idx) - 1 else 0
            s += -0.9 if stop else 0.5
            s += 0.2 if len(n) >= 5 else 0
            w["score"] = round(s, 3)
    scores = np.array([w["score"] for w in words])
    hi = np.quantile(scores, 0.8) if len(scores) > 4 else scores.max()
    for idx in lines.values():
        top = max(idx, key=lambda i: words[i]["score"])
        for i in idx:
            w = words[i]
            w["emph"] = 2 if (w["score"] >= hi and w["score"] > 0.8) else (1 if i == top and w["score"] > 0 else 0)
    line_db = {li: float(np.mean([words[i]["db"] for i in idx])) for li, idx in lines.items()}
    vals = np.array(list(line_db.values()))
    loud = {li: (v - vals.mean()) / (vals.std() + 1e-6) for li, v in line_db.items()}
    return beats, tempo, loud


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--song", required=True)
    ap.add_argument("--start", type=float, default=0.0)
    ap.add_argument("--end", type=float)
    ap.add_argument("--out", required=True)
    ap.add_argument("--lyrics")
    ap.add_argument("--artist")
    ap.add_argument("--title")
    ap.add_argument("--lang")
    ap.add_argument("--ffmpeg")
    ap.add_argument("--model", default=None)
    ap.add_argument("--device", default=None)
    args = ap.parse_args()

    import torch
    device = args.device or ("cuda" if torch.cuda.is_available() else "cpu")
    model_name = args.model or ("large-v3-turbo" if device == "cuda" else "small")
    ff = ffmpeg_bin(args.ffmpeg)
    total = song_duration(ff, args.song)
    start = max(0.0, args.start)
    end = args.end if args.end is not None else total
    if total:
        end = min(end, total)
    if end - start < 1:
        sys.exit("range is shorter than 1 second")
    seg = end - start
    pre = min(PAD_PRE, start)

    mix = load_audio(ff, args.song, SR_SEP, 2, start - pre, seg + pre + PAD_POST)
    voc = separate_vocals(mix, device)
    voc16 = resample(voc, SR_SEP, SR_ASR)
    clip16 = voc16[int(pre * SR_ASR): int((pre + seg) * SR_ASR)]

    model = load_whisper(model_name, device)
    lang = args.lang or detect_lang(model, clip16)
    log("language:", lang)
    heard, _ = transcribe(model, clip16, lang)
    log("heard:", " ".join(w["text"] for w in heard)[:200])

    warnings = []
    source, lines = "transcript", None
    if args.lyrics:
        txt = open(args.lyrics, encoding="utf-8").read() if os.path.exists(args.lyrics) else args.lyrics
        lines, source = tokenize_lines(txt), "user"
    else:
        tags = read_tags(ff, args.song)
        artist, title = guess_artist_title(args, tags, args.song)
        log(f"lrclib: artist={artist!r} title={title!r}")
        hit = lrclib(artist, title, total)
        if hit:
            lines = tokenize_lines(hit.get("syncedLyrics") or hit.get("plainLyrics"))
            source = f"lrclib:{hit.get('artistName')} - {hit.get('trackName')}"
        else:
            warnings.append("lyrics not found on LRCLIB; using what Whisper heard (pass --lyrics to fix)")

    if lines:
        span = locate(lines, heard)
        if span is None and source == "user":
            span = (0, sum(len(l) for l in lines) - 1)  # trust the person's text as the clip's lyrics
            warnings.append("could not match the lyrics to the vocals; aligning the whole text")
        if span is None:
            warnings.append("lyrics did not match the vocals in this range; using what Whisper heard")
            lines, source = None, "transcript"
        else:
            lines = slice_lines(lines, *span)
    if not lines:
        lines, cur, last = [], [], None
        for w in heard:  # break the transcript into lines at pauses
            if cur and (w["start"] - last > 0.6 or len(cur) >= 8):
                lines.append(cur)
                cur = []
            cur.append(w["text"])
            last = w["end"]
        if cur:
            lines.append(cur)
    if not lines:
        sys.exit("no vocals found in this range")

    log("aligning", sum(len(l) for l in lines), "words")
    words = force_align(model, clip16, lines, lang)
    clean_times(words, seg)
    line_of = [li for li, ln in enumerate(lines) for _ in ln]
    keep = [i for i, w in enumerate(words) if w["end"] > 0.05 and w["start"] < seg - 0.05]
    words = [words[i] for i in keep]
    if not words:
        sys.exit("no vocals found in this range")
    line_of = [line_of[i] for i in keep]
    for w in words:
        w["start"] = round(max(0.0, w["start"]), 3)
        w["end"] = round(min(seg, w["end"]), 3)

    mixm = mix.mean(0)[int(pre * SR_SEP): int((pre + seg) * SR_SEP)]
    vocm = voc[int(pre * SR_SEP): int((pre + seg) * SR_SEP)]
    import librosa
    beats, tempo, loud = score_words(words, line_of, librosa.resample(vocm, orig_sr=SR_SEP, target_sr=22050),
                                     librosa.resample(mixm, orig_sr=SR_SEP, target_sr=22050), 22050)

    out_lines = []
    for li in sorted(set(line_of)):
        ws = [w for w, l in zip(words, line_of) if l == li]
        out_lines.append({
            "start": ws[0]["start"], "end": ws[-1]["end"],
            "text": " ".join(w["text"] for w in ws),
            "loud": round(float(loud.get(li, 0.0)), 3),
            "words": [{"text": w["text"], "start": w["start"], "end": w["end"], "score": w["score"],
                       "emph": w["emph"], "held": w["held"], "beat": w["beat"]} for w in ws],
        })
    data = {
        "version": 1, "duration": round(seg, 3), "range": [round(start, 3), round(end, 3)],
        "lang": lang, "lyricsSource": source, "tempo": round(tempo, 1),
        "beats": [round(float(b), 3) for b in beats if 0 <= b <= seg],
        "lines": out_lines, "warnings": warnings,
    }
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    log(f"done: {len(words)} words, {len(out_lines)} lines, source={source}")
    for w in warnings:
        log("warning:", w)


if __name__ == "__main__":
    main()
