# ==============================================================================
# WISH2027 — Dockerfile (production + local test dono ke liye)
# ==============================================================================
# Is file ka naam bilkul "Dockerfile" hona chahiye (bada D, koi extension nahi)
# aur ye project root me rakhni hai (jahan package.json hai).
#
# NOTE: `npm ci` ke liye package-lock.json hona zaroori hai.
# Agar lock file nahi hai to pehle host par `npm install` chala kar banayein.
# ==============================================================================

FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=4000

EXPOSE 4000

CMD ["npm", "run", "start"]
