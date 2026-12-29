# AGENTS.md

## Load the skills first

- `mastra` BEFORE any Mastra work: APIs change between versions
- `test-driven-development` and `nest-tdd` for any change: spec first, watch it fail, then implement
- `nestjs`, `nestjs-feature`, `nestjs-testing`, `nestjs-production` as they apply

## Rules

- Register agents, tools and workflows in `src/mastra/index.ts`
- Mastra is served by NestJS (`@mastra/nestjs`) under `/v1/api/mastra`. Don't use `mastra dev` / `mastra build`
