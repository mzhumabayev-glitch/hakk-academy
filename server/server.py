"""Құран оқуын тексеретін прототиптің сервері.

Веб-бетті (web/) береді және /api/transcribe арқылы шәкірттің дауысын
Құранға үйретілген Whisper моделімен мәтінге айналдырады.

Іске қосу:  python server.py   ->  http://localhost:8000
"""
import os
import tempfile
import time

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.staticfiles import StaticFiles
from transformers import pipeline

MODEL = os.environ.get("QURAN_ASR_MODEL", "tarteel-ai/whisper-base-ar-quran")
HERE = os.path.dirname(os.path.abspath(__file__))

print(f"Модель жүктелуде: {MODEL} (алғаш рет бірнеше минут алуы мүмкін)...")
asr = pipeline("automatic-speech-recognition", model=MODEL, chunk_length_s=30)
print("Модель дайын.")

app = FastAPI(title="Quran recitation checker")


@app.post("/api/transcribe")
async def transcribe(audio: UploadFile = File(...)):
    data = await audio.read()
    if not data:
        raise HTTPException(400, "Бос аудио")
    if len(data) > 25 * 1024 * 1024:
        raise HTTPException(413, "Аудио тым үлкен (25 МБ-тан аспауы керек)")
    suffix = os.path.splitext(audio.filename or "")[1] or ".webm"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as f:
        f.write(data)
        path = f.name
    try:
        t0 = time.time()
        # Файл жолын бергенде transformers аудионы ffmpeg арқылы 16 кГц-ке ашады
        out = asr(path)
        return {"text": out["text"].strip(), "model": MODEL, "seconds": round(time.time() - t0, 2)}
    except Exception as e:  # ffmpeg жоқ немесе формат танылмады
        raise HTTPException(500, f"Тануда қате: {e}")
    finally:
        os.unlink(path)


@app.get("/api/health")
def health():
    return {"ok": True, "model": MODEL}


app.mount("/", StaticFiles(directory=os.path.dirname(HERE), html=True), name="web")

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=int(os.environ.get("PORT", 8000)))
