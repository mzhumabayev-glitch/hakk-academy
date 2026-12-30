# Hakk Academy · Қираат тексеруші

Сайт: https://mzhumabayev-glitch.github.io/hakk-academy/

Қалай қолданылады: 1) сүре таңдау (жиі оқылатындар немесе іздеу), 2) бір аятты оқу: қызыл батырма, таймер, үлгі қариды тыңдау, жаттау режимі, 3) нәтиже: пайыз, түсті сөздер, қате сөзді басқанда не естілгені, өз жазбасын тыңдау. Нәтиже тарихы телефонда сақталады.

Шәкірт аятты таңдап, дауыстап оқиды. Құранға үйретілген Whisper моделі дауысты шәкірттің өз браузерінде
мәтінге айналдырады (сервер керек емес, дауыс ешқайда жіберілмейді), сосын бет түпнұсқамен сөзбе-сөз
салыстырып, дұрыс, қате оқылған, қалып кеткен және артық сөздерді белгілейді. Тәжуид әлі тексерілмейді.

## Файлдар
- `index.html` — веб-бет
- `align.js` — сөз деңгейінде салыстыру (харакатсыз нормалау + Needleman–Wunsch)
- `quran.json` — 114 сүренің Усмани мәтіні ([quran-json](https://github.com/risan/quran-json), CC BY-SA 4.0)
- `server/` — қаласаңыз, үлкенірек `tarteel-ai/whisper-base-ar-quran` моделімен өз серверіңізде іске қосу:
  ```
  pip install -r server/requirements.txt   # ffmpeg те керек
  python server/server.py                  # http://localhost:8000
  ```

## Сынақ
`eval/` және GitHub Actions (`eval-asr`) әр модельді everyayah.com-дағы үш қаридың жазбаларымен тексереді. 2026-12-30 нәтижесі: Құран tiny моделі дұрыс оқылған аяттардың орта есеппен 92.6%-ын дұрыс деп белгіледі (жалпы Whisper base 68%, small 86%).

## Модельдер
- Браузерде: [omartariq612/whisper-tiny-ar-quran-onnx](https://huggingface.co/omartariq612/whisper-tiny-ar-quran-onnx)
- Серверде: [tarteel-ai/whisper-base-ar-quran](https://huggingface.co/tarteel-ai/whisper-base-ar-quran) (Apache-2.0)

Идеясы Tarteel қолданбасына ұқсас, бірақ код пен дизайн өзіндік.
