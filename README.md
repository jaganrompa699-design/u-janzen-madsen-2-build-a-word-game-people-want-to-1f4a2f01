[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/c/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/jaganrompa699-design/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/c/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/jaganrompa699-design/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/c/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# LETTERLINK — the word-chain grid game

Game kata original (canvas vanilla, tanpa library, tanpa network) untuk
bounty make.fun **u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01**.

Susun kata di grid 5×5 dengan satu twist: setiap kata setelah kata pertama
**harus diawali huruf terakhir kata sebelumnya** (link letter menyala oranye).
Rantai yang hidup menaikkan pengali skor x1 → x1,5 → x2 … sampai x4. Kata
valid meledakkan ubinnya, huruf di atas jatuh, huruf baru turun — dan refill
menjamin selalu ada link letter agar rantai bisa lanjut. Kata yang sama tidak
boleh dipakai 2x dalam satu ronde (anti-farming); kalau papan mentok, tombol
Reshuffle memberi papan baru.

## Cara main

- **Mouse**: drag melewati ubin bersebelahan untuk membentuk kata, lalu
  `Enter` submit. Klik tombol untuk Hint / Reshuffle / jeda.
- **Keyboard**: ketik huruf untuk membentuk kata, `Enter` submit,
  `S` reshuffle, `H` hint (−15 poin), `P` jeda, `Spasi` mulai.
- **Aturan**: kata 3–7 huruf dari kamus 2.228 kata; kata salah / tidak ada /
  terlalu pendek memutus rantai. Ronde 90 detik, capai target level
  (150 → 320 → 550 …) untuk naik level dan tambah 20 detik.
- **Skor**: nilai huruf gaya Scrabble + bonus panjang kata, dikali pengali
  rantai. Best score tersimpan di localStorage.

## Menjalankan

```sh
node serve.ts   # lalu buka http://localhost:8080
```

## Struktur

- `game/index.html` — halaman game
- `game/src/config.js` — konfigurasi ronde & skor
- `game/src/random.js` — RNG deterministik (seed)
- `game/src/grid.js` — grid, refill & reshuffle
- `game/src/words.js` — kamus 2.228 kata
- `game/src/game.js` — logika rantai & skor
- `game/src/input.js` — mouse & keyboard
- `game/src/render.js` — semua gambar di canvas
- `game/src/shots.js` — adegan screenshot (`?shot=cover|play|end&seed=1`)
- `game/src/main.js` — boot & loop utama
- `main.ts` — program hand-in (menyalin `game/` + `screenshots/` ke `/output`
  dan menulis `dossier.json`)
- `screenshots/` — 4 screenshot asli dari game (cover: `1-cover.jpg`)

## Lisensi

MIT — lihat `LICENSE`.
