FROM node:20-bookworm-slim

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
ENV DATA_DIR=/app/data

# sqlite3 may need native build tooling depending on the resolved binary.
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci --omit=dev \
  && npm cache clean --force

COPY . .

RUN mkdir -p /app/data \
  && chown -R node:node /app

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD node -e "require('http').get('http://127.0.0.1:' + (process.env.PORT || 3000) + '/health', (response) => { process.exit(response.statusCode === 200 ? 0 : 1); }).on('error', () => process.exit(1))"

USER node

EXPOSE 3000

CMD ["npm", "start"]
