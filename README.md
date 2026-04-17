# Chatbot QA Integration Test

Script de prueba técnica que simula conversaciones entre **Groq** (llama-3.1-8b-instant) como usuario simulado y **DialoGPT** (HuggingFace) como chatbot, evaluando la calidad de las respuestas en 4 escenarios distintos.

---

## 🛠 Tecnologías

- **Node.js** v18+
- **Groq** (`llama-3.1-8b-instant`) — usuario simulado con IA
- **DialoGPT-medium** (HuggingFace Inference API) — chatbot evaluado
- **dotenv** — manejo de variables de entorno

---

## 📁 Estructura del proyecto

```
chatbot-qa/
├── index.js          ← script principal
├── package.json
├── .env.example      ← variables de entorno sin valores reales
├── README.md
└── output/
    ├── escenario-1-consulta-simple.json
    ├── escenario-2-cambio-de-tema.json
    ├── escenario-3-expresion-emocional.json
    └── escenario-4-preguntas-filosoficas.json
```

---

## ⚙️ Instalación y configuración

### 1. Clonar el repositorio

```bash
git clone <url-del-repo>
cd chatbot-qa
```

### 2. Instalar dependencias

```bash
npm install
```

### 3. Configurar variables de entorno

```bash
cp .env.example .env
```

Edita el archivo `.env` y agrega tus tokens:

```env
GROQ_API_KEY=tu_api_key_de_groq
HF_TOKEN=tu_token_de_huggingface
```

#### ¿Cómo obtener los tokens?

**Groq API Key:**
1. Ve a [https://console.groq.com](https://console.groq.com)
2. Crea una cuenta o inicia sesión
3. Ve a "API Keys" → "Create API Key"

**HuggingFace Token:**
1. Ve a [https://huggingface.co/settings/tokens](https://huggingface.co/settings/tokens)
2. Crea una cuenta o inicia sesión
3. Crea un token con permisos de lectura (Read)

---

## ▶️ Ejecutar el script

```bash
npm start
```

El script:
1. Ejecuta los 4 escenarios en secuencia
2. Muestra el progreso en consola turno a turno
3. Guarda los resultados en la carpeta `/output`

---

## 📊 Escenarios

| # | Nombre | Descripción |
|---|--------|-------------|
| 1 | Consulta simple | Saludo → pregunta general → pedir más info |
| 2 | Cambio de tema | Inicia hablando de películas, cambia abruptamente a otro tema |
| 3 | Expresión emocional | Compartir estrés/emociones, evaluar empatía del bot |
| 4 | Preguntas filosóficas | Preguntas abstractas sobre IA y pensamiento |

---

## 📄 Formato de salida

Cada escenario genera un archivo JSON en `/output`:

```json
{
  "escenario": "escenario-1-consulta-simple",
  "turnos": [
    { "rol": "groq", "mensaje": "Hey! How are you doing today?" },
    { "rol": "dialogpt", "mensaje": "I'm doing well, thanks for asking!" },
    ...
  ],
  "veredicto": "PASS | FAIL | PARCIAL",
  "analisis": "Explicación breve del resultado escrita por Groq"
}
```

### Criterios del veredicto

- **PASS** — El chatbot entendió los mensajes y respondió de forma coherente
- **PARCIAL** — Algunas respuestas fueron coherentes pero hubo inconsistencias
- **FAIL** — El chatbot no mantuvo el contexto o las respuestas no tuvieron sentido

---

## 📝 Notas técnicas

- DialoGPT recibe el historial completo (`past_user_inputs` + `generated_responses`) en cada turno
- Groq analiza toda la conversación al final para generar el veredicto
- Se incluye un delay de 2 segundos entre escenarios para respetar rate limits
- Los errores de API son capturados y no interrumpen la ejecución
