# Documentação Técnica Completa - S-28 Digital

## 1. Visão Geral
O S-28 Digital é uma ferramenta para gestão de inventário de publicações, substituindo o formulário físico S-28-T por uma interface web responsiva (PWA), colaborativa e sincronizada em nuvem.

## 2. Funcionalidades de Inventário

### 2.1 Gestão de Dados Mensais
- **Colunas Oficiais**: Suporte total para "Estoque Anterior", "Recebido", "Estoque Atual" e a calculada "Saída".
- **Cálculo Automático de Saída**: A coluna "Saída" é processada em tempo real pela fórmula: `(Anterior + Recebido) - Estoque Atual`.
- **Independência Mensal**: Para garantir precisão, o estoque não é herdado automaticamente entre os meses. Cada mês deve ter seu "Anterior", "Recebido" e "Atual" preenchidos manualmente.
- **Navegação Temporal**: Seletor de mês/ano intuitivo, permitindo preparar meses futuros ou consultar o histórico.

### 2.2 Interface e Usabilidade
- **Identificação Visual**: Popover com a capa oficial ao clicar no nome de uma publicação.
- **Categorização Inteligente**: Títulos de categorias com informações técnicas (como medidas de maços) são formatados automaticamente para melhor leitura.
- **Busca Global**: Filtro por nome, código (N.º) ou sigla da publicação.
- **Convites de Ajudantes**: Links de convite gerados com token criptográfico de 32 caracteres URL-safe (`crypto.getRandomValues`), validade de 7 dias, uso único e possibilidade de revogação pelo proprietário.

### 2.3 Relatórios e Estatísticas
- **Relatório de Saldo Físico**: Página que oculta itens sem movimentação, focando no estoque real do balcão.
- **Dashboard de Estatísticas**: Análise dos últimos 6 meses (baseado em meses fechados), distribuição por categoria e Top 10 itens mais distribuídos.

## 3. Fluxo de Publicação (Vercel + Firebase Spark)

1. **Verificações locais**: `npm run lint`, `npm run build` e `npm run test:rules` (e `npm run test:rules:emulator` em máquina com Java).
2. **Regras de Segurança**: Quando houver alterações em `firestore.rules`, publique via Firebase CLI após auditar os documentos existentes em `invites`: `firebase deploy --only firestore:rules`.
3. **Preparar mudanças**: `git add .`
4. **Gravar alterações**: `git commit -m "Descreva suas melhorias aqui"`
5. **Enviar para a Vercel**: `git push origin main`

*Nota: Após o push na branch `main`, a Vercel executa `npm run build` (`vite build`) e publica a pasta `dist`.*

## 4. Tecnologias Utilizadas
- **Core**: Vite 6, React 19, TypeScript.
- **Hospedagem**: Vercel.
- **Backend**: Firebase Spark (Authentication e Cloud Firestore com `firestore.rules`).
- **Estilização**: Tailwind CSS + componentes Radix UI.

---
*Este sistema é uma ferramenta de apoio voluntário, focada em precisão, simplicidade e organização.*
