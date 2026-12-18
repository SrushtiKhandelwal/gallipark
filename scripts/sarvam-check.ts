// Quick Sarvam key check (language detection, a few characters of credit). Run: pnpm sarvam:check
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

async function main() {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is not set in .env.local");
  for (const input of ["सीताबर्डी के पास पार्किंग कहाँ है", "धरमपेठ मध्ये पार्किंग कुठे आहे"]) {
    const res = await fetch("https://api.sarvam.ai/text-lid", {
      method: "POST",
      headers: { "api-subscription-key": key, "content-type": "application/json" },
      body: JSON.stringify({ input }),
    });
    const body = await res.json();
    console.log(res.status, body.language_code ?? body);
  }
}

main().catch((e) => {
  console.error("Sarvam check failed:", e.message);
  process.exit(1);
});
