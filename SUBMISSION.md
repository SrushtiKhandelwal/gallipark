# GalliPark — Junction 2027 submission (Team Fables)

Draft. Final numbers and links get filled in after deployment.

## Form fields

**Project title**
GalliPark — free side-lane parking, found in seconds

**Problem**
Problem 1: Hidden Parking in Nagpur's Side Lanes

**GitHub repo**
https://github.com/SrushtiKhandelwal/gallipark (private until submission: make it public or share with judges)

**Live demo**
https://gallipark.vercel.app (installable as an app: Chrome → Install / Add to Home screen)

**Demo video**
_(YouTube unlisted or Drive link, open to all)_

**Description** (what it is)
GalliPark makes the legal parking hidden in the side lanes ("gallis") of Sitabuldi, Dharampeth and Sadar visible to drivers. You open it before or while driving (or speak to it in Hindi, Marathi or English), and it shows you the nearest lanes that have free space right now. It shows how many spots are free for your car or two-wheeler, how far each lane is to walk, and whether it is NMC-verified. One tap starts navigation to the lane's entrance. Drivers, nearby shopkeepers ("Lane Mitras") and QR signs at each lane keep the status fresh with one-tap Free / Filling / Full reports. NMC and Traffic Police get a dashboard showing whether cars are actually moving off the main streets.

**Short explanation** (how it works)
1. Real lanes, not guesses. We pulled every side lane within walking distance of the three markets from OpenStreetMap (161 candidates). We picked 30 that are long enough to park in, and named each after a landmark people actually use (Liberty Square, Sitabuldi Fort, Alankar Theatre…).
2. An honest availability engine. Each lane's status blends:
   - recent reports, weighted by how much we trust the source (driver 1×, QR 1.2×, Lane Mitra 2×, officer 3×) and fading with a 15-minute half-life;
   - live check-ins ("I parked here" / "I left");
   - a time-of-day prediction for when nobody has reported.

   Every lane says whether its status is Live, Recent or Predicted.
3. It works for everyone. The whole app runs in English, Hindi and Marathi, with voice search for people who don't type. A QR sign at each lane works without installing anything. A Lane Mitra counter is built for shopkeepers. A big-text signboard can run on a cheap TV at the chowk. A chat bot demo shows that the same answers can go out over SMS or WhatsApp.
4. The city can measure it. The NMC dashboard tracks:
   - main-street spillover (before and after);
   - side-lane utilisation;
   - average search time;
   - report freshness;
   - language and voice use.

   It also turns those numbers into plain-language recommendations ("put a sign at Variety Square", "recruit a Lane Mitra for lane X") and prints a QR sign for every lane.

**Additional notes**
- Pilot history is simulated so judges can see how the system behaves over 28 days, and it is labelled as simulated everywhere. All lane geometry and landmarks are real OpenStreetMap data.
- Stack: Next.js 16, TypeScript, Tailwind, Neon Postgres + Drizzle, MapLibre with OpenFreeMap tiles (no API keys, no per-request cost), Sarvam AI for Indian-language speech with a browser fallback. Deployed on Vercel.
- Rollout plan: the PRD runs from 3 markets with QR signs and Lane Mitras to city-wide, with costs. See PRD.md.

## Demo video script (target 2:30)

| Time | Show | Say |
|---|---|---|
| 0:00 | Sitabuldi main road photo, then the GalliPark home screen | "In Sitabuldi, cars circle the main road while the lanes 100 metres away sit half empty. Nobody knows they're there." |
| 0:15 | Tap the mic and say "सीताबर्डी में पार्किंग" | "Ask in Hindi, Marathi or English." |
| 0:25 | Area page: map with green, amber and red lanes; the list | "Every real side lane, live. Green has space. It says how many spots, how far to walk, and whether NMC has verified it." |
| 0:45 | Tap a lane, then Navigate, then "I parked here" | "One tap to the lane's entrance. One tap when you park, so the next driver knows." |
| 1:00 | Phone scans the QR sign, then /r/ page, tap "Full" | "No app? Scan the sign at the lane. One tap updates it for everyone." |
| 1:15 | Lane Mitra counter | "Shopkeepers on each lane become Lane Mitras. Their updates count double." |
| 1:25 | Chowk signboard rotating EN, हिंदी, मराठी | "A cheap TV at the junction points drivers to the nearest free lane." |
| 1:35 | Chat bot: "धरमपेठ मध्ये पार्किंग" | "The same answer over SMS or WhatsApp." |
| 1:45 | NMC dashboard: spillover chart with the launch line; KPIs | "For NMC and Traffic Police: is it working? Main-street spillover is down, search time is down, and lane use is up." |
| 2:10 | Recommendations, then the printable QR signs | "Plain recommendations, and a sign for every lane ready to print." |
| 2:20 | Home screen | "GalliPark. The parking was always there. Now people can find it." |
