import test from 'node:test'
import assert from 'node:assert/strict'
import { STOREFRONT_TEMPLATES, defaultStorefrontTheme, parseStorefrontTheme, readPublishedTheme, contrastRatio, buttonTextColor, isMissingThemeTable } from '../lib/storefrontTheme.ts'

test('todos os modelos têm configuração válida e apresentam diferenças estruturais', () => {
  for (const template of STOREFRONT_TEMPLATES) {
    const theme = defaultStorefrontTheme(template.id)
    assert.deepEqual(parseStorefrontTheme(theme), theme)
    assert.ok(theme.sections.includes('catalog'))
    assert.ok(contrastRatio(theme.colors.accent, buttonTextColor(theme.colors.accent)) >= 4.5)
  }
  assert.equal(defaultStorefrontTheme('express').layout, 'compact')
  assert.equal(defaultStorefrontTheme('menu').layout, 'list')
  assert.equal(defaultStorefrontTheme('atelier').image_ratio, 'portrait')
  assert.ok(defaultStorefrontTheme('studio').sections.indexOf('about') < defaultStorefrontTheme('studio').sections.indexOf('catalog'))
})

test('cores ilegíveis e valores que poderiam injetar CSS são rejeitados', () => {
  for (const accent of ['#777777', '#808080', '#ffffff', '#000000', '#f7d10c']) {
    assert.ok(contrastRatio(accent, buttonTextColor(accent)) >= 4.5, `Texto do botão ilegível sobre ${accent}`)
  }
  const theme = defaultStorefrontTheme('express')
  assert.throws(() => parseStorefrontTheme({ ...theme, colors: { ...theme.colors, text: theme.colors.background } }), /contraste/)
  assert.throws(() => parseStorefrontTheme({ ...theme, colors: { ...theme.colors, accent: 'url(https://example.test)' } }))
  assert.throws(() => parseStorefrontTheme({ ...theme, font: 'url(custom-font)' }))
  assert.throws(() => parseStorefrontTheme({ ...theme, layout: ['grid'] }))
  assert.throws(() => parseStorefrontTheme({ ...theme, radius: -1 }))
  assert.throws(() => parseStorefrontTheme({ ...theme, show_images: 'false' }))
})

test('seções podem mudar de ordem sem perder o catálogo e sem duplicar blocos', () => {
  const theme = defaultStorefrontTheme('atelier')
  assert.deepEqual(parseStorefrontTheme({ ...theme, sections: ['about', 'catalog'] }).sections, ['about', 'catalog'])
  assert.throws(() => parseStorefrontTheme({ ...theme, sections: ['intro', 'about'] }))
  assert.throws(() => parseStorefrontTheme({ ...theme, sections: ['catalog', 'catalog'] }))
  assert.throws(() => parseStorefrontTheme({ ...theme, sections: ['catalog', 'javascript'] }))
})

test('configuração ausente ou incompatível conserva o visual legado e a cor anterior', () => {
  for (const value of [undefined, null, {}, { version: 2 }, 'not-json']) {
    const theme = readPublishedTheme(value, '#225f90')
    assert.equal(theme.template, 'legacy')
    assert.equal(theme.colors.accent, '#225f90')
  }
  assert.equal(readPublishedTheme(null, 'invalid').colors.accent, '#00e096')
})

test('textos são limitados e somente propriedades conhecidas são persistidas', () => {
  const theme = defaultStorefrontTheme('studio')
  assert.throws(() => parseStorefrontTheme({ ...theme, title: 'x'.repeat(81) }))
  const parsed = parseStorefrontTheme({ ...theme, title: '  Minha loja  ', custom_css: 'body{}', store_id: 'outra-loja' })
  assert.equal(parsed.title, 'Minha loja')
  assert.equal(Object.hasOwn(parsed, 'store_id'), false)
  assert.equal(Object.hasOwn(parsed, 'custom_css'), false)
})

test('fallback de tabela ausente nunca ignora erro de permissão ou outra tabela', () => {
  assert.equal(isMissingThemeTable({ code: '42P01', message: 'relation storefront_settings does not exist' }), true)
  assert.equal(isMissingThemeTable({ code: 'PGRST205', message: 'Could not find the table public.storefront_settings' }), true)
  assert.equal(isMissingThemeTable({ code: '42501', message: 'permission denied storefront_settings' }), false)
  assert.equal(isMissingThemeTable({ code: '42P01', message: 'relation products does not exist' }), false)
})
