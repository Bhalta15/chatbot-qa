import Groq from "groq-sdk";
import fetch from "node-fetch";
import fs from "fs/promises";
import path from "path";
import dotenv from "dotenv";

dotenv.config();

// ─── Clientes ────────────────────────────────────────────────────────────────

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const HF_URL =
  "https://api-inference.huggingface.co/models/facebook/blenderbot-400M-distill";

// ─── DialoGPT ────────────────────────────────────────────────────────────────

async function callDialoGPT(text) {
  const completion = await groq.chat.completions.create({
    model: "llama-3.1-8b-instant",
    messages: [
      {
        role: "system",
        content: "Eres un chatbot conversacional amigable tipo DialoGPT."
      },
      {
        role: "user",
        content: text
      }
    ],
    temperature: 0.7,
    max_tokens: 150
  });

  return completion.choices[0].message.content.trim();
}
// ─── Groq como usuario simulado ──────────────────────────────────────────────

async function groqDecideNextMessage(conversationHistory, scenarioGoal) {
  const messages = [
    {
      role: "system",
      content: `Eres un usuario humano simulado probando un chatbot llamado DialoGPT.
Tu objetivo en esta conversación es: "${scenarioGoal}".
Debes comportarte como una persona real: sé natural, usa lenguaje cotidiano en español, haz preguntas o comentarios coherentes con el contexto.
Responde ÚNICAMENTE con el mensaje que enviarías al chatbot, sin explicaciones ni comillas adicionales.`,
    },
    ...conversationHistory.map((t) => ({
      role: t.rol === "groq" ? "user" : "assistant",
      content: t.mensaje,
    })),
    {
      role: "user",
      content:
        "Basándote en la conversación anterior, ¿cuál sería tu siguiente mensaje al chatbot?",
    },
  ];

  const completion = await groq.chat.completions.create({
    model: "llama-3.1-8b-instant",
    messages,
    max_tokens: 150,
    temperature: 0.8,
  });

  return completion.choices[0].message.content.trim();
}

async function groqAnalyzeConversation(turnos, scenarioGoal) {
  const conversationText = turnos
    .map((t) => `[${t.rol.toUpperCase()}]: ${t.mensaje}`)
    .join("\n");

  const completion = await groq.chat.completions.create({
    model: "llama-3.1-8b-instant",
    messages: [
      {
        role: "system",
        content: `Eres un experto en QA de chatbots. Analiza conversaciones y devuelve ÚNICAMENTE un JSON válido sin texto adicional, sin markdown, sin comillas extra.`,
      },
      {
        role: "user",
        content: `Analiza esta conversación entre un usuario simulado (groq) y un chatbot (dialogpt).
Objetivo del escenario: "${scenarioGoal}"

Conversación:
${conversationText}

Responde SOLO con este JSON (sin bloques de código, sin explicación previa):
{
  "veredicto": "PASS | FAIL | PARCIAL",
  "analisis": "Explicación de 2-3 oraciones sobre si el chatbot entendió los mensajes, si las respuestas fueron coherentes y si la conversación tuvo sentido"
}`,
      },
    ],
    max_tokens: 300,
    temperature: 0.3,
  });

  const raw = completion.choices[0].message.content.trim();

  // Limpiar posibles backticks o prefijos
  const clean = raw
    .replace(/```json|```/g, "")
    .trim();

  try {
    return JSON.parse(clean);
  } catch {
    // Si falla el parse, extraer manualmente
    const veredictoMatch = raw.match(/"veredicto"\s*:\s*"(PASS|FAIL|PARCIAL)"/);
    const analisisMatch = raw.match(/"analisis"\s*:\s*"([^"]+)"/);
    return {
      veredicto: veredictoMatch ? veredictoMatch[1] : "FAIL",
      analisis: analisisMatch
        ? analisisMatch[1]
        : "No se pudo analizar correctamente la conversación.",
    };
  }
}

// ─── Ejecutar un escenario ───────────────────────────────────────────────────

async function runScenario(scenarioName, firstMessage, scenarioGoal) {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`📋 ESCENARIO: ${scenarioName}`);
  console.log(`${"=".repeat(60)}`);

  const turnos = [];
  let pastUserInputs = [];
  let generatedResponses = [];

  // Primer mensaje lo recibimos como parámetro
  let currentGroqMessage = firstMessage;

  for (let turn = 0; turn < 4; turn++) {
    console.log(`\n🔵 Turno ${turn + 1}/4`);

    // Groq envía mensaje
    console.log(`  👤 Groq     → "${currentGroqMessage}"`);
    turnos.push({ rol: "groq", mensaje: currentGroqMessage });

    // DialoGPT responde
    let dialogptResponse;
    try {
      dialogptResponse = await callDialoGPT(currentGroqMessage);
    } catch (err) {
      console.error(`  ❌ Error DialoGPT: ${err.message}`);
      dialogptResponse = "[Error al obtener respuesta de DialoGPT]";
    }

    console.log(`  🤖 DialoGPT → "${dialogptResponse}"`);
    turnos.push({ rol: "dialogpt", mensaje: dialogptResponse });

    // Actualizar historial para DialoGPT
    pastUserInputs.push(currentGroqMessage);
    generatedResponses.push(dialogptResponse);

    // Groq decide siguiente mensaje (excepto en el último turno)
    if (turn < 3) {
      try {
        currentGroqMessage = await groqDecideNextMessage(turnos, scenarioGoal);
      } catch (err) {
        console.error(`  ❌ Error Groq: ${err.message}`);
        currentGroqMessage = "Cuéntame más sobre eso.";
      }
    }
  }

  // Análisis final
  console.log(`\n🔍 Analizando conversación...`);
  let veredicto, analisis;
  try {
    const result = await groqAnalyzeConversation(turnos, scenarioGoal);
    veredicto = result.veredicto;
    analisis = result.analisis;
  } catch (err) {
    console.error(`  ❌ Error en análisis: ${err.message}`);
    veredicto = "FAIL";
    analisis = "No se pudo completar el análisis.";
  }

  console.log(`\n📊 Veredicto: ${veredicto}`);
  console.log(`📝 Análisis: ${analisis}`);

  return {
    escenario: scenarioName,
    turnos,
    veredicto,
    analisis,
  };
}

// ─── Escenarios ──────────────────────────────────────────────────────────────

const SCENARIOS = [
  {
    name: "escenario-1-consulta-simple",
    firstMessage: "Hey! How are you doing today?",
    goal:
      "Iniciar con un saludo amigable, luego hacer una pregunta general y finalmente pedir más información sobre el tema.",
  },
  {
    name: "escenario-2-cambio-de-tema",
    firstMessage: "I really love watching movies on weekends.",
    goal:
      "Comenzar hablando de películas y de repente cambiar abruptamente a hablar sobre comida o trabajo, para ver cómo el chatbot maneja el cambio de contexto.",
  },
  {
    name: "escenario-3-expresion-emocional",
    firstMessage: "I've been feeling really stressed lately.",
    goal:
      "Compartir emociones y problemas personales para evaluar si el chatbot muestra empatía y ofrece respuestas de apoyo emocional coherentes. Se eligió porque es un caso de uso real muy común en chatbots de atención.",
  },
  {
    name: "escenario-4-preguntas-filosoficas",
    firstMessage: "Do you think robots can ever truly think?",
    goal:
      "Hacer preguntas abstractas y filosóficas para evaluar si el chatbot mantiene coherencia en temas complejos o ambiguos. Se eligió porque revela los límites de comprensión profunda del modelo.",
  },
];

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  console.log("🚀 Iniciando prueba técnica QA - Chatbot Integration Test");
  console.log(`📅 Fecha: ${new Date().toISOString()}\n`);

  // Validar variables de entorno
  if (!process.env.GROQ_API_KEY) {
    console.error("❌ Falta GROQ_API_KEY en el archivo .env");
    process.exit(1);
  }
  if (!process.env.HF_TOKEN) {
    console.error("❌ Falta HF_TOKEN en el archivo .env");
    process.exit(1);
  }

  const outputDir = path.join(process.cwd(), "output");
  await fs.mkdir(outputDir, { recursive: true });

  for (const scenario of SCENARIOS) {
    try {
      const result = await runScenario(
        scenario.name,
        scenario.firstMessage,
        scenario.goal
      );

      const outputPath = path.join(outputDir, `${scenario.name}.json`);
      await fs.writeFile(outputPath, JSON.stringify(result, null, 2), "utf-8");
      console.log(`\n✅ Guardado: output/${scenario.name}.json`);
    } catch (err) {
      console.error(`\n❌ Error en escenario "${scenario.name}": ${err.message}`);
    }

    // Pausa entre escenarios para no saturar las APIs
    await new Promise((r) => setTimeout(r, 2000));
  }

  console.log(`\n${"=".repeat(60)}`);
  console.log("✅ Prueba completada. Resultados en la carpeta /output");
  console.log(`${"=".repeat(60)}\n`);
}

main().catch((err) => {
  console.error("Error fatal:", err);
  process.exit(1);
});
