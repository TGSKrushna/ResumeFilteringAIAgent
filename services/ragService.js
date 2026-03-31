const pool = require("../db");
const { getEmbedding } = require("./embeddingService");
const axios = require("axios");
require("dotenv").config();

function normalizeArrayField(value) {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  return String(value)
    .split(/[,;\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function candidateContext(candidate, index) {
  const skills = normalizeArrayField(candidate.skills).join(", ");
  const roles = normalizeArrayField(candidate.roles).join(", ");
  const companies = normalizeArrayField(candidate.companies).join(", ");
  const domains = normalizeArrayField(candidate.domains).join(", ");
  return `Candidate ${index}:
Name: ${candidate.name || "Unknown"}
Location: ${candidate.location || "Unknown"}
Skills: ${skills || "N/A"}
Experience: ${candidate.experience_years ?? "N/A"}
Roles: ${roles || "N/A"}
Domains: ${domains || "N/A"}
Resume text:
${(candidate.resume_text || "").slice(0, 1200)}
`;
}

async function searchCandidates(query, limit = 5) {
  const queryEmbedding = await getEmbedding(query);
  const result = await pool.query(
    `
      SELECT id, name, skills, location, resume_text,
      (
        SELECT SUM(x.a * y.b) /
          NULLIF(
            SQRT(SUM(x.a * x.a)) * SQRT(SUM(y.b * y.b)),
            0
          )
        FROM unnest(resume_embedding) WITH ORDINALITY AS x(a, i)
        JOIN unnest($1::real[]) WITH ORDINALITY AS y(b, i) USING (i)
      ) AS similarity
      FROM candidates
      ORDER BY similarity DESC NULLS LAST
      LIMIT $2
    `,
    [queryEmbedding, limit],
  );

  return result.rows.map((row) => ({
    ...row,
    skills: normalizeArrayField(row.skills),
  }));
}

async function answerRecruiterQuery(query, limit = 5) {
  const candidates = await searchCandidates(query, limit);
  const context = candidates
    .map((candidate, index) => candidateContext(candidate, index + 1))
    .join("\n---\n");

  const prompt = `You are a recruiting intelligence assistant. Use only the candidate contexts below to answer the user query. Do not hallucinate. Provide a prioritized list of the best matching candidates and explain why they match the request.

User query: ${query}

Candidate contexts:
${context}

Answer:`;

  const response = await axios.post(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      model: process.env.CHAT_MODEL || "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a helpful recruiter assistant that summarizes candidate fit based on resume metadata and text.",
        },
        { role: "user", content: prompt },
      ],
      max_tokens: 512,
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
    },
  );

  const answer =
    response.data?.choices?.[0]?.message?.content ||
    "No answer could be generated from the retrieved candidate data.";

  return { query, answer, candidates };
}

module.exports = { searchCandidates, answerRecruiterQuery };
