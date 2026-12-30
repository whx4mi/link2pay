# Assets e animações da apresentação Link2Pay

Entrega em 29/12/2026. Página `/`, componentes em `app/components/marketing/`.

- `public/images/link2pay-brand-reference.png`: imagem fornecida pelo usuário. O logo é exibido com enquadramento CSS, sem modificar o arquivo original. As cores branca, lima e verde orientam a página.
- `public/images/convenience-original.png`: fotografia ilustrativa original criada com a ferramenta integrada **image_gen**. O arquivo final foi copiado para o projeto. As duas imagens usam otimização do Next/Image e dimensões/sizes declaradas.
- `app/icon.svg`: ícone vetorial de link, criado em código para o favicon.
- `app/components/marketing/Icon.tsx`: ícones vetoriais próprios, sem biblioteca externa ou fonte de ícones.
- `public/images/link2pay-catalog-real.png` e `link2pay-product-mobile-real.png`: cópias sem edição das capturas reais `e2e/catalog-desktop.png` (1440×1000) e `e2e/catalog-editor-mobile.png` (390×1494), feitas durante validação do aplicativo Next com dados locais simulados. Mostram catálogo/saldo/apresentações e editor no celular. Não foram sintetizadas por IA nem capturadas de contas de clientes. Arquivos inspecionados antes de incluir. O enquadramento no site é CSS; a ampliação mostra a captura completa.
- Seção **Conheça seu próximo painel**, com legendas que identificam a loja de demonstração, telas adaptadas ao celular e ampliação por diálogo nativo (Escape, foco e fundo inerte). Capturas não acessam nem revelam banco/contas de produção.
- Animações em CSS, estados da demonstração em React, sem áudio ou dependência de GIF remoto. A preferência `prefers-reduced-motion` desativa movimento. A demonstração é marcada como ilustrativa e não chama APIs de pedido ou pagamento.

## Prompt final usado no image_gen

> Create an original premium editorial product photograph for a Brazilian convenience-store software landing page, landscape 3:2 composition. A tasteful arrangement of unbranded sparkling drink cans in lime green, forest green and cream, a clear water bottle, citrus lime, neatly stacked snacks in plain paper packaging on an off-white stone counter. Soft natural side light, believable condensation, tactile premium materials, elegant everyday neighborhood commerce, warm human approachable feeling. Background a softly blurred light modern convenience store shelf. Palette white, vivid lime and deep emerald inspired by the Link2Pay branding. No text, no typography, no logos, no visible real brands, no alcohol, no people, no interface, no watermarks. Large clean shapes, professional commercial photography, visually rich but uncluttered. Photograph used in right-side website hero card with rounded crop; important products grouped in center with breathing room.
