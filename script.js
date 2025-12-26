const problemDisplay = document.getElementById('problemDisplay');
const solutionDisplay = document.getElementById('solutionDisplay');
const generateBtn = document.getElementById('generateBtn');
const solutionBtn = document.getElementById('solutionBtn');
const topicSelect = document.getElementById('topicSelect');
const questionInput = document.getElementById('questionInput');
const askBtn = document.getElementById('askBtn');
const qaDisplay = document.getElementById('qaDisplay');
const aiToggle = document.getElementById('aiToggle');
const apiKeyInput = document.getElementById('apiKeyInput');
const saveKeyBtn = document.getElementById('saveKeyBtn');
const keyStatus = document.getElementById('keyStatus');

const KEY_STORAGE = 'deepseek-api-key';

let lastProblem = null;
let knowledgeBase = [];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateArithmetic() {
  const a = randInt(3, 18);
  const b = randInt(2, 12);
  const ops = ['+', '-', '×', '÷'];
  const op = ops[randInt(0, ops.length - 1)];
  let question = `${a} ${op} ${b} = ?`;
  let steps = '';
  let answer;
  switch (op) {
    case '+':
      answer = a + b;
      steps = `1) 把两个数对齐：${a} + ${b}\n2) 逐位相加得到 ${answer}`;
      break;
    case '-':
      answer = a - b;
      steps = `1) 对齐数位：${a} - ${b}\n2) 从高位开始相减，结果 ${answer}`;
      break;
    case '×':
      answer = a * b;
      steps = `1) 拆成 ${a} × ${b} = ${a} × (${b - 1} + 1)\n2) ${a} × (${b - 1}) + ${a} = ${answer}`;
      break;
    case '÷':
      answer = (a * b) / b;
      question = `${a * b} ÷ ${b} = ?`;
      steps = `1) 先看 ${a * b} 是否能被 ${b} 整除\n2) ${a * b} ÷ ${b} = ${(a * b) / b}\n3) 结果是 ${(a * b) / b}`;
      break;
    default:
      answer = '';
  }
  return { question, steps: `${steps}\n最终答案：${answer}` };
}

function generateFraction() {
  const a = randInt(1, 8);
  const b = randInt(a + 1, 12);
  const c = randInt(1, 8);
  const d = randInt(c + 1, 12);
  const gcd = (x, y) => (y === 0 ? x : gcd(y, x % y));
  const lcm = (x, y) => (x * y) / gcd(x, y);
  const common = lcm(b, d);
  const aScaled = a * (common / b);
  const cScaled = c * (common / d);
  const sum = aScaled + cScaled;
  const divisor = gcd(sum, common);
  const finalNum = sum / divisor;
  const finalDen = common / divisor;
  const question = `${a}/${b} + ${c}/${d} = ?`;
  const steps = [
    `1) 求最小公倍数：lcm(${b}, ${d}) = ${common}`,
    `2) 通分：${a}/${b} -> ${aScaled}/${common}；${c}/${d} -> ${cScaled}/${common}`,
    `3) 相加：(${aScaled} + ${cScaled})/${common} = ${sum}/${common}`,
    `4) 约分：分子分母同时除以 ${divisor}`,
    `5) 最终答案：${finalNum}/${finalDen}`
  ].join('\n');
  return { question, steps };
}

function generateEquation() {
  const x = randInt(2, 9);
  const k = randInt(2, 6);
  const b = randInt(-6, 6);
  const result = k * x + b;
  const question = `求解方程：${k}x ${b >= 0 ? '+ ' + b : '- ' + Math.abs(b)} = ${result}`;
  const steps = [
    `1) 移项：${k}x = ${result} ${b >= 0 ? '- ' + b : '+ ' + Math.abs(b)} = ${result - b}`,
    `2) 两边同除以 ${k}：x = (${result - b}) / ${k}`,
    `3) 计算得到：x = ${(result - b) / k}`
  ].join('\n');
  return { question, steps };
}

function generateProblem(topic) {
  if (topic === 'fractions') return generateFraction();
  if (topic === 'equation') return generateEquation();
  return generateArithmetic();
}

async function showProblem() {
  const topic = topicSelect.value;
  solutionDisplay.textContent = '';

  if (aiToggle.checked) {
    const apiKey = getApiKey();
    if (!apiKey) {
      aiToggle.checked = false;
      problemDisplay.textContent = '未填写 API Key，已自动回退本地生成。';
    } else {
      problemDisplay.textContent = '调用真实 AI 中...';
      try {
        const aiResult = await callDeepseek(topic, apiKey);
        lastProblem = aiResult;
        problemDisplay.textContent = aiResult.question;
        solutionDisplay.textContent = '';
        return;
      } catch (e) {
        problemDisplay.textContent = `AI 调用失败：${e.message || e}。已回退本地生成。`;
      }
    }
  }

  lastProblem = generateProblem(topic);
  problemDisplay.textContent = lastProblem.question;
}

function showSolution() {
  if (!lastProblem) {
    solutionDisplay.textContent = '请先生成题目。';
    return;
  }
  solutionDisplay.textContent = lastProblem.steps;
}

async function loadKnowledge() {
  try {
    const res = await fetch('data/math_knowledge.json');
    knowledgeBase = await res.json();
  } catch (err) {
    qaDisplay.textContent = '知识库加载失败，请通过本地服务器访问。';
  }
}

function answerQuestion() {
  const text = questionInput.value.trim();
  if (!text) {
    qaDisplay.textContent = '请输入问题或关键词。';
    return;
  }

  if (aiToggle.checked) {
    const apiKey = getApiKey();
    if (!apiKey) {
      aiToggle.checked = false;
      qaDisplay.textContent = '未填写 API Key，已切换本地知识库。';
      answerFromLocal(text);
      return;
    }
    qaDisplay.textContent = '调用真实 AI 中...';
    callDeepseekQA(text, apiKey)
      .then((answer) => {
        qaDisplay.innerHTML = answer;
      })
      .catch((err) => {
        qaDisplay.textContent = `AI 调用失败：${err.message || err}。已回退本地知识库。`;
        answerFromLocal(text);
      });
    return;
  }

  answerFromLocal(text);
}

function answerFromLocal(text) {
  const lower = text.toLowerCase();
  const scored = knowledgeBase
    .map((item) => {
      const score = item.keywords.reduce((acc, k) => acc + (lower.includes(k) ? 1 : 0), 0);
      return { ...item, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    qaDisplay.textContent = '知识库暂无相关内容。试试输入：勾股定理，等差数列，函数定义域。';
    return;
  }

  const best = scored[0];
  qaDisplay.innerHTML = `<strong>${best.title}</strong><br>${best.answer}`;
}

async function callDeepseek(topic, apiKey) {
  const resp = await fetch('/api/deepseek', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-deepseek-key': apiKey
    },
    body: JSON.stringify({ topic })
  });
  if (!resp.ok) {
    const detail = await safeText(resp);
    throw new Error(`DeepSeek API 调用失败 (${resp.status}): ${detail}`);
  }
  return resp.json();
}

async function callDeepseekQA(question, apiKey) {
  const resp = await fetch('/api/deepseekqa', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-deepseek-key': apiKey
    },
    body: JSON.stringify({ question })
  });
  if (!resp.ok) {
    const detail = await safeText(resp);
    throw new Error(`DeepSeek QA 调用失败 (${resp.status}): ${detail}`);
  }
  const data = await resp.json();
  return data.answer || '未返回答案。';
}

function getApiKey() {
  const inline = apiKeyInput ? apiKeyInput.value.trim() : '';
  if (inline) return inline;
  return localStorage.getItem(KEY_STORAGE) || '';
}

function bindApiKeyEvents() {
  if (!apiKeyInput || !saveKeyBtn || !keyStatus) return;
  const saved = localStorage.getItem(KEY_STORAGE) || '';
  apiKeyInput.value = saved;
  updateKeyStatus(saved);

  saveKeyBtn.addEventListener('click', () => {
    const value = apiKeyInput.value.trim();
    if (value) {
      localStorage.setItem(KEY_STORAGE, value);
      updateKeyStatus(value);
      keyStatus.textContent = '已保存，只存于本地浏览器。';
    } else {
      localStorage.removeItem(KEY_STORAGE);
      updateKeyStatus('');
      keyStatus.textContent = '已清空，默认使用本地逻辑。';
    }
  });
}

function updateKeyStatus(value) {
  if (!keyStatus) return;
  keyStatus.textContent = value ? '已保存，将调用真实 AI' : '未设置，将使用本地逻辑';
}

async function safeText(resp) {
  try {
    return await resp.text();
  } catch (_) {
    return '无返回文本';
  }
}

generateBtn.addEventListener('click', showProblem);
solutionBtn.addEventListener('click', showSolution);
askBtn.addEventListener('click', answerQuestion);

bindApiKeyEvents();
loadKnowledge();
