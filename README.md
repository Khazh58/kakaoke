# Karaoke Link V2 — WebRTC MVP

## What this build does
- Serves the responsive web app, installable PWA manifest/service worker, and WebSocket signaling from one HTTPS origin.
- Host creates a room and gets a shareable QR/link.
- Client joins with a room code, grants microphone permission, and sends audio to Host using WebRTC.
- Host receives and plays each remote microphone through Web Audio gain nodes.
- Host does not send a mixed audio stream back to clients (mix-minus topology).

## Deploy to Render
1. Create a GitHub repository and upload the contents of this folder.
2. In Render, create a new Blueprint from the repository (uses `render.yaml`), or create a Node Web Service manually.
3. Build command: `npm install`
4. Start command: `npm start`
5. Open the Render HTTPS URL on the Xiaomi tablet.
6. Press **Tạo phòng**, then scan the QR with another phone.
7. On the phone, press **Kết nối làm micro**, then **BẬT MICRO**.

## Important limitations
- This MVP uses public STUN servers only. Devices on restrictive NAT/mobile networks may need a TURN server. For reliable cross-network use, configure TURN credentials and add them to `iceServers` in `public/index.html`.
- The Host page must stay open and awake. Mobile browser backgrounding can suspend audio/network activity.
- The host audio output uses the tablet's default browser audio output. Connect the tablet to Maono G1 Neo via a compatible USB-C audio connection and verify Android routes browser audio to it.
- YouTube is not captured by this web app. It remains a separate app/tab; Android may mix both apps to the same output, depending on audio focus and device routing.
- The Client's microphone uses echo cancellation and noise suppression. For loud karaoke speakers, use headphones or position the phone away from the speaker.
- This is an MVP, not a production-hardened service. Room state is in memory and disappears if the server restarts. Add authentication/rate limits before public use.
