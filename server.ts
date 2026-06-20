import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware
  app.use(express.json({ limit: "15mb" }));

  // Initialize server-side Gemini SDK Client
  const apiKey = process.env.GEMINI_API_KEY;
  const ai = new GoogleGenAI({
    apiKey: apiKey || 'MOCK_KEY',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  // API endpoint for economic and financial Q&A matching user's request
  app.post("/api/ask", async (req, res) => {
    try {
      const { question, contextText, economicContext } = req.body;
      
      if (!question) {
        return res.status(400).json({ error: "A pergunta é obrigatória." });
      }

      if (!apiKey) {
        return res.status(500).json({ 
          error: "A chave API do Gemini (GEMINI_API_KEY) não está configurada no ambiente. Adicione-a na aba Secrets do AI Studio." 
        });
      }

      const systemInstruction = `Você é o EcoScribe AI Core, um assistente analítico econômico e secretário corporativo altamente experiente.
Seu objetivo é analisar as transcrições contínuas fornecidas e responder à pergunta do usuário de forma útil, precisa, profissional e com excelente clareza econômica.
Use termos profissionais de economia e mercado financeiro apropriados ao contexto selecionado: ${economicContext || 'geral'}.
Estruture sua resposta usando markdown limpo com títulos, marcadores e negrito para destacar valores ou indicadores fundamentais.
Se a transcrição estiver vazia ou não tiver informações suficientes para responder, avise ao usuário educadamente, mas também forneça uma resposta conceitual relevante de economia ligada à pergunta dele de forma que agregue muito valor administrativo.`;

      const prompt = `Transcrição Atual da Reunião/Ata:
"${contextText || '(Nenhuma transcrição de voz gravada até o momento)'}"

Pergunta do Usuário:
"${question}"`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.35,
        }
      });

      res.json({ answer: response.text });
    } catch (error: any) {
      console.error("Erro no processamento da IA:", error);
      res.status(500).json({ error: error?.message || "Ocorreu um erro ao processar sua pergunta com a IA." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath, {
      setHeaders: (res, filePath) => {
        const ext = path.extname(filePath).toLowerCase();
        if (ext === '.js' || ext === '.mjs') {
          res.setHeader('Content-Type', 'application/javascript; charset=UTF-8');
        } else if (ext === '.css') {
          res.setHeader('Content-Type', 'text/css; charset=UTF-8');
        } else if (ext === '.json') {
          res.setHeader('Content-Type', 'application/json; charset=UTF-8');
        } else if (ext === '.png') {
          res.setHeader('Content-Type', 'image/png');
        } else if (ext === '.jpg' || ext === '.jpeg') {
          res.setHeader('Content-Type', 'image/jpeg');
        } else if (ext === '.svg') {
          res.setHeader('Content-Type', 'image/svg+xml');
        }
      }
    }));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
