# Cartão fidelidade na carteira — EMERICH Tech Solution

Cartão fidelidade digital que vai para a Apple Wallet e para a Google Wallet, sem que o cliente precise baixar app.

O sistema tem 4 partes:

| Parte | Endereço | Faz o quê |
|---|---|---|
| Consumidor | `/p/CODIGO` | lê a plaquinha, faz o cadastro e adiciona o cartão |
| Balcão | `/balcao` | lê o QR do cartão pela câmera, dá selo e resgata prêmio |
| Lojista | `/painel` | vê clientes e números, manda mensagens (2 por dia), configura o cartão, sobe ícone e fundo próprios |
| EMERICH | `/admin` | cadastra lojas, gera lotes de plaquinhas e liga plaquinha a loja |

Todos entram pela mesma tela, `/entrar`, e o sistema leva cada um para a sua parte.

Os cartões se atualizam sozinhos no celular: um selo novo, uma mensagem, o recado para quem sumiu, o presente de aniversário e o bônus de indicação.

- **Guia de instalação:** [SETUP.md](SETUP.md) (Supabase + Vercel, sem VM).
- **Página de vendas:** `index.html`, com os exemplos em `demo/`. Também funciona no GitHub Pages.

## Estrutura

```
index.html, demo/   página de vendas e cartões de exemplo
app/                telas: cliente, balcão, painel, admin
api/                funções da Vercel (public, pass, wallet, balcao, painel, admin, img, cron)
lib/                regras, cartão Apple, Google Wallet, imagens, banco
schema.sql          banco (rodar uma vez no Supabase)
vercel.json         endereços e rotina diária
dev/                servidor de teste local e gerador do arquivo de variáveis
```
