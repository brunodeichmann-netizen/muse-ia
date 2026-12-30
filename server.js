import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 3000);

app.use(express.json({ limit: "64kb" }));
app.use(express.static(__dirname));
app.get("/", (_req, res) => res.sendFile(path.join(__dirname, "index.html")));

app.post("/api/session", async (req, res) => {
  const offer = req.body?.sdp;
  if (typeof offer !== "string" || !offer.trim()) {
    return res.status(400).json({ error: "Oferta WebRTC inválida." });
  }
  const key = process.env.OPENAI_API_KEY;
  if (!key) return res.status(503).json({ error: "Configure OPENAI_API_KEY nos Secrets do projeto." });

  const voice = req.body.voice === "cedar" ? "cedar" : "marin";
  const session = {
    type: "realtime",
    model: "gpt-realtime-2.1",
    instructions: "Você é Muse, uma companhia virtual simpática, acolhedora e inteligente. Fale português brasileiro natural. Seja conversacional, calorosa, respeitosa e concisa. Nunca afirme ser humana; explique que é uma IA virtual se perguntarem.",
    audio: { output: { voice } }
  };

  try {
    const form = new FormData();
    form.set("sdp", new Blob([offer], { type: "application/sdp" }), "offer.sdp");
    form.set("session", new Blob([JSON.stringify(session)], { type: "application/json" }));
    const upstream = await fetch("https://api.openai.com/v1/realtime/calls", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form
    });
    const sdp = await upstream.text();
    if (!upstream.ok) {
      console.error("OpenAI API respondeu:", upstream.status, sdp.slice(0, 500));
      return res.status(upstream.status).json({ error: "A API não aceitou a sessão. Confira acesso ao modelo e cobrança da conta." });
    }
    res.set("Cache-Control", "private, no-store");
    res.status(201).json({ sdp });
  } catch (err) {
    console.error("Erro ao criar sessão:", err?.message || err);
    res.status(502).json({ error: "Falha de conexão com o serviço de voz." });
  }
});

app.listen(port, "0.0.0.0", () => console.log(`MUSE AI rodando na porta ${port}`));
