/**
 * 简易代理：转发前端请求到 DeepSeek API，避免在浏览器暴露密钥。
 * 密钥优先级：请求头 x-deepseek-key > 环境变量 DEEPSEEK_API_KEY > data/config.local.json.deepseekApiKey
 * 需要 Node 18+（原生 fetch），CommonJS 写法方便直接运行。
 */

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORT = process.env.PORT || 8000;
const ROOT = process.cwd();
const CONFIG_PATH = path.join(ROOT, "data", "config.local.json");

const handler = async (req, res) => {
  if (req.method === "POST" && req.url === "/api/deepseek") {
    const body = await readBody(req);
    try {
      const { topic = "arithmetic", apiKey: apiKeyFromBody = "" } = JSON.parse(body || "{}");
      const apiKey = resolveApiKey(req.headers["x-deepseek-key"], apiKeyFromBody);
      if (!apiKey) throw new Error("缺少 DeepSeek API Key");

      const prompt = buildPrompt(topic);
      const apiRes = await fetch("https://api.deepseek.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "deepseek-reasoner",
          messages: [
            { role: "system", content: "你是数学辅导 AI，生成一道题目，并用分步讲解回答。" },
            { role: "user", content: prompt },
          ],
          temperature: 0.7,
        }),
      });

      if (!apiRes.ok) {
        const text = await apiRes.text();
        throw new Error(`DeepSeek API error: ${apiRes.status} ${text}`);
      }

      const data = await apiRes.json();
      const content = data.choices?.[0]?.message?.content || "";
      const parsed = parseContent(content);
      sendJson(res, 200, parsed);
    } catch (err) {
      sendJson(res, 500, { error: err.message });
    }
    return;
  }

  if (req.method === "POST" && req.url === "/api/deepseekqa") {
    const body = await readBody(req);
    try {
      const { question = "", apiKey: apiKeyFromBody = "" } = JSON.parse(body || "{}");
      const apiKey = resolveApiKey(req.headers["x-deepseek-key"], apiKeyFromBody);
      if (!apiKey) throw new Error("缺少 DeepSeek API Key");

      const apiRes = await fetch("https://api.deepseek.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "deepseek-reasoner",
          messages: [
            { role: "system", content: "你是耐心的数学答疑助手，回答要分步且简洁。" },
            { role: "user", content: `请用中文回答学生问题：${question}` },
          ],
          temperature: 0.6,
        }),
      });

      if (!apiRes.ok) {
        const text = await apiRes.text();
        throw new Error(`DeepSeek API error: ${apiRes.status} ${text}`);
      }

      const data = await apiRes.json();
      const content = data.choices?.[0]?.message?.content || "未返回内容";
      sendJson(res, 200, { answer: content });
    } catch (err) {
      sendJson(res, 500, { error: err.message });
    }
    return;
  }

  // 静态文件服务，便于同端口运行
  const filePath = path.join(ROOT, req.url.split("?")[0]);
  const safePath = path.normalize(filePath);
  if (!safePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  let target = safePath;
  if (req.url === "/" || req.url.startsWith("/?")) {
    target = path.join(ROOT, "index.html");
  }
  fs.readFile(target, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(target);
    const type =
      ext === ".html"
        ? "text/html"
        : ext === ".js"
        ? "application/javascript"
        : ext === ".css"
        ? "text/css"
        : ext === ".json"
        ? "application/json"
        : "text/plain";
    res.writeHead(200, { "Content-Type": type });
    res.end(data);
  });
};

function buildPrompt(topic) {
  const mapping = {
    arithmetic: "生成一道 3-18 的整数范围的四则运算题，确保答案为整数。",
    fractions: "生成一道分数加法题，给出通分与约分步骤。",
    equation: "生成一道一元一次方程题，给出移项、除法解的步骤。",
  };
  return `${mapping[topic] || mapping.arithmetic} 输出 JSON，字段question 和steps，用中文。`;
}

function parseContent(text) {
  try {
    const jsonStart = text.indexOf("{");
    if (jsonStart >= 0) {
      const maybe = text.slice(jsonStart);
      const parsed = JSON.parse(maybe);
      if (parsed.question && parsed.steps) return parsed;
    }
  } catch (_) {
    /* fall through */
  }
  return { question: "生成失败", steps: text || "未返回内容" };
}

function resolveApiKey(headerKey = "", bodyKey = "") {
  const fromHeader = String(headerKey || "").trim();
  if (fromHeader) return fromHeader;
  const fromBody = String(bodyKey || "").trim();
  if (fromBody) return fromBody;
  const fromEnv = String(process.env.DEEPSEEK_API_KEY || "").trim();
  if (fromEnv) return fromEnv;
  const fromFile = readKeyFromFile();
  return fromFile;
}

function readKeyFromFile() {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return String(parsed.deepseekApiKey || "").trim();
  } catch (_) {
    return "";
  }
}

function readBody(req) {
  return new Promise((resolve) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => resolve(body));
  });
}

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(payload));
}

http.createServer(handler).listen(PORT, () => {
  console.log(`Proxy server on http://localhost:${PORT} (POST /api/deepseek)`);
});
