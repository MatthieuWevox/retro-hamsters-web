import common from './playwright.config'
import { defineConfig } from '@playwright/test'

export default defineConfig({ ...common, testDir: 'checks', timeout: 120_000 })
