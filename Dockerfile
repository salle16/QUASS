# Image pour l'hébergement en ligne (Render, etc.)
FROM golang:1.22-alpine AS build
WORKDIR /app
COPY go.mod ./
COPY main.go ./
COPY web ./web
RUN CGO_ENABLED=0 go build -ldflags="-s -w" -o /quass .

FROM alpine:3.20
COPY --from=build /quass /quass
ENV PORT=10000
EXPOSE 10000
CMD ["/quass"]
