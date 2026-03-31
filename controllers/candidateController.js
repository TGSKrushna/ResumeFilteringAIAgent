const pool = require("../db");
const { extractTextFromPDF } = require("../services/pdfService");
const {
  searchCandidates,
  answerRecruiterQuery,
} = require("../services/ragService");
const { getEmbedding } = require("../services/embeddingService");
const fs = require("fs");

function splitList(value) {
  if (!value) return [];
  return String(value)
    .split(/[,;\n•·•]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function extractCandidateMetadata(text) {
  const normalized = String(text).replace(/\r\n/g, "\n").replace(/\t/g, " ");

  const nameMatch = normalized.match(
    /(?:Name|Full Name)[:\s]+([A-Za-z ,.'"()\-]+)/i,
  );
  const name = nameMatch ? nameMatch[1].trim().split("\n")[0] : "Unknown";

  const skillsMatch = normalized.match(
    /(?:Skills|Technical Skills|Technologies)[:\s]*([\s\S]{1,250}?)(?:\n\n|\n[A-Z]|$)/i,
  );
  let skills = skillsMatch ? splitList(skillsMatch[1]) : [];

  if (!skills.length) {
    const fallbackSkills = [
      "JavaScript",
      "TypeScript",
      "Node.js",
      "React",
      "Laravel",
      "Azure",
      "AWS",
      "Docker",
      "Kubernetes",
      "Microservices",
      "SQL",
      "NoSQL",
      "Python",
      "Java",
      "PHP",
      "HTML",
      "CSS",
      "MongoDB",
      "Express",
      "REST",
      "GraphQL",
    ];
    skills = fallbackSkills.filter((skill) =>
      new RegExp(`\\b${skill}\\b`, "i").test(normalized),
    );
  }

  const locationMatch = normalized.match(
    /(?:Location|Current Location|Based in)[:\s]*([^\n]+)/i,
  );
  const location = locationMatch ? locationMatch[1].trim() : "";

  const experienceMatch = normalized.match(
    /(\d+(?:\.\d+)?)\s*\+?\s*(?:years|yrs|year)\b/i,
  );
  const experience_years = experienceMatch
    ? parseFloat(experienceMatch[1])
    : null;

  const roleMatch = normalized.match(
    /(?:Role|Position|Designation|Title)[:\s]*([^\n]+)/i,
  );
  const roles = roleMatch ? splitList(roleMatch[1]) : [];

  const companiesMatch = normalized.match(
    /(?:Company|Employer|Organization|Organisation)[:\s]*([^\n]+)/i,
  );
  const companies = companiesMatch ? splitList(companiesMatch[1]) : [];

  const domainKeywords = [
    "healthcare",
    "finance",
    "fintech",
    "ecommerce",
    "education",
    "cloud",
    "microservices",
    "ai",
    "machine learning",
    "saas",
    "telecom",
    "government",
  ];
  const domains = Array.from(
    new Set(
      domainKeywords.filter((keyword) =>
        new RegExp(`\\b${keyword}\\b`, "i").test(normalized),
      ),
    ),
  );

  return {
    name,
    skills,
    experience_years,
    companies,
    location,
    roles,
    domains,
    summary: normalized.slice(0, 1200),
  };
}

async function getCandidateTableColumns() {
  const result = await pool.query(
    "SELECT column_name FROM information_schema.columns WHERE table_name = 'candidates' AND table_schema = current_schema();",
  );
  return result.rows.map((row) => row.column_name);
}

async function uploadResume(req, res) {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ message: "No file uploaded" });

    const text = await extractTextFromPDF(file.path);
    const embedding = await getEmbedding(text);
    const metadata = extractCandidateMetadata(text);

    const availableColumns = await getCandidateTableColumns();
    const columns = ["name", "skills", "resume_text", "resume_embedding"];
    const values = [metadata.name, metadata.skills, text, embedding];

    if (
      availableColumns.includes("experience_years") &&
      metadata.experience_years !== null
    ) {
      columns.push("experience_years");
      values.push(metadata.experience_years);
    }
    if (availableColumns.includes("companies") && metadata.companies.length) {
      columns.push("companies");
      values.push(metadata.companies);
    }
    if (availableColumns.includes("location") && metadata.location) {
      columns.push("location");
      values.push(metadata.location);
    }
    if (availableColumns.includes("roles") && metadata.roles.length) {
      columns.push("roles");
      values.push(metadata.roles);
    }
    if (availableColumns.includes("domains") && metadata.domains.length) {
      columns.push("domains");
      values.push(metadata.domains);
    }
    if (availableColumns.includes("candidate_metadata")) {
      columns.push("candidate_metadata");
      values.push(metadata);
    }

    const placeholders = values.map((_, index) => `$${index + 1}`).join(", ");
    const result = await pool.query(
      `INSERT INTO candidates (${columns.join(", ")}) VALUES (${placeholders}) RETURNING *`,
      values,
    );

    fs.unlinkSync(file.path);
    res.json({
      message: "Resume uploaded",
      candidate: result.rows[0],
      metadata,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
}

function parseQueryBody(body) {
  if (!body) return null;

  if (typeof body === "object") {
    return body.query || null;
  }

  if (typeof body === "string") {
    const trimmed = body.trim();
    if (!trimmed) return null;

    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        const parsed = JSON.parse(trimmed);
        return parsed.query || null;
      } catch (err) {
        // Fallback to loose text parsing
      }
    }

    const match = trimmed.match(/query\s*[:=]\s*['"]?(.+?)['"]?\s*$/i);
    if (match) {
      return match[1].trim();
    }

    return trimmed;
  }

  return null;
}

async function searchHandler(req, res) {
  try {
    const query = parseQueryBody(req.body);
    if (!query) return res.status(400).json({ error: "Query is required." });

    const candidates = await searchCandidates(query, 10);
    res.json({ query, candidates });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
}

async function queryHandler(req, res) {
  try {
    const query = parseQueryBody(req.body);
    if (!query) return res.status(400).json({ error: "Query is required." });

    const answer = await answerRecruiterQuery(query, 5);
    res.json(answer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
}

module.exports = { uploadResume, searchHandler, queryHandler };
