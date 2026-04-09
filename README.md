# MockAR — AI-Powered Interview Simulation

A fully functional, no-build frontend AI interview system with a **real-time Three.js 3D interviewer avatar (ARIA)** that speaks questions, animates in sync with TTS, and responds visually when you record.

## 📁 Structure

```
mockar/
├── index.html       ← Open this to run the app
├── css/
│   └── style.css    ← All styles (app + 3D/AR container)
├── js/
│   ├── app.js       ← Core app: auth, TTS, mic, analysis, reports
│   └── armodel.js   ← Three.js 3D avatar + AR modal integration
└── README.md
```

## 🚀 How to Run

**Quick preview** (double-click `index.html`):
- ✅ 3D ARIA avatar (Three.js via CDN)
- ✅ AI voice questions (TTS)  
- ✅ Live analysis (simulation mode)
- ⚠ Real mic = needs localhost or HTTPS

**Full mic recording** (recommended):
```bash
cd mockar
python3 -m http.server 8080
# Visit: http://localhost:8080
```

## ✨ Feature Overview

| Feature | How it works |
|---------|-------------|
| 🤖 3D ARIA avatar | Three.js procedural humanoid — head, eyes, jaw, hair, torso, arms, suit |
| 🔵 Speaking state | Jaw bounces in sync with TTS, pulse rings expand, badge turns blue |
| 🟢 Listening state | Green bars animate, ring turns green, pupils widen |
| 🥽 View in AR | "View in AR" button opens your hosted model-viewer in a modal iframe |
| 🎤 AI voice | SpeechSynthesis speaks every question — ARIA's mouth syncs |
| 🎙 Mic recording | Real AudioContext on HTTPS/localhost, smooth simulation on file:// |
| 📊 Live analysis | Clarity / Confidence / Pace from real RMS + SNR, or simulated |
| 📋 History | Unique report per session, filterable + searchable |

## 🔗 Integration Architecture

```
startInterview()
  └─► updateQuestion(question)
        ├─► speakQuestion(text)
        │     ├─► TTS onstart → window.ARModel.setSpeaking(true)
        │     │                  jaw animates, rings pulse blue
        │     └─► TTS onend  → window.ARModel.setSpeaking(false)
        │                       enableMicAfterSpeech()
        │
        └─► user clicks 🎤
              ├─► getUserMedia / simulation
              ├─► MediaRecorder + AudioContext analysis
              └─► window.ARModel.setListening(true)
                    green bars animate, ring turns green
```

## 🛠 Tech

- **Three.js r128** (CDN, no build needed) — 3D scene + procedural avatar
- **SpeechSynthesis** — ARIA voice
- **MediaRecorder + AudioContext AnalyserNode** — real mic + live analysis
- **localStorage** — session persistence
- **History API** — mobile back button navigation
- **iframe + WebXR** — AR modal for `dharshinisaravanan-2006.github.io` model
