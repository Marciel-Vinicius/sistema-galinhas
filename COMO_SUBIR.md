# Passo a passo — subir para o Git e colocar no ar

Tudo já está alterado na sua pasta. São **3 etapas**, nesta ordem.
Tempo total: uns 10 minutos.

- **Etapa 1** — banco de dados (Supabase) · 2 min
- **Etapa 2** — Git / GitHub · 3 min
- **Etapa 3** — o site no ar (Cloudflare) · 3 min
- **Etapa 4** — conferir que o bug foi embora · 1 min

> **Nada aqui apaga dados.** Se algo der errado, o final deste arquivo tem como
> voltar atrás.

---

# Etapa 1 — Banco de dados (Supabase)

É a única etapa que mexe no banco. O arquivo **não apaga nada** e pode ser
rodado quantas vezes você quiser.

1. Abra **https://supabase.com/dashboard** e entre no projeto `galinhas`.
   - Se aparecer que o projeto está **pausado**, clique em **Restore** e espere
     2 minutos.
2. Menu da esquerda → **SQL Editor** → botão **New query**.
3. Abra o arquivo abaixo no Bloco de Notas, selecione tudo (Ctrl+A), copie
   (Ctrl+C) e cole na caixa do navegador:

   ```
   GALINHAS\SistemaGalinhas-Web\codigo-fonte\supabase\03_melhorias.sql
   ```

4. Clique em **Run** (ou Ctrl+Enter). Tem que aparecer **Success**.

5. Ainda no Supabase, confira uma configuração de segurança:
   **Authentication** → **Sign In / Providers** →
   a opção **"Allow new users to sign up"** precisa estar **DESLIGADA**.

> ⚠️ **Não rode o `01_schema.sql`.** Ele começa apagando todas as tabelas —
> serve só para instalar do zero, num banco novo.

### O que este arquivo instala

- a soma da coleta de ovos **dentro do banco** (dois aparelhos registrando o
  mesmo dia deixavam de somar: 12 + 8 terminava em 20 em vez de 40);
- os índices que faltavam nas colunas que o sistema ordena a cada abertura;
- a recusa de datas no futuro (2027 digitado no lugar de 2026);
- custo obrigatório na entrada de estoque.

Se você pular esta etapa o sistema continua funcionando — a soma de ovos volta
ao jeito antigo, e é só isso.

---

# Etapa 2 — Git / GitHub

Abra o **Prompt de Comando**: tecla **Windows**, digite `cmd`, **Enter**.

Cole os comandos abaixo **um por vez**, dando Enter em cada:

### 2.1 Entrar na pasta

```
cd /d "C:\Users\marciel\Desktop\GALINHAS\SistemaGalinhas-Web\codigo-fonte"
```

### 2.2 Ver o que mudou (opcional, só para conferir)

```
git status
```

Deve listar os arquivos alterados em `src/`, mais `supabase/03_melhorias.sql`,
`vite.config.ts`, `testes/` e os `.md`.

### 2.3 Marcar tudo

```
git add -A
```

### 2.4 Gravar o commit

```
git commit -m "Corrige valor multiplicado por 100 e melhora o sistema"
```

### 2.5 Enviar para o GitHub

```
git push
```

**Se pedir usuário e senha:**

- Normalmente abre uma janela do navegador pedindo para autorizar o GitHub —
  basta clicar em autorizar.
- Se pedir no próprio Prompt: o usuário é o seu do GitHub e a **senha é um
  token**, não a senha da conta. Crie em
  GitHub → **Settings** → **Developer settings** → **Personal access tokens** →
  **Tokens (classic)** → **Generate new token**, marque **repo**, copie o
  token e cole no lugar da senha (não aparece nada na tela enquanto cola —
  é normal).

### 2.6 Conferir

```
git log --oneline -3
```

O commit novo deve aparecer no topo. Pronto, o código está salvo no GitHub.

---

# Etapa 3 — Colocar o site no ar (Cloudflare)

O seu site hoje atende em:
**https://galinhas.marcielviniciusdelara.workers.dev**

O endereço termina em **`.workers.dev`**, o que indica que ele foi publicado
**enviando a pasta** (e não conectado ao GitHub). Nesse caso, **o `git push` da
etapa 2 NÃO republica o site** — é preciso enviar a pasta de novo.

## 3.1 (opcional) Limpar sobras das versões anteriores

Na pasta `site-publicar\assets` sobraram **33 arquivos** das duas versões
anteriores. Eles **não atrapalham** — ninguém aponta para eles. Se quiser
deixar limpo, dê **dois cliques** em:

```
GALINHAS\SistemaGalinhas-Web\site-publicar\limpar-versoes-antigas.bat
```

Ele lista quantos vai apagar, pede confirmação (**S** para sim) e não toca em
nada da versão nova nem no seu `config.js`.

## 3.2 Enviar a pasta

1. Acesse **https://dash.cloudflare.com**.
2. Menu → **Workers & Pages**.
3. Clique no projeto **`galinhas`** (o que responde em
   `galinhas.marcielviniciusdelara.workers.dev`).
4. Procure o botão de novo envio — depende da tela em que você caiu, o nome é
   um destes: **Create deployment**, **Upload assets**, **Deployments → Upload
   new version** ou **Upload**.
5. **Arraste a pasta `site-publicar` inteira** para a área indicada.
6. Confirme o envio (**Deploy** / **Save and deploy**).

Em menos de um minuto o endereço já está com a versão nova.

> **Importante:** o `config.js` que está na pasta é o **seu**, já com o endereço
> e a chave do Supabase preenchidos. Eu não toquei nele. Não precisa editar nada.

## 3.3 Se, em vez disso, o Cloudflare estiver ligado ao GitHub

Você descobre assim: no projeto `galinhas`, se existir uma aba ou seção
**Settings → Build** / **Builds & deployments** apontando para o repositório
`Marciel-Vinicius/sistema-galinhas`, então ele é ligado ao Git.

Nesse caso **não faça a 3.2**: o `git push` da etapa 2 já disparou a
republicação sozinha. Acompanhe em **Deployments** — em 1 ou 2 minutos aparece
o deploy novo como **Success**.

---

# Etapa 4 — Conferir que o bug foi embora

No celular ou no computador:

1. **Feche o aplicativo/aba por completo e abra de novo.** Isso é necessário:
   o aplicativo guarda a versão antiga para funcionar rápido.
2. **Lançamentos** → **Novo** → **Entrou (Receita)** → categoria
   **Venda de ovos**.
3. Quantidade **1**, unidade **dúzia**, Valor unit. **8**.
4. O campo **Valor total** tem que mostrar **R$ 8,00** — e logo abaixo dele, em
   cinza claro, **"= R$ 8,00"**.

Se ainda aparecer **R$ 800,00**, é cache: no celular, feche o app pela lista de
apps recentes e abra de novo; no computador, **Ctrl+Shift+R**.

### Vale olhar também

- **Painel** — os cartões agora mostram a comparação com o mês passado
  ("−34% vs julho"), e os atalhos **Vender de novo** aparecem se houver vendas
  repetidas nos últimos 60 dias.
- **Lançamentos** — cada linha tem o botão **⟳** para repetir a venda com a
  data de hoje.
- **Estoque** — aviso de quantos dias o produto ainda dá, com a data em que
  acaba.

---

# Se algo der errado

## O site quebrou / ficou estranho

Volte ao deploy anterior: Cloudflare → projeto `galinhas` → **Deployments** →
no deploy antigo, **Rollback** (ou **Retry deployment** naquele).
Os dados não são afetados — eles ficam no Supabase.

## Quero desfazer as mudanças no código

No Prompt de Comando:

```
cd /d "C:\Users\marciel\Desktop\GALINHAS\SistemaGalinhas-Web\codigo-fonte"
```

```
git log --oneline -5
```

```
git revert HEAD
```

O `revert` cria um commit novo desfazendo as alterações, sem apagar o
histórico. Depois `git push` de novo.

As mudanças do banco (etapa 1) podem ficar como estão — elas não incomodam a
versão antiga do sistema.

## Ainda não deu commit e quero descartar tudo

```
git checkout -- .
```

⚠️ Isto joga fora **todas** as alterações que estão na pasta e volta ao último
commit. Só use se quiser realmente perder o que foi feito.
