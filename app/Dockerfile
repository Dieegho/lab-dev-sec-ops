FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src/ src/
# The non-root user cannot write to /app, so the database lives in /tmp.
ENV DB_PATH=/tmp/notes.db
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
