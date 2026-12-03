"""Generate the /idesia tour voice-over (female English narrator) with Gemini TTS.

Usage: GEMINI_API_KEY=... python3 scripts/idesia-vo.py lines.json
lines.json maps clip id -> English text (intro, 1..8, finale). Writes
public/idesia/vo/<id>.mp3 (mono 64 kbps) and public/idesia/vo/manifest.json with durations.
Voice: gemini-2.5-pro-preview-tts, "Sulafat", warm documentary-narrator direction.
"""
import base64, json, os, subprocess, sys, urllib.request, wave, concurrent.futures as cf

MODEL, VOICE = "gemini-2.5-pro-preview-tts", "Sulafat"
DIRECTION = ("Say in a warm, relaxed, genuinely human documentary-narrator voice, "
             "with natural pauses and a gentle smile:")
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "idesia", "vo")

def say(cid: str, text: str):
    body = {"contents": [{"parts": [{"text": f"{DIRECTION} {text}"}]}],
            "generationConfig": {"responseModalities": ["AUDIO"],
                                 "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": VOICE}}}}}
    req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
                                 data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json", "x-goog-api-key": os.environ.get("GEMINI_API_KEY", "dummy")})
    data = base64.b64decode(json.load(urllib.request.urlopen(req, timeout=300))["candidates"][0]["content"]["parts"][0]["inlineData"]["data"])
    wav = f"/tmp/idesia-vo-{cid}.wav"
    if data[:4] == b"RIFF":
        open(wav, "wb").write(data)
    else:
        with wave.open(wav, "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(data)
    mp3 = os.path.join(OUT, f"{cid}.mp3")
    # Trim long leading/trailing silence, normalise loudness, encode small.
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af",
                    "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm=I=-16:TP=-1.5",
                    "-ac", "1", "-ar", "24000", "-b:a", "64k", mp3], check=True)
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp3]).decode())
    return cid, round(dur, 2)

if __name__ == "__main__":
    lines = json.load(open(sys.argv[1]))
    os.makedirs(OUT, exist_ok=True)
    with cf.ThreadPoolExecutor(4) as ex:
        res = dict(ex.map(lambda kv: say(*kv), lines.items()))
    json.dump({"voice": f"{MODEL}/{VOICE}", "durations": res}, open(os.path.join(OUT, "manifest.json"), "w"), indent=1)
    print(res)
