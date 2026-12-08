FROM node:26-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npm run build
RUN npm prune --omit=dev

FROM node:26-alpine AS runtime

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=5000
ENV RDS_CA_BUNDLE_PATH=/app/certs/global-bundle.pem

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
RUN mkdir -p /app/certs \
  && wget -q -O /app/certs/global-bundle.pem https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem

EXPOSE 5000

CMD ["node", "dist/main.js"]
