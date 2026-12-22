<h1 align="center">
  <a href="https://alson-ej.github.io/tokyo-cruising-app/"><img src="docs/brand/icon.png" alt="Tokyo Cruising logo: the kanji 京 inside a brush-drawn loop with a Shinkansen on the rail" width="72" valign="middle" /></a> Tokyo Cruising
</h1>

<p align="center">
  <a href="https://alson-ej.github.io/tokyo-cruising-app/"><img src="https://img.shields.io/badge/live-open%20the%20app-2F4A37?style=flat" alt="Open the live app" /></a>
  <img src="https://img.shields.io/badge/iPhone%20%7C%20Android-installable%20web%20app-5E7F5F?style=flat" alt="Works on iPhone and Android as an installable web app" />
  <img src="https://img.shields.io/badge/works-offline-7E9E78?style=flat" alt="Works offline" />
  <img src="https://img.shields.io/badge/no%20build%20step-plain%20ES%20modules-B9C48E?style=flat&labelColor=2F4A37" alt="No build step, plain ES modules" />
</p>

<p align="center">
  <sub><a href="docs/readme/README.zh-CN.md">中文</a></sub>
</p>

<h2 align="center">Say it out loud before you land in Tokyo.</h2>

<p align="center">
  A Japanese speaking coach for one trip. Daru teaches you the phrases you will really need, you answer out loud, and every part ends with a manga page of you using it in the city. Recorded voices only, and the speech check runs on your phone.
</p>

<h3 align="center"><a href="https://alson-ej.github.io/tokyo-cruising-app/"><ins>Open Tokyo Cruising</ins></a> &nbsp;·&nbsp; <a href="#install-on-your-phone"><ins>Install on your phone →</ins></a></h3>

<p align="center">
  <img src="docs/readme/hero.jpg" alt="Three phone screens: the Today page with Daru and the days-to-Tokyo badge, a lesson panel with you and station staff, and the four-panel manga page" width="960" />
</p>

## Features

<table>
<tr>
<td width="50%" valign="middle">

### Daru, Your Guide

Daru greets you every day with the next part, counts down the days to Tokyo, and pops in when you get a line right.

</td>
<td width="50%"><img src="docs/readme/home.jpg" alt="The Today page: Daru, the days-to-Tokyo badge, and the next two parts" width="100%" /></td>
</tr>
<tr>
<td width="50%" valign="middle">

### Lessons as Manga Panels

Every step is a panel: you on the left, the station staff or shop clerk on the right, and Daru in a corner with a tip. The answer area stays pinned to the bottom.

</td>
<td width="50%"><img src="docs/readme/lesson.jpg" alt="A lesson panel at the station: you say はい, Daru's tip in the corner" width="100%" /></td>
</tr>
<tr>
<td width="50%" valign="middle">

### Use It for Real

After each part, a four-panel inked manga shows you saying what you just learned. The panels appear one by one with recorded voices. Daru closes the page.

</td>
<td width="50%"><img src="docs/readme/manga.jpg" alt="Four inked manga panels at a konbini register, ending with Daru cheering すごいね" width="100%" /></td>
</tr>
<tr>
<td width="50%" valign="middle">

### Real-Speed Scenes

Seven full conversations, from konbini checkout to hotel check-in, at the speed people really talk. Listen through, or take your side out loud.

</td>
<td width="50%"><img src="docs/readme/scenes.jpg" alt="The cafe scene: the barista's lines and your replies, with Listen and Practise buttons" width="100%" /></td>
</tr>
<tr>
<td width="50%" valign="middle">

### A Map of What You Can Say

Only what you can say from memory on three different days counts. The map shows each trip topic and lesson filling in.

</td>
<td width="50%"><img src="docs/readme/map.jpg" alt="The map: trip phrases, lesson words and scenes practised" width="100%" /></td>
</tr>
<tr>
<td width="50%" valign="middle">

### Make It Yours

Rename Daru, add your name, pick your picture, and move your progress between phones with a backup code.

</td>
<td width="50%"><img src="docs/readme/daru.jpg" alt="The Daru tab: names, picture choice, music and typing settings, backup code" width="100%" /></td>
</tr>
</table>

**Also in the box:**

- **Speech check on the phone**: Whisper runs in the browser, so your voice never leaves the device. You can type in kana or romaji instead.
- **Recorded voices only**: every line you hear was recorded by a voice model with its own speaker, never read by the browser's robot voice.
- **Chinese meanings from people**: meanings come from Chinese Wiktionary. Where no human Chinese source exists yet, the English shows with an EN badge.
- **Spaced recall**: yesterday's words come back the next day, and a word only counts once you have said it on three different days.
- **Offline**: once opened, the app keeps working with no signal, on the train or in the subway.

---

## Install on Your Phone

1. Open **https://alson-ej.github.io/tokyo-cruising-app/** on your phone.
2. **iPhone (Safari)**: tap Share, then **Add to Home Screen**.
   **Android (Chrome)**: tap ⋮, then **Install app**.
3. Open it once on Wi-Fi so the speech check (about 75 MB) is saved for offline use.

## Run It Yourself

There is no build step. Serve the folder and open it:

```sh
python -m http.server 8770
```

Then open http://localhost:8770. Tests run with Node:

```sh
node --test js/core/
```

## Credits

- Voices: AivisSpeech — かりん, まお, ほのか, コハク, にせ, fumifumi (AivisHub, ACML 1.0)
- Speech check: Whisper base (OpenAI, MIT) via Transformers.js
- Chinese meanings: Chinese Wiktionary via kaikki.org (CC BY-SA 4.0), converted with OpenCC
- Example sentences: Tatoeba (CC BY 2.0 FR)
- Grammar: Tae Kim's Japanese Grammar Guide, Chinese translation jpgramma (CC BY-NC-SA)
- Fonts: IPAex Mincho (IPA Font License); Noto Serif SC, Source Serif 4, Dela Gothic One, M PLUS Rounded 1c (SIL OFL)
- Logo: 京 from Yuji Syuku (SIL OFL), brush loop and Shinkansen drawn for this app. Files in [`docs/brand`](docs/brand).

