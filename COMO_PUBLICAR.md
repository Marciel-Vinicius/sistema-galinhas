# Como colocar o sistema no ar

Tempo estimado: **20 a 30 minutos**, uma vez só. Custo: **R$ 0,00**.

Você vai fazer três coisas: criar o banco de dados, publicar o site e instalar no
celular. Não precisa saber programar — é tudo copiar, colar e clicar.

---

## Parte 1 — Criar o banco de dados (10 min)

O banco fica no **Supabase**, que tem um plano gratuito de sobra para o tamanho da
sua criação (500 MB — seus dados hoje ocupam menos de 1 MB).

### 1.1 Criar a conta e o projeto

1. Acesse **https://supabase.com** e clique em **Start your project**.
2. Entre com o GitHub ou com e-mail e senha.
3. Clique em **New project** e preencha:
   - **Name:** `galinhas`
   - **Database Password:** clique em *Generate a password* e **guarde essa senha
     num lugar seguro**. Você provavelmente nunca vai usá-la, mas se perder não
     tem como recuperar.
   - **Region:** `South America (São Paulo)` — é o mais perto, fica mais rápido.
4. Clique em **Create new project** e espere uns 2 minutos.

### 1.2 Criar as tabelas

1. No menu da esquerda, clique em **SQL Editor**.
2. Clique em **New query**.
3. Abra o arquivo **`supabase/01_schema.sql`**, copie **tudo** e cole na caixa.
4. Clique em **Run** (ou Ctrl+Enter).
5. Deve aparecer *Success. No rows returned*. Se aparecer erro, me avise com o
   texto do erro.

### 1.3 Aplicar as melhorias do banco

1. **New query** de novo.
2. Abra **`supabase/03_melhorias.sql`**, copie tudo e cole.
3. **Run**.

Este arquivo **não apaga nada** e pode ser executado quantas vezes for preciso.
Ele instala a soma da coleta de ovos dentro do banco, os índices que faltavam e
a recusa de datas no futuro.

> Se o seu sistema já está no ar, rode **só este arquivo**. Não rode o
> `01_schema.sql` de novo: ele começa apagando todas as tabelas.

### 1.4 Trazer seus dados

1. Ainda no **SQL Editor**, clique em **New query** de novo.
2. Abra **`supabase/02_dados.sql`**, copie tudo e cole.
3. Clique em **Run**.
4. Para conferir, rode em uma nova query:

   ```sql
   select count(*) as lancamentos,
          sum(valor_total) filter (where tipo='Receita') as receita,
          sum(valor_total) filter (where tipo='Despesa') as despesa
   from lancamentos;
   ```

   Tem que dar exatamente: **36 lançamentos, R$ 292,00 de receita e R$ 1.941,80
   de despesa**. É o que havia no programa do computador.

### 1.5 Copiar as credenciais

São dois valores, e eles ficam em lugares diferentes.

#### A chave

Menu da esquerda → **Settings** → **API Keys**, aba **Publishable and secret API
keys**. Copie a **Publishable key** — começa com `sb_publishable_`.

> A tela avisa: *"Publishable keys can be safely shared publicly"*. Ela é feita
> para ficar no navegador. Quem protege os dados é o login mais as regras de
> segurança que o `01_schema.sql` já criou.

> ⚠️ **Nunca use a Secret key** (`sb_secret_...`), logo abaixo na mesma página.
> Ela ignora todas as regras de segurança. Se ela for parar no site, qualquer
> pessoa lê e apaga os seus dados. O sistema recusa essa chave se você colar por
> engano, mas o cuidado vale.

*Se o seu painel ainda mostrar o formato antigo:* na aba **Legacy anon,
service_role API keys**, use a chave **anon** (começa com `eyJ...`). Funciona
igual — o Supabase vai aposentar esse formato até o fim de 2026.

#### A URL

Não fica na página de API Keys. Use o caminho que achar primeiro:

1. Botão **Connect**, no topo do painel — mostra a URL e a chave juntas.
2. Menu **Settings** → seção INTEGRATIONS → **Data API** → campo **API URL**.
3. Ou monte pela barra de endereço do navegador: se ela mostra
   `supabase.com/dashboard/project/`**`abcdefghijklm`**`/...`, a sua URL é
   `https://abcdefghijklm.supabase.co`.

> **Atenção ao sufixo.** A página Data API mostra a URL assim:
> `https://abcdefghijklm.supabase.co`**`/rest/v1/`**
>
> O `/rest/v1/` é o caminho interno da API e a biblioteca acrescenta ele
> sozinha. O que você precisa é só a parte da frente:
> `https://abcdefghijklm.supabase.co`
>
> Se colar com o sufixo na tela de configuração do sistema, ele corta sozinho —
> mas no `config.js` e nas variáveis do Cloudflare escreva sem.

No fim você tem estes dois:

```
URL     https://abcdefghijklm.supabase.co
Chave   sb_publishable_-pXDf5xluc3gam...
```

---

## Parte 2 — Publicar o site (10 min)

O site vai para o **Cloudflare Pages**, também gratuito e sem limite prático de
acessos. Há dois caminhos — escolha um:

- **2A. Arrastar a pasta** — mais rápido, não precisa de nada instalado.
- **2B. Pelo GitHub** — leva 5 minutos a mais na primeira vez, mas depois cada
  `git push` republica o site sozinho. Como você já tem GitHub, recomendo este.

---

## 2B — Pelo GitHub (republicação automática)

O projeto já vem como repositório Git, com o primeiro commit feito.

> **Crie o repositório como PRIVADO.** Ele contém `supabase/02_dados.sql` e
> `testes/dados-reais.json`, que são os seus lançamentos financeiros reais.

1. Crie um repositório vazio e privado no GitHub, por exemplo `sistema-galinhas`.
2. Na pasta `codigo-fonte`, rode:

   ```bash
   git remote add origin https://github.com/SEU-USUARIO/sistema-galinhas.git
   git branch -M main
   git push -u origin main
   ```

3. No Cloudflare: **Workers & Pages → Create → Pages → Connect to Git**,
   autorize o GitHub e escolha o repositório.
4. Na tela de configuração da build:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
5. Ainda nessa tela, abra **Environment variables** e adicione as duas
   credenciais da parte 1.5:

   | Nome | Valor |
   |---|---|
   | `VITE_SUPABASE_URL` | `https://abcdefghijklm.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | `sb_publishable_...` |

   Assim as credenciais ficam no Cloudflare e **não** no repositório — não
   precisa editar o `config.js`.
6. Clique em **Save and Deploy**.

Daí em diante, todo `git push` para a `main` republica o site automaticamente.
Pule para a **parte 2.3** para criar os acessos.

---

## 2A — Arrastando a pasta

### Preencher as credenciais

1. Abra a pasta **`site-publicar`** que veio junto.
2. Abra o arquivo **`config.js`** com o Bloco de Notas.
3. Troque os dois trechos pelos valores da parte 1.5:

   ```js
   window.GALINHAS_CONFIG = {
     url: 'https://abcdefghijklm.supabase.co',
     anonKey: 'sb_publishable_-pXDf5xluc3gam...',
   }
   ```

4. Salve e feche.

> Se preferir não mexer em arquivo, pode pular este passo: ao abrir o site pela
> primeira vez ele mostra uma tela pedindo esses dois valores.

### Enviar a pasta

1. Acesse **https://dash.cloudflare.com** e crie uma conta gratuita.
2. No menu, vá em **Workers & Pages** → **Create** → aba **Pages** →
   **Upload assets**.
3. Dê o nome **`galinhas`** ao projeto.
4. **Arraste a pasta `site-publicar` inteira** para a área indicada.
5. Clique em **Deploy site**.

Pronto. Em menos de um minuto você recebe um endereço parecido com
**`https://galinhas.pages.dev`**. Esse é o seu sistema.

---

## 2.3 Criar os acessos (vale para os dois caminhos)

1. Abra o endereço no computador.
2. **Toque três vezes no título "Controle de Galinhas"** para aparecer o link
   *Criar um acesso novo*. Ele fica escondido de propósito: as regras de
   segurança do banco liberam tudo para qualquer usuário autenticado, então um
   botão de cadastro à vista, num site público, seria um convite para estranhos.
3. Clique em **Criar um acesso novo**, informe seu e-mail e uma senha.
4. Confirme o e-mail se o Supabase pedir.
5. Repita para a segunda pessoa que vai usar (ela vê exatamente os mesmos dados).
6. **Depois que todos os acessos estiverem criados**, volte ao Supabase em
   **Authentication → Sign In / Providers** e **desligue** a opção
   *Allow new users to sign up*. Assim ninguém mais consegue se cadastrar.

---

## Parte 3 — Instalar no celular (2 min)

**Android (Chrome)**
Abra o endereço, toque nos três pontinhos do canto e escolha
**Instalar aplicativo** (ou *Adicionar à tela inicial*).

**iPhone (Safari)**
Abra o endereço, toque no ícone de **compartilhar** (quadrado com a seta) e
escolha **Adicionar à Tela de Início**.

O ícone fica na tela inicial e abre em tela cheia, igual a um aplicativo comum.

---

## Depois de publicar

**Trocar as credenciais** — edite `config.js` e reenvie a pasta no Cloudflare
(Workers & Pages → galinhas → Create deployment). Não precisa recompilar nada.
Se publicou pelo GitHub, mude as variáveis de ambiente no Cloudflare.

**Fazer backup** — na tela **Ajustes** há dois botões: *Baixar Excel* (para
você conferir e guardar) e *Baixar JSON* (para restaurar o banco se precisar).
Vale baixar uma vez por mês. O Supabase também faz backup automático diário.

**Se o projeto do Supabase for pausado** — o plano gratuito pausa projetos com
mais de 7 dias sem nenhum acesso. Basta entrar no painel e clicar em *Restore*;
nada é perdido. Usando o app pelo menos uma vez por semana, isso nunca acontece.

---

## Limpeza no computador

O programa antigo pode ser desinstalado. Antes de apagar, vale guardar uma cópia
de segurança do banco antigo:

`C:\Users\marciel\AppData\Local\SistemaGalinhas\galinhas.db`

Na pasta `Desktop\GALINHAS` estas podem ir para a lixeira — são **206 MB** de
sobras de compilação e não têm nada de dados:

- `dist\`
- `SistemaGalinhas\dist\`
- `SistemaGalinhas\build\`
- `SistemaGalinhas\__pycache__\` e `SistemaGalinhas\pages\__pycache__\`
- os arquivos soltos `10.0.0`, `3.1.0`, `3.7.0`, `5.2.2` e `6.0.0` (são registros
  de instalação do Python que vazaram por um erro de aspas nos `.bat`)

E cuidado com o `3_CORRIGIR_E_REIMPORTAR.bat`: ele **apaga o banco inteiro**. Não
serve mais para nada — pode apagar junto.
