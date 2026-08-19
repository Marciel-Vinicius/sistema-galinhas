# O que fazer agora — passo a passo

Tudo já está alterado na sua pasta. Faltam três coisas, nesta ordem.

---

## 1. Rodar o arquivo novo no Supabase (2 min)

Este passo é o único que mexe no banco. **Ele não apaga nada** e pode ser
executado quantas vezes você quiser.

1. Abra **https://supabase.com**, entre no projeto `galinhas`.
2. Menu da esquerda → **SQL Editor** → **New query**.
3. Abra o arquivo `SistemaGalinhas-Web/codigo-fonte/supabase/03_melhorias.sql`
   com o Bloco de Notas, copie **tudo** e cole na caixa.
4. Clique em **Run**.
5. Deve aparecer *Success*.

> ⚠️ **Não rode o `01_schema.sql` de novo.** Ele começa apagando todas as
> tabelas — serve só para instalar do zero.

Enquanto estiver no painel, confira também:
**Authentication → Sign In / Providers → "Allow new users to sign up"**
precisa estar **desligado**.

---

## 2. Subir para o GitHub (1 min)

Abra o **Prompt de Comando** (tecla Windows, digite `cmd`, Enter) e cole os
comandos abaixo, um de cada vez:

```
cd "C:\Users\marciel\Desktop\GALINHAS\SistemaGalinhas-Web\codigo-fonte"
```

```
git add -A
```

```
git commit -m "Corrige o valor multiplicado por 100 e melhora o sistema"
```

```
git push
```

Se o `git push` pedir usuário e senha, use seu usuário do GitHub e um
**token** no lugar da senha (GitHub → Settings → Developer settings →
Personal access tokens).

### Antes de dar o push, se quiser conferir o que mudou

```
git status
```

```
git diff --stat
```

---

## 3. Publicar o site

**Depende de como o seu site foi publicado:**

### Se o Cloudflare está ligado ao GitHub

Não precisa fazer mais nada. O `git push` do passo 2 já republica o site
sozinho, em 1 ou 2 minutos. Confira em **Cloudflare → Workers & Pages →
galinhas → Deployments**.

### Se você publicou arrastando a pasta

1. A pasta **`site-publicar`** já está atualizada, com o seu `config.js`
   intacto (endereço e chave do Supabase preservados).
2. Cloudflare → **Workers & Pages** → projeto `galinhas` →
   **Create deployment** → arraste a pasta `site-publicar` inteira.

> **Limpeza opcional:** dentro de `site-publicar/assets` sobraram arquivos das
> versões anteriores. Eles não atrapalham (ninguém aponta para eles), mas se
> quiser deixar limpo, apague a pasta `site-publicar/assets` antes de arrastar
> — os arquivos novos já estão todos lá.

---

## 4. Conferir que o bug foi embora

No celular ou no computador, com o site já atualizado:

1. Puxe a tela para baixo para recarregar (ou feche e abra o aplicativo).
2. **Lançamentos → Novo → Entrou (Receita) → Venda de ovos.**
3. Quantidade **1**, unidade **dúzia**, Valor unit. **8**.
4. O campo **Valor total** tem que mostrar **R$ 8,00** — e logo abaixo dele,
   em cinza, "= R$ 8,00".

Se ainda aparecer R$ 800,00, o navegador está com a versão antiga em cache:
feche o aplicativo por completo e abra de novo.

---

## Se algo der errado

Nada aqui apaga dados. Para voltar o código ao que era antes:

```
cd "C:\Users\marciel\Desktop\GALINHAS\SistemaGalinhas-Web\codigo-fonte"
```

```
git log --oneline -5
```

```
git revert HEAD
```

O `revert` cria um commit desfazendo as mudanças, sem apagar o histórico.
As alterações do banco (passo 1) podem ficar como estão — elas não atrapalham
a versão antiga do sistema.
