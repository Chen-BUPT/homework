FROM node:18-alpine

WORKDIR /app

# Copy source code (no external deps, Node runtime only)
COPY . .

EXPOSE 8000

CMD ["node", "server.js"]
