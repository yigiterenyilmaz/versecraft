---
name: versecraft
description: Make an aesthetic lyric edit (Instagram/TikTok style lyrics over a video) from a video, a song, a time range and one of 57 templates, using the Versecraft repo. Use when the user asks for a lyric edit, a lyrics video, kinetic lyrics or song text over a clip.
---

# Versecraft

Versecraft turns **video + song + seconds range + template** into a finished mp4. It finds the lyrics, times every word to the vocals and decides which words to stress.

## Before you start

- The repo must be cloned and set up: `npm install` then `npm run setup` (Python venv, ffmpeg check, template list).
- Run every command from the repo root.

## Steps

1. Get from the user: the video file, the song file, the part of the song (start and end in seconds) and a template. If they have not chosen a template, run `node cli/versecraft.mjs templates` and suggest two or three that fit the mood (see the table below).
2. Render:
   ```
   node cli/versecraft.mjs render --video VIDEO --song SONG --start 45 --end 62 --template 07 --out edit.mp4 --save-words words.json
   ```
   - The template can be given by its number (`07`) or full id (`07-typewriter-serif`).
   - Add `--artist` and `--title` when the song file name does not contain them; the lyrics are looked up on LRCLIB.
   - If the lyrics are not online, or the user has their own text, pass `--lyrics lyrics.txt` (one line per row).
   - `--hook "caption"` adds a top caption on templates that have one; `--size 4:5` for feed posts.
3. Check `words.json` if the result looks wrong:
   - Any `warnings` there mean the aligner was unsure.
   - `lyricsSource` says where the text came from.
   - You can edit the words (text, `start`/`end`, or `emph` 0/1/2 to change stress) and render again with `--words words.json`.
4. Give the user the path of the mp4. Trying another template on the same range is fast, because the timing is cached.

The web interface (`npm run ui`) does the same thing with uploads, a waveform range picker and a template gallery.

## Choosing a template

| mood | templates |
|---|---|
| calm, cinematic, subtitle-like | 11, 12, 13, 15, 18, 19, 29, 31, 32, 34, 38, 39, 40, 42, 54, 55, 57 |
| romantic, soft serif | 03, 07, 17, 20, 22, 23, 41, 44, 51, 56, 59 |
| energetic, loud chorus | 01, 08, 10, 28, 35, 36, 37, 46, 47, 50, 52 |
| playful | 02, 04, 05, 06, 09, 16, 21, 26, 43, 49, 53, 58 |
| retro | 14 (old TV), 24 (VHS), 33 (terminal), 45 (warm film), 48 (gold Didone) |
| paper page | 30 (book page) |
