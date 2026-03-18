import 'dotenv/config';
import { get } from 'env-var';

export const envs = {
  NODE_ENV:        get('NODE_ENV').default('development').asString(),
  PORT:            get('PORT').default('20000').asPortNumber(),

  // Database
  ENABLE_DATABASE: get('ENABLE_DATABASE').default('0').asBool(),
  DATABASE_URL:    get('DATABASE_URL').asString(),
};