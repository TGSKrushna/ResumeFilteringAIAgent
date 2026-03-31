const express = require("express");
const app = express();
const candidateRoutes = require("./routes/candidateRoutes");
const setupSwagger = require("./swagger/swagger");
const pool = require("./db");

app.use("/candidates", candidateRoutes);

setupSwagger(app);

async function startServer() {
  try {
    await pool.ensureSchema();
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  } catch (error) {
    console.error("Failed to initialize database schema:", error);
    process.exit(1);
  }
}

startServer();
