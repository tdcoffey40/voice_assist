const { OpenAI } = require('openai');
require('dotenv').config();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/**
 * @param {string} prompt - The prompt to send to the model
 * @returns {Promise<string>} - The model's response
 */
async function getMiniCompletion(prompt) {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY not set in environment');
  }
  const response = await openai.chat.completions.create({
    model: 'gpt-5-mini', 
    messages: [
      { role: 'system', content: 'You are a helpful assistant.' },
      { role: 'user', content: prompt }
    ],
  });
  return response.choices[0].message.content.trim();
}

module.exports = { getMiniCompletion };
