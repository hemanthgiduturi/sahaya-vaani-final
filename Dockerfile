FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY --chown=node:node . .
RUN install -d -m 700 -o node -g node /var/lib/sahaya-vaani
USER node
ENV HOST=0.0.0.0
EXPOSE 8080
CMD ["npm","start"]
