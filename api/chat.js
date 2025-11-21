import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

export default async function handler(req, res) {
  try {
    // Vercel parsea automáticamente JSON
    const userMessage = req.body?.message;

    if (!userMessage) {
      return res.status(400).json({ error: "Falta el campo 'message'" });
    }

    // ID de tu asistente en Vercel env
    const assistantId = process.env.ASSISTANT_ID;

    // Crear hilo
    const thread = await client.beta.threads.create();

    // Mensaje del usuario al asistente
    await client.beta.threads.messages.create(thread.id, {
      role: "user",
      content: userMessage
    });

    // Lanzar run
    const run = await client.beta.threads.runs.create(thread.id, {
      assistant_id: assistantId
    });

    // Polling más robusto para evitar timeouts
    let runStatus = await client.beta.threads.runs.retrieve(thread.id, run.id);

    const started = Date.now();

    while (runStatus.status !== "completed") {
      await new Promise(r => setTimeout(r, 800)); // polling estable

      runStatus = await client.beta.threads.runs.retrieve(thread.id, run.id);

      if (Date.now() - started > 25000) {
        throw new Error("Timeout: la ejecución del asistente tardó demasiado.");
      }
    }

    // Obtener mensajes del asistente
    const messages = await client.beta.threads.messages.list(thread.id);

    const assistantMessage =
      messages.data[0]?.content[0]?.text?.value ?? "No pude obtener respuesta.";

    // RESPUESTA FINAL
    return res.status(200).json({
      reply: assistantMessage
    });

  } catch (err) {
    console.error("Error:", err);
    return res.status(500).json({
      error: err.message || "Error desconocido"
    });
  }
}
