const axios = require("axios");
require("dotenv").config();

async function getEmbedding(text) {
  const response = await axios.post(
    "https://openrouter.ai/api/v1/embeddings",
    {
      model: process.env.EMBEDDING_MODEL,
      input: text,
    },
    {
      headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` },
    },
  );

  return response.data.data[0].embedding; // array of floats
}

module.exports = { getEmbedding };
