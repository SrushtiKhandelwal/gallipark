# SpotLens — Junction 2027 submission (Team Fables)

## Form fields

**Project title**
SpotLens — Nagpur's cameras already see the free parking. We count it, without sending a single frame.

**Problem**
Problem 1: Hidden Parking in Nagpur's Side Lanes

**GitHub repo**
https://github.com/SrushtiKhandelwal/gallipark (must be public before submitting: Settings → General → Danger Zone → Change visibility)

**Live demo**
https://spotlens-app.vercel.app. Install it on a phone: Chrome → Install app / Add to Home screen. Try the camera node at https://spotlens-app.vercel.app/camera.

**Demo video**
_(YouTube unlisted or Drive link, open to all)_

**Description** (what it is)
Drivers circle Sitabuldi, Dharampeth and Sadar while legal parking sits empty in the side lanes ("gallis") a few steps away. Nobody knows which lanes have space.

Apps that ask people to report parking fail, because nobody taps. SpotLens uses something Nagpur already has everywhere: cameras on shop gates and Smart City CCTV poles.

A small camera node sits next to the camera. It can be an old Android phone or a box reading the shop's DVR. It detects cars and two-wheelers in the lane's parking strip on the device itself, and sends only a number such as "4 cars, 2 bikes in 6 spots": about 70 bytes.

No video, face or number plate ever leaves the camera. There is nothing to store and nothing to leak.

Drivers see the free spots live on a map, in English, Hindi or Marathi, with voice search, and get one tap to navigate. NMC gets a dashboard that shows camera coverage and whether cars are actually moving off the main streets.

**Short explanation** (how it works)
1. **Camera node, on the device.** Open `/camera` on any phone, pick the lane, and mark the parking strip on screen. The phone runs an object detector (MediaPipe EfficientDet-Lite, in the browser) a few times a second. It takes the median count over 30 seconds and posts only `{cars, twoWheelers, spotsInView, confidence, frames}`. People are blacked out even on the phone's own preview. The node's screen shows exactly what left the phone: frames analysed, frames uploaded 0, video sent 0 bytes.
2. **An engine that trusts cameras most.** Every lane blends its sources by trust:
   - camera counts (6×, they go stale in minutes);
   - Lane Mitra shopkeepers (2×) and traffic officers (3×);
   - driver and QR one-tap reports (1×, weighted by each phone's track record);
   - "I parked here" check-ins as a floor;
   - a time-of-day prediction when nothing is fresh.

   Every lane says honestly whether it is camera-counted, live, recent or predicted.
3. **Start small, then scale.**
   - **Today:** an old phone taped behind a shop shutter (about ₹3–5k, or free).
   - **Next:** the same code reads shop DVRs, with no new cameras.
   - **City-wide:** NMC's own Smart City CCTV, through an agreement. Only counts ever cross the network.

   Lanes without a camera still work through Lane Mitras, QR signs on the lane, the SMS/WhatsApp bot and the prediction.
4. **How we know it works.** The city dashboard shows:
   - the camera network live: nodes online, lanes covered, share of spaces under a camera, readings today, and 0 bytes of video;
   - impact: main-street spillover before and after launch, side-lane utilisation, driver search time, and the share of drivers sent to a side lane.

**Additional notes**
- The 12-camera pilot network and its 28-day history are **simulated** and labelled as such, so judges can see the system running. A real phone becomes a live node in under a minute at /camera. All lane geometry and landmarks are real OpenStreetMap data (30 lanes across 3 markets).
- **Privacy by design (DPDP Act):** frames are processed in memory on the node and thrown away. The server only accepts JSON under 2 KB. Each node has its own secret key.
- **Stack:** Next.js 16, TypeScript, Tailwind, Neon Postgres + Drizzle, MapLibre with OpenFreeMap tiles (no map API cost), MediaPipe Tasks Vision for on-device detection, Sarvam AI speech with a browser fallback. Deployed on Vercel and installable as an app (PWA).
- **Honest limits:** the node counts vehicles in the strip rather than tracking individual bays. Accuracy drops at night and with heavy overlap. A node needs the spots-in-view count set once.

## Demo video script (target 2:30)

| Time | Show | Say |
|---|---|---|
| 0:00 | Sitabuldi main road, cars circling | "In Sitabuldi, cars circle the main road while the lanes 100 metres away sit half empty. Nobody knows they're there." |
| 0:12 | A shop gate camera / CCTV pole | "But Nagpur already has eyes on these lanes: shop cameras and Smart City CCTV." |
| 0:20 | SpotLens home: the camera story | "SpotLens turns them into parking counters, without sending a single frame of video." |
| 0:30 | Phone opens /camera, picks a lane, marks the strip, points at real parked cars; boxes appear | "Any old phone becomes a camera node. It detects cars and bikes on the phone itself." |
| 0:50 | The "What left this phone" panel: ~70 bytes JSON, frames uploaded 0, video 0 bytes | "This is everything it sends: a number. No faces, no plates, no video. Seventy bytes every thirty seconds." |
| 1:05 | Driver app: the same lane now shows "Camera · live" and its free spots | "Seconds later, drivers see it." |
| 1:15 | Tap mic, say "सीताबर्डी में पार्किंग"; area map with camera lanes | "Drivers ask in Hindi, Marathi or English and see every side lane, with the camera-counted ones marked." |
| 1:35 | Tap a lane → Navigate | "One tap to the lane's entrance." |
| 1:45 | City dashboard: camera network (online, coverage, 0 bytes video), then spillover chart | "For NMC: the camera network at a glance, and proof it works. Spillover down, search time down." |
| 2:05 | How it works: start small → scale | "Start with an old phone on one shop. Grow to shop DVRs. Then plug in the city's own CCTV. Only numbers ever cross the network." |
| 2:20 | Home screen | "SpotLens. The cameras were already watching. Now they help you park." |
