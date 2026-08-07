FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

EXPOSE 5173

# `vite preview` serves the built app with SPA fallback (so deep links like
# /runs/:id work). Port 5173 matches the backend's CORS allow-list.
CMD ["npx", "vite", "preview", "--host", "0.0.0.0", "--port", "5173"]
