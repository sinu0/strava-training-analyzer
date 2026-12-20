FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
# The backend address comes from BACKEND_HOST (nginx renders /etc/nginx/templates at start), so the frontend
# can reach a uniquely named backend on a shared Docker network; the default keeps the local compose working.
ENV BACKEND_HOST=backend:8080
COPY nginx.conf /etc/nginx/templates/default.conf.template
RUN sed -i 's|set $backend "backend:8080";|set $backend "${BACKEND_HOST}";|' /etc/nginx/templates/default.conf.template \
    && grep -q 'set $backend "${BACKEND_HOST}";' /etc/nginx/templates/default.conf.template \
    && rm -f /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
