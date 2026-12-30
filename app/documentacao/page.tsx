import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'Documentação — Link2Pay',
  description: 'Como usar o Link2Pay: criar conta, conectar o Mercado Pago, cadastrar produtos e vender pela sua vitrine.',
}

const accent = '#00e096'
const muted = '#9a9a9a'

function Step({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <section className="card mb-16" style={{ scrollMarginTop: 24 }}>
      <div className="flex items-center" style={{ gap: 12, marginBottom: 12 }}>
        <span style={{
          flexShrink: 0, width: 34, height: 34, borderRadius: '50%',
          background: accent, color: '#062b20', fontWeight: 700,
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15,
        }}>{n}</span>
        <h2 style={{ fontSize: 19, fontWeight: 700 }}>{title}</h2>
      </div>
      <div style={{ color: '#cfcfcf', lineHeight: 1.7 }}>{children}</div>
    </section>
  )
}

const liStyle = { marginBottom: 8 }

export default function Documentacao() {
  return (
    <>
      <nav className="nav">
        <div className="nav-logo">Link<span>2</span>Pay</div>
        <div className="nav-links">
          <a href="/login">Entrar</a>
          <a href="/signup"><button className="primary" style={{ padding: '6px 14px' }}>Criar conta</button></a>
        </div>
      </nav>

      <div className="page" style={{ maxWidth: 760 }}>
        {/* Hero */}
        <header className="mb-24">
          <h1 style={{ fontSize: 30, fontWeight: 700 }}>Documentação</h1>
          <p className="text-muted" style={{ marginTop: 8, fontSize: 15 }}>
            Tudo o que você precisa para começar a vender com o Link2Pay: criar sua conta,
            conectar o Mercado Pago, montar seu catálogo e receber pagamentos com a sua
            vitrine. <strong style={{ color: accent }}>Sem comissão do Link2Pay</strong>.
            As tarifas e os prazos do Mercado Pago continuam aplicáveis.
          </p>
        </header>

        {/* Índice */}
        <div className="card mb-24">
          <div style={{ fontWeight: 700, marginBottom: 10 }}>Neste guia</div>
          <ol style={{ paddingLeft: 20, lineHeight: 1.9 }}>
            <li><a href="#conta">Criar sua conta</a></li>
            <li><a href="#loja">Configurar sua loja</a></li>
            <li><a href="#mercadopago">Conectar o Mercado Pago</a></li>
            <li><a href="#produtos">Cadastrar produtos e categorias</a></li>
            <li><a href="#vitrine">Sua vitrine pública</a></li>
            <li><a href="#vender">Receber pedidos e pagamentos</a></li>
            <li><a href="#acompanhar">Acompanhar pedidos e avisar o cliente</a></li>
            <li><a href="#assinatura">Teste grátis e assinatura</a></li>
            <li><a href="#faq">Dúvidas frequentes</a></li>
          </ol>
        </div>

        <div id="conta" />
        <Step n="1" title="Criar sua conta">
          <p>
            Acesse <a href="/signup">link2pay.vercel.app/signup</a> e cadastre-se com seu
            e-mail e uma senha. Em seguida você já entra no painel para configurar a loja.
          </p>
          <p style={{ marginTop: 10 }}>
            Já tem conta? Entre em <a href="/login">link2pay.vercel.app/login</a>.
          </p>
        </Step>

        <div id="loja" />
        <Step n="2" title="Configurar sua loja">
          <p>No primeiro acesso, preencha os dados da loja:</p>
          <ul style={{ paddingLeft: 20, marginTop: 10 }}>
            <li style={liStyle}><strong>Nome da loja</strong> — aparece na sua vitrine e nos pedidos.</li>
            <li style={liStyle}><strong>Segmento</strong> — comida/delivery, moda/acessórios, serviços ou outros. Isso ajusta os textos do painel ao seu tipo de negócio.</li>
            <li style={liStyle}><strong>WhatsApp</strong> (opcional) — usado para o botão de contato na vitrine.</li>
            <li style={liStyle}><strong>E-mail para avisos</strong> (opcional, recomendado) — é onde você recebe a notificação de novos pedidos e pagamentos.</li>
          </ul>
          <p style={{ marginTop: 10 }}>
            Você pode alterar tudo isso depois em <strong>Configurações</strong>.
          </p>
        </Step>

        <div id="mercadopago" />
        <Step n="3" title="Conectar o Mercado Pago">
          <p>
            O Link2Pay usa a <strong>sua conta do Mercado Pago</strong> para receber as vendas, então
            o dinheiro é recebido <strong>na sua conta</strong>, conforme as tarifas e os prazos do Mercado Pago,
            sem comissão adicional do Link2Pay.
            Para isso, você cola o seu <strong>Access Token de produção</strong>. Passo a passo:
          </p>
          <ol style={{ paddingLeft: 20, marginTop: 12 }}>
            <li style={liStyle}>Tenha uma conta no Mercado Pago (a mesma onde você quer receber o dinheiro).</li>
            <li style={liStyle}>Acesse o painel de desenvolvedores em <strong>mercadopago.com.br/developers</strong> e clique em <strong>Suas integrações</strong>.</li>
            <li style={liStyle}>Crie uma aplicação (dê um nome qualquer, ex.: “Minha Loja”). Se já tiver uma, use a existente.</li>
            <li style={liStyle}>Dentro da aplicação, vá em <strong>Credenciais de produção</strong>.</li>
            <li style={liStyle}>Copie o <strong>Access Token</strong> — ele começa com <code style={{ color: accent }}>APP_USR-</code>.</li>
            <li style={liStyle}>No Link2Pay, cole esse token no onboarding ou em <strong>Configurações → Conta Mercado Pago</strong> e salve.</li>
          </ol>
          <div style={{ background: 'rgba(0,224,150,0.08)', border: `1px solid ${accent}`, borderRadius: 8, padding: '10px 14px', marginTop: 12, fontSize: 13 }}>
            🔒 Seu token é guardado <strong>criptografado</strong>. Ele dá acesso só ao recebimento das suas vendas.
          </div>
          <div style={{ background: 'rgba(250,173,20,0.08)', border: '1px solid #faad14', borderRadius: 8, padding: '10px 14px', marginTop: 10, fontSize: 13, color: '#e8d39a' }}>
            ⚠️ Ao testar, não pague um pedido usando a <strong>mesma conta</strong> dona do token — o Mercado Pago bloqueia “autopagamento”. Use outra conta/cartão para o teste.
          </div>
        </Step>

        <div id="produtos" />
        <Step n="4" title="Cadastrar produtos e categorias">
          <p>
            No menu <strong>Produtos</strong> você monta seu catálogo (ou cardápio). Cada produto tem:
          </p>
          <ul style={{ paddingLeft: 20, marginTop: 10 }}>
            <li style={liStyle}><strong>Nome e preço</strong> — o essencial.</li>
            <li style={liStyle}><strong>Categoria</strong> — organize por seções (ex.: Lanches, Bebidas / Camisetas, Calças / Serviços).</li>
            <li style={liStyle}><strong>Foto e descrição</strong> — deixam a vitrine mais atraente e vendem melhor.</li>
            <li style={liStyle}><strong>Esgotado / indisponível</strong> — marque para ocultar a compra sem apagar o item.</li>
          </ul>
          <p style={{ marginTop: 10 }}>
            Os textos de exemplo se adaptam ao segmento escolhido na loja. Dá para reordenar
            categorias e produtos quando quiser.
          </p>
        </Step>

        <div id="vitrine" />
        <Step n="5" title="Sua vitrine pública">
          <p>
            Cada loja ganha uma vitrine própria em <code>link2pay.vercel.app/loja/seu-link</code>.
            É o endereço que você compartilha com os clientes (WhatsApp, Instagram, etc.).
          </p>
          <ul style={{ paddingLeft: 20, marginTop: 10 }}>
            <li style={liStyle}><strong>Link personalizado</strong> — escolha o final do endereço em Configurações.</li>
            <li style={liStyle}><strong>Identidade</strong> — adicione logo, capa e uma cor de destaque com a cara da sua loja.</li>
            <li style={liStyle}><strong>Aparência da vitrine</strong> — em Configurações, escolha Express, Menu, Atelier, Studio, Essencial ou Original. Personalize cores, fonte, lista/grade, fotos, textos e ordem das seções. Confira seus produtos reais na prévia de celular/desktop. Salve um rascunho para continuar depois; só publicar altera a vitrine dos clientes.</li>
            <li style={liStyle}><strong>Pedido pela vitrine</strong> — ative o carrinho para o cliente montar o pedido, escolher <strong>entrega ou retirada</strong>, informar endereço e observações, e <strong>pagar online (Pix/cartão)</strong> ou <strong>pagar na entrega</strong>.</li>
            <li style={liStyle}><strong>Categorias e recompra</strong> — o cliente pode filtrar as categorias e repetir o último pedido deste dispositivo. Produtos indisponíveis são retirados e os preços atuais ficam disponíveis para revisão.</li>
            <li style={liStyle}><strong>Áreas e taxas de entrega</strong> — em Configurações, ative as áreas, cadastre bairros com suas taxas e informe pedido mínimo e prazo estimado. O mínimo considera os produtos; o checkout soma o frete separadamente. Retirada não tem frete nem mínimo de entrega.</li>
            <li style={liStyle}><strong>CEP e frete por km</strong> — em Pedidos e entrega, informe cidade/UF para identificar o bairro pelo CEP. Quando o cálculo por distância estiver disponível, cadastre obrigatoriamente o endereço da loja, preço por km, frete mínimo e distância máxima. A taxa de bairro tem prioridade; sem ela, o cliente consulta o percurso de ida pelas ruas e confere o valor antes de enviar. Se a consulta não funcionar ou a rota exceder o limite, não há entrega automática sem taxa. Retirada continua sem frete.</li>
            <li style={liStyle}><strong>Valor aberto</strong> (opcional) — um botão para o cliente pagar um valor à escolha (sinal, gorjeta, doação).</li>
          </ul>
        </Step>

        <div id="vender" />
        <Step n="6" title="Receber pedidos e pagamentos">
          <p>Você recebe pedidos de duas formas:</p>
          <ul style={{ paddingLeft: 20, marginTop: 10 }}>
            <li style={liStyle}><strong>Pelo cliente, na vitrine</strong> — ele monta o carrinho, escolhe entrega/retirada e a forma de pagamento. O pedido cai automaticamente no seu painel.</li>
            <li style={liStyle}><strong>Você mesmo, no painel</strong> — em <strong>Novo pedido</strong>, monte o pedido, gere o link de pagamento e envie pelo WhatsApp ou mostre o QR Code no balcão.</li>
          </ul>
          <p style={{ marginTop: 10 }}>
            Quando um pedido chega (ou é pago), você é avisado por <strong>e-mail</strong> no endereço de
            avisos da loja, com os itens, o tipo (entrega/retirada) e o endereço.
          </p>
        </Step>

        <div id="acompanhar" />
        <Step n="7" title="Acompanhar pedidos e avisar o cliente">
          <p>
            Em <strong>Pedidos</strong> você vê tudo: pendentes, pagos e expirados, com o valor e os
            dados de entrega. No detalhe de um pedido pago, há botões para <strong>avisar o cliente</strong>
            (WhatsApp ou e-mail) com mensagens prontas: confirmado, em preparo, saiu para entrega e
            pronto para retirada.
          </p>
          <p style={{ marginTop: 10 }}>
            O <strong>painel</strong> ainda mostra seu faturamento, ticket médio e a evolução das vendas.
          </p>
          <p style={{ marginTop: 10 }}>
            Na página do pedido, o cliente acompanha as mudanças automaticamente a cada 15 segundos
            enquanto a página estiver visível e vê os horários registrados no histórico. Ao confirmar
            o recebimento, ele conclui a entrega. O registro de pagamento na entrega continua sendo
            responsabilidade do lojista.
          </p>
        </Step>

        <div id="assinatura" />
        <Step n="8" title="Teste grátis e assinatura">
          <p>
            Toda loja começa com <strong>60 dias grátis</strong>, com acesso a todos os recursos. Depois,
            o acesso é mantido por uma assinatura de <strong>R$ 29,90/mês</strong> — <strong>sem comissão do Link2Pay</strong>.
          </p>
          <p style={{ marginTop: 10 }}>
            Em <strong>Assinatura</strong> você vê quantos dias faltam e pode assinar (Pix/cartão) ou
            renovar com um pagamento avulso. Enquanto o acesso estiver ativo, tudo fica liberado.
          </p>
        </Step>

        <div id="faq" />
        <section className="card mb-16">
          <h2 style={{ fontSize: 19, fontWeight: 700, marginBottom: 12 }}>Dúvidas frequentes</h2>
          <div style={{ color: '#cfcfcf', lineHeight: 1.7 }}>
            <p style={{ marginBottom: 12 }}>
              <strong style={{ color: accent }}>O Link2Pay cobra taxa por venda?</strong><br />
              Não. Você paga só a mensalidade fixa. O valor das vendas cai 100% na sua conta do Mercado Pago.
            </p>
            <p style={{ marginBottom: 12 }}>
              <strong style={{ color: accent }}>Onde o dinheiro das vendas cai?</strong><br />
              Direto na conta do Mercado Pago cujo token você conectou. O Link2Pay não fica com nada da venda.
            </p>
            <p style={{ marginBottom: 12 }}>
              <strong style={{ color: accent }}>Posso testar pagando o meu próprio pedido?</strong><br />
              Não com a mesma conta dona do token — o Mercado Pago bloqueia autopagamento. Use outra conta ou cartão.
            </p>
            <p style={{ marginBottom: 12 }}>
              <strong style={{ color: accent }}>Troquei o link da vitrine. O antigo ainda funciona?</strong><br />
              Não. Ao mudar o link personalizado, o endereço anterior para de funcionar — avise quem já tinha o link salvo.
            </p>
            <p>
              <strong style={{ color: accent }}>Preciso saber programar?</strong><br />
              Não. É tudo pelo painel: criar conta, colar o token do Mercado Pago e cadastrar seus produtos.
            </p>
          </div>
        </section>

        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Pronto para começar?</div>
          <p className="text-muted" style={{ fontSize: 14, marginBottom: 14 }}>
            Crie sua loja em minutos e ganhe 60 dias grátis.
          </p>
          <a href="/signup">
            <button className="primary" style={{ padding: '12px 28px', fontSize: 15 }}>Criar minha loja grátis</button>
          </a>
        </div>
      </div>
    </>
  )
}
