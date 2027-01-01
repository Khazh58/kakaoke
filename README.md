# Karaoke Link V3 — real WebRTC + DSP MVP

## Included
- One Node.js service serves the website and WebSocket signaling on the same HTTPS origin.
- Host creates a room; clients join using a QR/link or room code.
- Client microphones stream to the Host using WebRTC.
- Host applies per-client Web Audio DSP: input gain, channel volume, low-shelf bass, high-shelf treble, dynamics compressor, delay/feedback echo, convolution reverb, and a real AudioWorklet noise gate (with analyser-based fallback).
- Mix-minus topology: client microphone streams are sent to the Host only; no master mix is sent back to clients.
- PWA manifest and service worker.

## Deploy on Render
1. Push the contents of this project to the root of the GitHub repository.
2. Create a Render Web Service connected to that repository.
3. Root Directory: leave blank.
4. Build Command: `npm install`.
5. Start Command: `npm start`.
6. Select a plan and deploy.
7. Open the HTTPS service URL on the Host tablet, create a room, then open the client link on another phone.

## Important limitations / test notes
- This is an MVP implementation; it has not been acoustically tested on the user's Xiaomi tablet or Maono G1 Neo.
- Public STUN servers are configured. Some networks require a TURN server for reliable connectivity.
- Keep the Host browser foregrounded and screen awake. Mobile browser power management can suspend real-time audio.
- Browser audio is output to the Android-selected output device. USB audio routing to Maono G1 Neo must be verified on the actual tablet.
- YouTube audio is not captured by the web app. It remains an independent app/tab; Android/device routing must send both apps to the same output.
- Echo is an audible delay/feedback effect; it is distinct from acoustic echo cancellation on the Client microphone.
- Voice pitch shifting is not included in this version.
- Do not use loudspeaker monitoring close to the client phone microphone; use distance/headphones to prevent acoustic feedback.
- For public production, add room authentication, abuse/rate limits, TURN credentials, and monitoring.
