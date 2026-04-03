FROM node:20-alpine

WORKDIR /app

COPY package.json ./
RUN npm install

COPY src ./src

ENV LISTENER_HOST=listener
ENV LISTENER_PORT=4000
ENV EMIT_INTERVAL_MS=10000

CMD ["npm", "start"]

