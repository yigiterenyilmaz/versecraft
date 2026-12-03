# Versecraft

**Turn any video and any song into an aesthetic lyric edit, the kind you see on Instagram Reels and TikTok.**

You give it a video, a song, the seconds of the song you want and a template. It finds the lyrics and times every word to the voice. It decides which words the singer stresses and renders a finished mp4.

<p align="center"><img src="docs/hero.jpg" alt="six Versecraft templates" width="100%"></p>

- **35 templates**, each rebuilt from a real lyric-edit style: fonts, layout, animation and the logic of which words get the emphasis.
- **Word-perfect timing.** It uses forced alignment against the real lyrics, not plain speech-to-text, so studio vocals don't lose words.
- **Stress detection.** Long, loud, on-beat and line-ending words are scored. The templates use that score for giant words, colour flips, script fonts and strobes.
- **Web app and CLI.** Drag and drop in the browser, or script it from the terminal. There is also a [Claude skill](skill/versecraft/SKILL.md).
- **Runs locally and is free.** No account, no watermark, no upload to anyone's server.

[Türkçe açıklama aşağıda ↓](#türkçe)

## How it works

```
song ─► Demucs (vocals only) ─► Whisper (rough listen: where are we in the song?)
                                     │
lyrics (LRCLIB, or your text) ───────┴─► forced alignment (stable-ts) ─► every word with start/end
                                                                          │
                     duration · vocal loudness · beat · line end ─────────┴─► stress score per word
                                                                          │
video + song range + template ─► Remotion (React) ─► mp4 (H.264 + AAC, 1080×1920)
```

1. **Vocals.** The chosen range is cut from the song and Demucs separates the voice from the music.
2. **Lyrics.** You can paste your own lyrics, or they are looked up on [LRCLIB](https://lrclib.net) using the artist and title from the arguments, the file tags or the file name (`Artist - Title.mp3`). If nothing is found, the transcript is used.
3. **Which words are sung.** Whisper listens roughly, and that transcript is matched against the lyrics to find exactly which lines fall inside your range. The LRC timestamps are not trusted, because sped-up and live versions are common.
4. **Timing.** Those words are force-aligned to the vocals. A word cannot be skipped or invented, which is the usual problem when Whisper alone transcribes a song.
5. **Stress.** Each word gets a score: how long it is held, how loud the voice is, whether it lands on a beat, whether it ends a line, and whether it is a content word or a filler like "the". The strongest word of each line is marked `emph: 1`, and the strongest words of the clip `emph: 2`. Lines are also marked loud or quiet, so a chorus can look different from a verse.
6. **Render.** The template is a React component. Remotion renders it frame by frame over your video, with the song range as the audio.

The timings are cached, so trying a second template on the same part takes only the render time.

## Install

You need:

| | |
|---|---|
| [Node.js](https://nodejs.org) 18+ | renders the video |
| [Python](https://python.org) 3.10–3.12 | finds and times the lyrics |
| [ffmpeg](https://ffmpeg.org) | `winget install Gyan.FFmpeg` · `brew install ffmpeg` · `sudo apt install ffmpeg` |
| an NVIDIA GPU (optional) | aligning takes seconds instead of minutes |

```bash
git clone https://github.com/yigiterenyilmaz/versecraft
cd versecraft
npm install
npm run setup      # Python venv + Whisper/Demucs packages (CUDA build if a GPU is found)
```

The first alignment downloads the models, about 2 GB.

## Use it

### In the browser

```bash
npm run ui
```

It opens `http://127.0.0.1:4747`.

1. Drop a video.
2. Drop a song. Drag across the waveform to pick the part you want.
3. Optional: press **Find the words and their timing** to check the lyrics. Click a word to change how strongly it is stressed.
4. Pick a template.
5. Press **Make the edit** and download the mp4.

### In the terminal

```bash
npx versecraft render --video clip.mp4 --song "Artist - Title.mp3" --start 61 --end 78 --template 07
```

| option | |
|---|---|
| `--template 07` | number or full id (`07-typewriter-serif`); `npx versecraft templates` lists them |
| `--out edit.mp4` | output file |
| `--artist`, `--title` | help the lyrics search |
| `--lyrics lyrics.txt` | your own lyrics (a file or the text itself) |
| `--lang tr` | language of the vocals (detected when left out) |
| `--hook "caption"` | top caption, for templates that have one |
| `--size 4:5` | `9:16` (default), `4:5`, `1:1`, `16:9` or `WxH` |
| `--video-start 12` | where to start in the video (a short video loops) |
| `--save-words words.json` | save the timings to edit them… |
| `--words words.json` | …and render with your edited timings |
| `--sideways` | turn the edit 90° |

`words.json` holds the lines and, for each word, `text`, `start`, `end`, `score`, `emph` (0, 1 or 2) and `held`. Change any of them and render again with `--words`.

## Templates

<!-- gallery:start -->
<table>
<tr>
<td align="center" valign="top" width="20%"><img src="docs/previews/01-flip-solo.jpg" width="150"><br><b>01</b> · Flip solo<br><sub>Quiet lines build up in small condensed type; loud lines become giant worn capitals one word at a time on blocks flipping between maroon and cream.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/02-serif-cloud.jpg" width="150"><br><b>02</b> · Serif cloud<br><sub>Serif words (some italic) pile up loosely across the top half; a strong line ending turns into a big red word that shrinks while flickering through display fonts.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/03-serif-script.jpg" width="150"><br><b>03</b> · Serif + script<br><sub>Small white serif words stack up; the rhyme word lands in big yellow calligraphy.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/04-sans-cloud.jpg" width="150"><br><b>04</b> · Sans cloud<br><sub>White Helvetica-style words cascade with italic accents; a strong line ending becomes a huge red arched word growing past the frame.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/05-font-cycle.jpg" width="150"><br><b>05</b> · Font cycle<br><sub>A cream serif stack where every stressed word switches to its own display face (condensed, pixel, mono, Didone) and flickers into it.</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="20%"><img src="docs/previews/06-pink-arc.jpg" width="150"><br><b>06</b> · Pink arcs<br><sub>Bubbly pink rounded type bent into waving arcs; the stressed word strobes on and off as it lands.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/07-typewriter-serif.jpg" width="150"><br><b>07</b> · Typewriter serif<br><sub>Cream soft serif typed letter by letter in the middle of a letterboxed picture.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/08-speech-kinetic.jpg" width="150"><br><b>08</b> · Speech kinetic<br><sub>Tight bold grotesk in short groups that replace each other; strong words blow up with a glassy gradient and colour fringes.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/09-hand-caps.jpg" width="150"><br><b>09</b> · Handwritten caps<br><sub>Pale yellow handwritten capitals, whole line at once, moving between thirds of the frame.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/10-growing-ladder.jpg" width="150"><br><b>10</b> · Growing ladder<br><sub>Heavy soft serif stacked tight; every word is bigger than the one before, ending on a huge word.</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="20%"><img src="docs/previews/11-tiny-garamond.jpg" width="150"><br><b>11</b> · Tiny Garamond<br><sub>A very small classic serif line in the centre. Quiet and minimal.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/12-italic-subs.jpg" width="150"><br><b>12</b> · Italic subtitles<br><sub>White italic sans at the bottom of a letterboxed picture, each line trailing off with "…".</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/13-drift-words.jpg" width="150"><br><b>13</b> · Drifting words<br><sub>Thin small words float up into a wavy line, mixing italic and upright, fading in from faint.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/14-old-tv.jpg" width="150"><br><b>14</b> · Old TV<br><sub>The video plays on a curved old TV screen (bulge, scanlines, vignette, flicker); cream condensed capitals pile up inside the glass and bend with it. Three blinking blocks fill the pauses.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/15-spaced-columns.jpg" width="150"><br><b>15</b> · Spaced columns<br><sub>Thin lowercase words spread across the width, each popping in at its own place.</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="20%"><img src="docs/previews/16-scatter-marker.jpg" width="150"><br><b>16</b> · Scattered marker<br><sub>White felt-tip capitals, loosely spaced and tilted, piling up word by word.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/17-cream-serif-line.jpg" width="150"><br><b>17</b> · Cream serif line<br><sub>Lowercase cream serif building one centred line word by word.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/18-soft-subs.jpg" width="150"><br><b>18</b> · Soft subtitles<br><sub>Light cream geometric sans near the bottom, fading softly between lines.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/19-condensed-center.jpg" width="150"><br><b>19</b> · Condensed centre<br><sub>Plain white condensed sans across the middle, like a home-video lyric overlay.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/20-cinzel-stack.jpg" width="150"><br><b>20</b> · Engraved caps<br><sub>Wide-spaced engraved capitals in soft grey, rows building up near the top.</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="20%"><img src="docs/previews/21-yellow-word.jpg" width="150"><br><b>21</b> · One yellow word<br><sub>A single small bold yellow word at a time, with an optional caption in the top bar.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/22-orange-ladder.jpg" width="150"><br><b>22</b> · Orange ladder<br><sub>Warm orange high-contrast serif, one word per row in a tight staircase, blurring away.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/23-gold-caps-word.jpg" width="150"><br><b>23</b> · Gold caps word<br><sub>One gold serif capital word at a time, always the same size, dead centre.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/24-gothic-vhs.jpg" width="150"><br><b>24</b> · Gothic VHS<br><sub>Worn green-grey VHS picture with noise and tracking; embossed white serif words, held notes shown half-sung with "~".</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/26-yellow-soft-word.jpg" width="150"><br><b>26</b> · Soft yellow word<br><sub>One rounded yellow word at a time over home-video footage.</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="20%"><img src="docs/previews/28-glow-block.jpg" width="150"><br><b>28</b> · Glow block<br><sub>Big pale-blue condensed lines in a left block with a cold glow, on black-and-white footage.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/29-gold-condensed-line.jpg" width="150"><br><b>29</b> · Gold condensed line<br><sub>Warm gold condensed sans line over night footage.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/30-book-page.jpg" width="150"><br><b>30</b> · Book page<br><sub>No video: the lyrics are printed on a paper page and the camera jumps from word to word while a ballpoint circles or underlines it.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/31-semibold-groups.jpg" width="150"><br><b>31</b> · Semibold groups<br><sub>Small white semibold words in short groups with a soft shadow.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/32-film-subs.jpg" width="150"><br><b>32</b> · Film subtitles<br><sub>Times-style white subtitles in the lower third, like a film with dialogue.</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="20%"><img src="docs/previews/33-terminal-type.jpg" width="150"><br><b>33</b> · Terminal typing<br><sub>Small monospace text typed letter by letter at the top left with a blinking block cursor.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/34-whisper-caps.jpg" width="150"><br><b>34</b> · Whisper caps<br><sub>Tiny, widely spaced serif capitals, half transparent, fading in and out.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/35-red-justified.jpg" width="150"><br><b>35</b> · Red justified<br><sub>Dark red bold lowercase words fill a fixed justified box, appearing one by one in place.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/36-fit-width-glow.jpg" width="150"><br><b>36</b> · Fit-width glow<br><sub>White words with a deep-blue glow stack in rows that all share one width, so strong words come out huge and small words tiny.</sub></td>
<td align="center" valign="top" width="20%"><img src="docs/previews/37-red-giant.jpg" width="150"><br><b>37</b> · Red giant<br><sub>Grey heavy capitals in short groups; the stressed word fills the screen in worn red with a small handwritten word on top.</sub></td>
</tr>
</table>
<!-- gallery:end -->

The previews use a drawn backdrop and placeholder lines. Your video goes where the landscape is. A few templates replace or reshape the picture on purpose: **14** puts it on a curved old TV, **24** on a worn VHS tape, **28** turns it black and white, and **30** has no video at all, only a printed page.

## Make your own template

Most templates are a configuration of one engine, [`remotion/src/engine/Kinetic.tsx`](remotion/src/engine/Kinetic.tsx):

```tsx
{
  id: '40-my-style',
  name: 'My style',
  description: 'Big condensed caps, the stressed word in red.',
  timing: 'word by word',
  frame: 'full',
  component: make({
    frame: 'full', font: 'bebas', size: 120, color: '#FFFFFF', textCase: 'upper',
    reveal: 'word',            // line | word | char | single
    layout: 'stack',           // flow | stack | columns | scatter | justify
    enter: 'pop',              // cut | fade | rise | blur | drift | pop
    emph: { level: 1, color: '#E0202B', scale: 1.4 },
    chunk: { maxWords: 4, maxChars: 20 },
  }),
}
```

Add it to [`remotion/src/templates/simple.tsx`](remotion/src/templates/simple.tsx). Fonts come from Google Fonts through [`engine/fonts.ts`](remotion/src/engine/fonts.ts); add one there if you need it.

For anything the engine cannot do, write a React component. [`special.tsx`](remotion/src/templates/special.tsx) and [`flip.tsx`](remotion/src/templates/flip.tsx) are examples. The helpers in [`engine/lyrics.ts`](remotion/src/engine/lyrics.ts) give you the current phrase, the current word, syllables and typing.

Useful commands:

| command | |
|---|---|
| `npm run studio` | Remotion Studio with sample lyrics, live reload |
| `npm run catalog` | refresh `templates.json` and the gallery above |
| `npm run previews` | render the gallery images |
| `npm run typecheck` | type-check |

Pull requests with new styles are welcome. Please describe what the original style does with the stressed words.

## Licence and fair use

- The code is [MIT](LICENSE).
- Rendering uses [Remotion](https://remotion.dev). It is free for individuals and companies of up to 3 people; larger companies need a [Remotion licence](https://remotion.dev/license).
- Fonts are from Google Fonts (SIL Open Font License).
- This repo contains no song, lyrics or footage. The styles are inspired by lyric edits shared on Instagram. Songs and lyrics belong to their owners, so make sure you may use the music you post.

---

## Türkçe

**Herhangi bir videoyu ve şarkıyı, Instagram'da gördüğünüz türden estetik bir şarkı sözü editine çevirir.**

Videoyu, şarkıyı, şarkının istediğiniz saniye aralığını ve bir şablon verirsiniz. Versecraft:

- sözleri bulur,
- her kelimeyi sese tam oturtur,
- şarkıcının hangi kelimeye vurgu yaptığını hesaplar,
- hazır bir mp4 verir.

**Neler var**

- **35 şablon.** Her biri gerçek bir lyric edit stilinden kopyalandı: font, kompozisyon, animasyon ve vurgulanan kelimenin seçilme mantığı.
- **Kelime kelime zamanlama.** Whisper tek başına kullanılmıyor; bilinen sözler sese zorla hizalanıyor (forced alignment). Bu yüzden stüdyo kayıtlarında da kelime kaçmıyor.
- **Vurgu analizi.** Her kelimeye bir puan veriliyor: ne kadar uzatıldığı, sesin şiddeti, vuruşa denk gelip gelmediği, satır sonu olup olmadığı. Şablonlar bu puanla dev kelime, renk değişimi, el yazısı ya da yanıp sönme gibi efektleri seçiyor.
- **Hem tarayıcıda hem terminalde.** Ayrıca bir Claude skill'i de var.
- **Yerel ve ücretsiz.** Hesap yok, filigran yok.

**Kurulum:** Node 18+, Python 3.10–3.12 ve ffmpeg gerekir. NVIDIA ekran kartı varsa hizalama çok hızlanır.

```bash
npm install
npm run setup
npm run ui        # tarayıcıda açılır
```

**Terminalden:**

```bash
npx versecraft render --video klip.mp4 --song "Sanatçı - Şarkı.mp3" --start 61 --end 78 --template 07
```

**Sözler ve zamanlama:**

- Sözler LRCLIB'den çekilir.
- Bulunamazsa `--lyrics` ile kendi metninizi verebilirsiniz. Türkçe büyük/küçük harf (İ/ı) doğru çalışır.
- Zamanlamayı ya da vurguları düzeltmek için `--save-words words.json` ile kaydedin, dosyayı düzenleyin, sonra `--words words.json` ile tekrar render alın.
- Tarayıcı arayüzünde bir kelimeye tıklayarak vurgusunu değiştirebilirsiniz.

Bu depoda şarkı, söz ya da video yoktur. Paylaştığınız müziğin hakları size ait değilse kullanım izinlerine dikkat edin.
