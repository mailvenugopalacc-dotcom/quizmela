FROM node:22-bookworm-slim
# PDF and image text extraction for the AI generator
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils tesseract-ocr tesseract-ocr-eng \
    tesseract-ocr-hin tesseract-ocr-kan tesseract-ocr-tel tesseract-ocr-tam tesseract-ocr-mal && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev && mkdir -p uploads && chown -R node:node uploads .next
ENV NODE_ENV=production PORT=3000
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD node -e "fetch('http://localhost:'+process.env.PORT+'/api/ready').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
# node runs as the main process, so it receives the stop signal and shuts down cleanly
CMD ["node", "--import", "tsx", "server.ts"]
