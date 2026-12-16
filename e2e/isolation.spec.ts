import { test, expect } from '@playwright/test'
import {
  chargedShot,
  create,
  join,
  screen,
  session,
  start,
  state,
  click,
  frames,
  ready,
  shot,
} from './tools'

test('Deux parties actives sur une passerelle, aucun mélange de flux, chat et tours', async ({
  browser,
  page: a,
  baseURL,
}) => {
  const [b, c, d] = await Promise.all([
    screen(browser, baseURL),
    screen(browser, baseURL),
    screen(browser, baseURL),
  ])
  const pages = [a, b, c, d]
  const monitors = pages.map(frames)
  await a.goto('/')
  const [invite1, invite2] = await Promise.all([create(a, 'Rose'), create(c, 'Jules')])
  expect(invite1.id === invite2.id).toBe(false)
  await Promise.all([join(b, invite1, 'Léo'), join(d, invite2, 'Zoé')])
  for (const p of pages) await expect(p.locator('.slot.empty')).toHaveCount(2)
  await click(c, 'Grande')
  await expect(d.getByRole('button', { name: 'Grande' })).toHaveAttribute('aria-pressed', 'true')
  await click(a, '1')
  await expect(b.getByRole('button', { name: '1', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await Promise.all([start(a, b), start(c, d)])
  for (const p of pages) await ready(p)
  const before = await state(d)
  await click(a, 'Message')
  await a.getByLabel('Ton message').fill('Bien joué, les rouges !')
  await click(a, 'Envoyer')
  await expect(b.locator('.bubble')).toContainText('Bien joué, les rouges !')
  await expect(c.locator('.bubble')).toHaveCount(0)
  await shot(b, 'message')
  await chargedShot(a, 70)
  await expect(b.getByTestId('active')).toContainText('Léo')
  expect((await state(c)).revision).toBe(before.revision)
  await expect(d.getByTestId('active')).toContainText('Jules')
  await click(c, 'Passer')
  await expect(d.getByTestId('active')).toContainText('Zoé')
  const ids = await Promise.all(pages.map(session))
  expect(ids[0] === ids[1] && ids[2] === ids[3] && ids[1] !== ids[2]).toBe(true)
  for (const [i, monitor] of monitors.entries()) {
    expect(monitor.frames.length).toBeGreaterThan(1)
    expect(monitor.frames.every((event) => event.instanceId === ids[i])).toBe(true)
    expect(monitor.unsafe()).toBe(false)
  }
  expect(monitors[2].frames.some((event) => event.type === 'social')).toBe(false)
  const forbidden = await a.request.post('/api/v2/adapters', { data: {} })
  expect(forbidden.status()).toBe(404)
  await Promise.all([b, c, d].map((p) => p.close()))
})
