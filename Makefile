# Convenience wrapper around the common workflows.
.DEFAULT_GOAL := help
COMPOSE ?= docker compose

.PHONY: help up down logs seed rebuild dev install build test clean

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-10s\033[0m %s\n", $$1, $$2}'

up: ## Build and start the production stack (http://localhost:8080)
	$(COMPOSE) up --build -d
	$(COMPOSE) --profile seed run --rm seed

down: ## Stop the stack
	$(COMPOSE) down

logs: ## Follow all container logs
	$(COMPOSE) logs -f

seed: ## Re-run the game data seeder
	$(COMPOSE) --profile seed run --rm seed

rebuild: ## Rebuild images from scratch
	$(COMPOSE) build --no-cache

dev: ## Start the hot-reloading development stack (http://localhost:4200)
	$(COMPOSE) -f docker-compose.dev.yml up

install: ## Install dependencies for both apps locally
	npm --prefix apps/api install
	npm --prefix apps/web install

build: ## Build both apps locally
	npm --prefix apps/api run build
	npm --prefix apps/web run build

test: ## Run all unit tests
	npm --prefix apps/api test
	npm --prefix apps/web test

clean: ## Remove containers, volumes and build output
	$(COMPOSE) down -v
	rm -rf apps/api/dist apps/web/dist apps/web/.angular
