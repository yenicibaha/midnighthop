FROM node:24-slim
WORKDIR /app
COPY --chown=node:node . .
RUN mkdir -p var && chown node:node var
USER node
ENV PORT=8080 TRUST_PROXY=1
VOLUME /app/var
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=4s CMD ["node", "-e", "fetch('http://127.0.0.1:8080/api/arena').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "server.js"]
