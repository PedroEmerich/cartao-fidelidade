# Cartão fidelidade na carteira — site de vendas

Site de vendas do cartão fidelidade digital da EMERICH Tech Solution. O cartão vai para a Apple Wallet ou para a Google Wallet, sem que o cliente precise baixar app.

## O que tem aqui

- `index.html`: a página de vendas, com os QRs dos 3 cartões de exemplo.
- `demo/<loja>/`: a página de cada loja de exemplo (lava rápido, barbearia e sorveteria).
- `demo/cartoes/*.pkpass`: os cartões de exemplo para iPhone, já assinados.
- `qrcode.js`: biblioteca que gera os QRs. Os QRs se ajustam sozinhos ao endereço do site.

## Publicar no GitHub Pages

1. Abra **Settings > Pages**.
2. Em **Source**, escolha **Deploy from a branch**.
3. Escolha a branch `main` e a pasta `/ (root)`. Clique em **Save**.
4. Em cerca de 1 minuto o site fica em `https://SEU-USUARIO.github.io/cartao-fidelidade/`.

## Contato

No fim do `index.html`, preencha `WHATSAPP` (só números, com DDI e DDD, ex.: `5511999999999`) e `EMAIL`. Com isso aparecem os botões de contato.
