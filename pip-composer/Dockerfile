FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium ffmpeg ca-certificates fonts-liberation && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN npm install puppeteer-core@24
COPY pip-composer/server.js .
ENV PORT=10000
CMD ["node","server.js"]
