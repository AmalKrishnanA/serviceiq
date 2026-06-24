const { OLLAMA_BASE_URL, OLLAMA_MODEL, SYSTEM_PROMPT } = require('../config/ollama');
const { buildVehicleContext } = require('./vehicleContextBuilder');

async function generateChecklist(vehicleData) {
  const vehicleContext = buildVehicleContext(vehicleData);
  const prompt = SYSTEM_PROMPT + '\n\n' + vehicleContext;

  const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      prompt,
      stream: false,
      format: 'json',
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Ollama request failed (${response.status}): ${body}`);
  }

  const result = await response.json();
  const checklist = JSON.parse(result.response);

  if (!checklist.vehicle_summary || !Array.isArray(checklist.checklist)) {
    throw new Error('Ollama returned malformed checklist JSON');
  }

  return { checklist, modelUsed: result.model || OLLAMA_MODEL };
}

async function checkOllamaHealth() {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`);
  if (!response.ok) throw new Error('Ollama not reachable');
  const data = await response.json();
  const models = (data.models || []).map(m => m.name);
  return { reachable: true, models };
}

module.exports = { generateChecklist, checkOllamaHealth };
