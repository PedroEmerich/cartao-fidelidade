# Como colocar o sistema no ar

O sistema usa duas ferramentas, sem servidor próprio e sem VM:

- **Supabase:** o banco de dados, onde ficam lojas, clientes, selos e mensagens.
- **Vercel:** o site e as funções que criam os cartões, recebem o iPhone e mandam avisos.

A configuração leva cerca de 20 minutos e só precisa ser feita uma vez.

---

## 1. Supabase (banco)

1. Entre em **supabase.com** e crie um projeto. Escolha a região **South America (São Paulo)** e anote a senha do banco.
2. No menu da esquerda, abra **SQL Editor** e clique em **New query**. Cole todo o conteúdo do arquivo `schema.sql` deste repositório e clique em **Run**.
3. Clique em **Connect**, no topo do projeto, e escolha **Transaction pooler**. Copie o endereço, que tem este formato:
   `postgresql://postgres.xxxx:[SUA-SENHA]@aws-0-sa-east-1.pooler.supabase.com:6543/postgres`
   Troque `[SUA-SENHA]` pela senha do banco.

## 2. Vercel (site + funções)

1. Entre em **vercel.com** com a sua conta do GitHub.
2. Clique em **Add New > Project** e importe o repositório `cartao-fidelidade`.
3. Em **Framework Preset**, deixe **Other**. Não precisa de build. Clique em **Deploy**.
4. Depois do primeiro deploy, abra **Settings > Environment Variables**.
5. Abra o arquivo `vercel.env` que a EMERICH te mandou (ele **não** está no GitHub). Arrume duas linhas:
   - `DATABASE_URL`: o endereço do passo 1.3;
   - `PUBLIC_URL`: o endereço do site na Vercel (ex.: `https://cartao-fidelidade.vercel.app`) ou o seu domínio.
6. Copie o arquivo inteiro e cole no primeiro campo da tela de variáveis. A Vercel separa tudo sozinha. Clique em **Save**.
7. Vá em **Deployments**, abra o menu **⋯** do último deploy e clique em **Redeploy**.

> **Escolha o endereço final antes de distribuir cartões.** Cada cartão guarda o endereço do site para buscar atualizações. Se você trocar de domínio depois, os cartões antigos param de atualizar.

## 3. Primeiro uso

Todo mundo entra pela mesma tela, `SEU-SITE/entrar`. O sistema vê quem é e leva para a tela certa:

| Quem | Usuário | Senha | Vai para |
|---|---|---|---|
| Você (EMERICH) | `admin` | `ADMIN_PASSWORD` do arquivo | `/admin` |
| Dono da loja | e-mail do dono | senha do dono | `/painel` |
| Balcão | código da loja (ex.: `barbearia-teste`) | PIN | `/balcao` |

1. Abra `SEU-SITE/entrar` e entre como `admin`.
2. Em **Nova loja**, cadastre a loja: nome, cor, ícone, prêmio, e-mail e senha do dono, e PIN do balcão.
3. Em **Plaquinhas**, gere um lote, imprima e ligue uma plaquinha à loja (pelo código embaixo do QR).
4. Leia a plaquinha com o iPhone, preencha o formulário e adicione o cartão.
5. No celular da loja, abra `SEU-SITE/entrar`, entre com o código da loja e o PIN, leia o cartão e dê um selo. Em alguns segundos o cartão muda no iPhone.
6. O dono entra em `SEU-SITE/entrar` com o e-mail e a senha dele. No painel ele pode subir o próprio ícone e uma imagem de fundo para a cartela.
7. Do admin, o botão **Abrir painel** abre o painel de qualquer loja sem precisar da senha do dono.

Cada loja pode mandar **2 mensagens por dia**. Depois disso o botão some até a meia-noite. Os recados automáticos (sumido e aniversário) não contam.

As colunas novas do banco (ícone e fundo) são criadas sozinhas na primeira vez que o sistema roda. Não precisa rodar o SQL de novo.

## Endereços

| Endereço | Quem usa |
|---|---|
| `/p/CODIGO` | consumidor, pelo QR da plaquinha |
| `/i/codigo` | consumidor, pelo link de indicação |
| `/entrar` | login único: dono, balcão e você |
| `/balcao` | atendente |
| `/painel` | dono da loja |
| `/admin` | você (EMERICH) |
| `/` | página de vendas |

## Automático todo dia

A Vercel roda `/api/cron` todo dia às 9h (horário de Brasília). Essa rotina:
- manda recado para quem está sumido há mais dias do que a loja escolheu (uma vez por sumiço);
- dá o presente de aniversário e avisa o cliente.

## Android (Google Wallet)

Funciona quando você criar a conta de emissor na Google Wallet:
1. Siga o passo 1 do `LEIAME` dos cartões de demonstração: Issuer ID, conta de serviço e chave JSON.
2. Na Vercel, adicione `GOOGLE_ISSUER_ID` (o número) e `GOOGLE_SA_JSON` (o conteúdo do JSON, ou ele em base64).
3. Faça o redeploy. A página do cliente passa a mostrar **Salvar no Google Wallet** no Android.

Enquanto a conta estiver em modo demo, só os e-mails de teste conseguem salvar.

## Custos e limites

- **Vercel:** o plano grátis (Hobby) é só para uso pessoal, sem fins comerciais. Para vender a clientes, use o **Pro**. Confira os preços em vercel.com/pricing.
- **Supabase:** no plano grátis, o projeto pausa depois de 7 dias sem uso. Para clientes de verdade, use o plano pago.
- **Apple:** a conta de desenvolvedor custa US$ 99 por ano. O certificado vence em 22/01/2028. Renove antes e troque o `APPLE_CERT`. A chave (`APPLE_KEY`) continua a mesma se você usar o mesmo pedido de certificado (CSR).
- **Google:** no máximo 3 avisos por cartão a cada 24 horas.

## Segurança

- O arquivo `vercel.env` tem a chave privada da Apple e as senhas. Não suba no GitHub e não mande em grupo.
- Se algo vazar, troque `SESSION_SECRET` (todo mundo precisa entrar de novo) e `ADMIN_PASSWORD`. Se vazar a chave da Apple, revogue o certificado no site da Apple e gere outro.
- Ninguém lê o banco direto. Só as funções da Vercel, com o `DATABASE_URL`.

## Teste local (para programadores)

```
npm install
DATABASE_URL=postgres://... SESSION_SECRET=... ADMIN_PASSWORD=... node dev/server.js
```

O `dev/server.js` imita a Vercel (páginas, `/api` e os redirecionamentos do `vercel.json`).
