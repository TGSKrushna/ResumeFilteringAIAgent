const express = require("express");
const router = express.Router();
const multer = require("multer");
const {
  uploadResume,
  searchHandler,
  queryHandler,
} = require("../controllers/candidateController");

const upload = multer({ dest: "uploads/" });
const textParser = express.text({ type: "*/*" });

/**
 * @openapi
 * /candidates/upload:
 *   post:
 *     summary: Upload a candidate resume PDF
 *     tags:
 *       - Candidates
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               resume:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Resume uploaded successfully
 *       400:
 *         description: No file uploaded
 */
router.post("/upload", upload.single("resume"), uploadResume);

/**
 * @openapi
 * /candidates/search:
 *   post:
 *     summary: Retrieve top matching candidates for a search query
 *     tags:
 *       - Candidates
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               query:
 *                 type: string
 *             required:
 *               - query
 *     responses:
 *       200:
 *         description: Search results returned
 */
router.post("/search", textParser, searchHandler);

/**
 * @openapi
 * /candidates/query:
 *   post:
 *     summary: Answer recruiter-style queries with RAG-powered candidate recommendations
 *     tags:
 *       - Candidates
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               query:
 *                 type: string
 *             required:
 *               - query
 *     responses:
 *       200:
 *         description: RAG answer and candidate context returned
 */
router.post("/query", textParser, queryHandler);

module.exports = router;
