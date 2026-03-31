const fs = require("fs");
let pdfParseImport;
try {
  pdfParseImport = require("pdf-parse");
} catch (err) {
  throw new Error(
    "Missing dependency: pdf-parse. Install it and restart the server.",
  );
}

const PDFParse =
  pdfParseImport.PDFParse ||
  pdfParseImport.default?.PDFParse ||
  pdfParseImport.default ||
  pdfParseImport;

async function extractTextFromPDF(filePath) {
  const dataBuffer = fs.readFileSync(filePath);

  if (typeof PDFParse !== "function") {
    throw new Error(
      "pdf-parse did not expose a usable parser class or function.",
    );
  }

  const parser = new PDFParse({ data: dataBuffer });
  const pdfData = await parser.getText();
  return pdfData?.text ?? pdfData;
}

module.exports = { extractTextFromPDF };
