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

## 3. Fluxo de Publicação e Auditoria de Legados (Vercel + Firebase Spark)

### 3.1 Auditoria de Vínculos Legados (antes de publicar `firestore.rules`)
1. Na tela `/helpers` do app atualizado, vínculos legados sem `tokenUsed` já são destacados visualmente (sem apagar ajudantes legítimos).
2. No Console do Firebase (Firestore → coleção `invites`), revise manualmente documentos de vínculo onde `helperId` está preenchido (`id == uid` do ajudante) e verifique se `tokenUsed` existe e aponta para um convite cujo `helperId` corresponde ao mesmo `uid`.
3. Caso algum ajudante legítimo antigo não possua `tokenUsed`, gere um novo link de convite na tela `/helpers` e peça que ele acesse o link autenticado para gravar o vínculo atômico com token de uso único antes de publicar as novas regras.

### 3.2 Ordem Segura de Publicação
1. **Verificações locais**: `npm run lint`, `npm run build` e `npm run test:rules` (e `npm run test:rules:emulator` em máquina com Java).
2. **Publicar primeiro o app compatível (Git → Vercel)**:
   - `git add .`
   - `git commit -m "Descreva suas melhorias aqui"`
   - `git push origin main`
3. **Validar a produção** na Vercel (fluxos de convite atômico, login, cartazes públicos e avisos em `/helpers`).
4. **Concluir auditoria dos legados em `invites`** (garantindo que nenhum ajudante ativo dependa de vínculo sem `tokenUsed`).
5. **Publicar as regras no Firebase por último**:
   - `firebase deploy --only firestore:rules`

*Nota: Após o push na branch `main`, a Vercel executa `npm run build` (`vite build`) e publica a pasta `dist`.*

## 4. Tecnologias Utilizadas
- **Core**: Vite 6, React 19, TypeScript.
- **Hospedagem**: Vercel.
- **Backend**: Firebase Spark (Authentication e Cloud Firestore com `firestore.rules`).
- **Estilização**: Tailwind CSS + componentes Radix UI.

---
*Este sistema é uma ferramenta de apoio voluntário, focada em precisão, simplicidade e organização.*
