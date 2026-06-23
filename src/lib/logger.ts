import { pino } from "pino";
import { isProd } from "../env.js";

// Pretty, colorized logs in dev; structured JSON in production (for log aggregators).
export const logger = pino(
  isProd
    ? { level: "info" }
    : { level: "debug", transport: { target: "pino-pretty", options: { colorize: true } } },
);
