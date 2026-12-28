# ICT.RTV — one container serves the public site, /admin and the API.
FROM node:22-bookworm-slim
WORKDIR /app

# better-sqlite3 needs build tools if no prebuilt binary matches.
# Videos and audios are not hosted on the server (YouTube links only, see server/media.ts): no ffmpeg needed.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3001 \
    DB_PATH=/app/data/ict.db \
    UPLOAD_DIR=/app/uploads

# Database and uploaded media live here: mount a persistent volume on both
VOLUME ["/app/data", "/app/uploads"]
EXPOSE 3001
CMD ["npm", "run", "start"]
