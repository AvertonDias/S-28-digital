# Movimento Mensal - S-28 Digital

Sistema inteligente para gestão de inventário de publicações (S-28-T), otimizado para preenchimento rápido, impressão e análise de dados.

## Funcionalidades Principais

- **Preenchimento Inteligente**: Coluna "Atual" inicia em 0 com auto-seleção de texto ao clicar.
- **Capas Oficiais**: Visualização instantânea da capa da publicação ao clicar no nome.
- **Relatórios de Conferência**: Visão limpa de saldo físico para conferência no balcão.
- **Estatísticas Avançadas**: Gráficos de tendência baseados nos últimos 6 meses fechados.
- **Gestão Colaborativa**: Sistema de ajudantes com convites criptográficos (expiração de 7 dias, uso único e revogação) e sincronização via Firestore.

## Stack

- **Frontend**: Vite + React 19 + TypeScript + Tailwind CSS
- **Hospedagem**: Vercel (`npm run build`, saída `dist/`)
- **Backend / Banco**: Firebase Spark (Authentication e Cloud Firestore com `firestore.rules`)

## Scripts de Desenvolvimento e Verificação

```bash
npm run dev
npm run lint
npm run build
npm run test:rules
```

Para rodar a suíte completa contra o emulador local do Firestore (requer Java instalado e `@firebase/rules-unit-testing`):

```bash
npm run test:rules:emulator
```

## Como Atualizar o Site (Vercel)

Sempre que finalizar e validar suas mudanças localmente, execute no terminal:

```bash
git add .
git commit -m "Minha atualização"
git push origin main
```

A Vercel publicará automaticamente a versão compilada (`npm run build`) após o push na branch `main`.