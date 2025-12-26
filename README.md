# AI 工具在数学学习中的应用（示例项目）

前端可交互的小项目，演示 AI 在数学学习中的应用：自动生成练习题、展示解题步骤，并基于内置知识库做简单问答。默认离线运行；需要真实大模型时，只要在页面顶部粘贴 DeepSeek API Key 即可，无需额外代理或环境变量。

## 功能
- 生成三类数学练习题：四则运算、分数加法、一元一次方程
- 一键展示递进式讲解与最终答案
- 基于本地 `data/math_knowledge.json` 的关键词问答（离线可用）
- 可选：通过 DeepSeek API 获取真实模型输出（本地代理转发，密钥不暴露到前端）

## 使用方式
1) 本地启动  
   ```bash
   node server.js   # 需要 Node18+，默认端口 8000
   ```  
   浏览器访问 `http://localhost:8000`。

2) 直接使用（离线逻辑）  
   - 不填 API Key 时，题目与问答均使用本地随机/规则逻辑。

3) 启用 DeepSeek 真实模型（简化版，无需额外代理）  
   - 页面顶部 “DeepSeek API Key” 输入框粘贴 Key（例如 `sk-xxxx`），点 “保存密钥”。  
   - 勾选“使用真实 AI”后再生成或提问，即通过本地代理调用 DeepSeek API。  
   - 密钥只存于浏览器本地，并通过请求头发送到本地代理。

4) Docker 运行  
   ```bash
   docker build -t ai-math-tutor .
   docker run -d --name ai-math -p 8000:8000 -e DEEPSEEK_API_KEY=sk-xxxx ai-math-tutor
   ```
   - 不想用环境变量？可挂载本机的密钥文件：  
     `-v ${PWD}/data/config.local.json:/app/data/config.local.json:ro`  
     文件格式：`{ "deepseekApiKey": "sk-xxxx" }`
   - 也可不传任何密钥，启动后在页面里粘贴 Key。

5) 其他密钥读取顺序（从高到低）  
   - 请求头 `x-deepseek-key`（前端输入框自动传递）  
   - 环境变量 `DEEPSEEK_API_KEY`  
   - 文件 `data/config.local.json`

6) 可选：运行 Python 题目生成器  
   ```bash
   python ai/generator.py --topic equation --count 2
   ```  
   结果写入 `ai/output.json`。

## 项目结构
```
project/
├─ index.html          # 主页面
├─ script.js           # 交互：生成题目、讲解、知识库问答、API 调用
├─ style.css           # 页面样式
├─ server.js           # 静态资源 + DeepSeek 代理
├─ Dockerfile          # Docker 打包
├─ ai/
│  └─ generator.py     # 离线题目生成脚本
├─ data/
│  ├─ math_knowledge.json  # 小型知识库
│  └─ config.local.json    # （可选）本地密钥，已在 .gitignore/.dockerignore
└─ README.md
```

## 说明
- 默认逻辑完全离线；勾选“使用真实 AI”时才会访问 DeepSeek API。
- 建议密钥只放本机（环境变量、`config.local.json`、或页面输入框）。这些文件/配置已被忽略，不会被提交。 
