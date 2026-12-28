# Ligar o tempo real

O aplicativo não pode falar direto com a SPTrans, porque a chave ficaria visível para qualquer pessoa. Este servidor pequeno guarda a chave e responde só o que o aplicativo pede. O plano grátis da Cloudflare aceita 100 mil pedidos por dia.

## 1. Pegar a chave da SPTrans

1. Crie a conta em <https://www.sptrans.com.br/desenvolvedores/>.
2. Entre em **Meus Aplicativos** e adicione um aplicativo. O site gera a chave (token).

## 2. Colocar o servidor no ar

1. Crie uma conta em <https://dash.cloudflare.com> e um novo Worker chamado `ta-vindo`.
2. Apague o código de exemplo, cole o conteúdo de `worker.js` e publique.
3. Nas configurações do Worker, crie um **segredo** com o nome `SPTRANS_TOKEN` e cole a chave nele.
4. Para contar quantas pessoas estão usando, crie um banco D1 chamado `ta-vindo` e ligue ele ao Worker com o nome `DB`. A tabela é criada sozinha.
5. Abra o endereço do Worker. Deve aparecer `{"ok":true,"chave":true,"contagem":true}`. Em `/presenca` aparece a contagem.

Nunca coloque a chave no código, no GitHub ou em conversa.

## 3. Ligar no aplicativo

Coloque o endereço do Worker em `src/config.js`, entre as aspas, e gere o site de novo com `npm run build`.

## Testar no computador

No terminal do Windows:

```bat
set SPTRANS_TOKEN=sua_chave
npm run servidor
```

Em outro terminal:

```bat
set VITE_SERVIDOR=http://localhost:8787
npm run dev
```
