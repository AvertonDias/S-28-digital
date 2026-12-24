import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  sanitizeInternalRedirect,
  extractGuestTokenFromRedirect,
} from '../src/lib/safe-redirect.ts';
import {
  INVITE_TTL_DAYS,
  INVITE_TTL_MS,
  generateSecureInviteToken,
  isStrongInviteToken,
  isValidInviteIdFormat,
  createInviteExpiryTimestamp,
  isInviteExpired,
  isInviteClaimedByOther,
} from '../src/lib/invite-token.ts';

const root = process.cwd();
const rules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');

function extractBlock(source, marker) {
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `Bloco não encontrado: ${marker}`);
  const lineEnd = source.indexOf('\n', start);
  const openBrace = source.lastIndexOf('{', lineEnd === -1 ? source.length : lineEnd);
  assert.notEqual(openBrace, -1, `Abertura de bloco não encontrada: ${marker}`);
  let depth = 0;
  for (let i = openBrace; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') {
      depth--;
      if (depth === 0) {
        return source.slice(start, i + 1);
      }
    }
  }
  throw new Error(`Bloco não fechado: ${marker}`);
}

test('firestore.rules possui rede de segurança global deny-all e proíbe allow read/write: if true amplos', () => {
  assert.match(rules, /match \/{document=\*\*}\s*\{\s*allow read, write: if false;\s*\}/);
  assert.doesNotMatch(rules, /allow\s+(read|write)\s*:\s*if\s+true\s*;/);
});

test('invites bloqueia listagem ampla, exige token forte com expiração/uso único e trava campos imutáveis', () => {
  const invitesBlock = extractBlock(rules, 'match /invites/{tokenId}');
  assert.match(invitesBlock, /allow get: if isValidId\(tokenId\) && isSignedIn\(\)/);
  assert.match(invitesBlock, /allow list: if isSignedIn\(\) && resource\.data\.ownerId == request\.auth\.uid;/);
  assert.doesNotMatch(invitesBlock, /allow read\s*:\s*if\s+true/);

  // Token criptográfico forte >= 32 caracteres + expiração <= 7/8 dias + uso único
  assert.match(rules, /function isStrongInviteToken\(token\)[\s\S]*token\.size\(\) >= 32/);
  assert.match(
    rules,
    /function isValidPendingInviteCreate\(tokenId\)[\s\S]*isStrongInviteToken\(tokenId\)[\s\S]*tokenId != request\.auth\.uid[\s\S]*data\.expiresAt is timestamp[\s\S]*data\.expiresAt > request\.time[\s\S]*data\.expiresAt <= request\.time \+ duration\.value\(8, 'd'\)/
  );
  assert.match(rules, /function isValidConsumedHelperLink\(linkData, helperUid, expectedOwnerId\)[\s\S]*tokenUsed[\s\S]*helperId == helperUid/);
  assert.match(
    rules,
    /function isValidHelperLinkCreate\(docId\)[\s\S]*data\.ownerId != request\.auth\.uid[\s\S]*isStrongInviteToken\(data\.tokenUsed\)[\s\S]*exists\(\/databases\/\$\(database\)\/documents\/invites\/\$\(data\.tokenUsed\)\)[\s\S]*\.data\.ownerId == data\.ownerId[\s\S]*request\.time < get\([\s\S]*\)\.data\.expiresAt[\s\S]*\.data\.usedAt == null[\s\S]*getAfter\(\/databases\/\$\(database\)\/documents\/invites\/\$\(data\.tokenUsed\)\)\.data\.helperId == request\.auth\.uid/
  );
  assert.match(
    rules,
    /function isValidInviteClaimUpdate\(tokenId\)[\s\S]*isStrongInviteToken\(tokenId\)[\s\S]*request\.time < existing\.expiresAt[\s\S]*\(!\('helperId' in existing\) \|\| existing\.helperId == null\)[\s\S]*\(!\('usedAt' in existing\) \|\| existing\.usedAt == null\)[\s\S]*incoming\.ownerId == existing\.ownerId[\s\S]*incoming\.expiresAt == existing\.expiresAt[\s\S]*getAfter\(\/databases\/\$\(database\)\/documents\/invites\/\$\(request\.auth\.uid\)\)\.data\.tokenUsed == tokenId/
  );

  // Update trava ownerId, helperId (se existir), createdAt, expiresAt (se existir) e tokenUsed (imutável quando existir ou atômico se ausente)
  assert.match(
    rules,
    /function isValidHelperSelfUpdate\(docId\)[\s\S]*incoming\.ownerId == existing\.ownerId[\s\S]*incoming\.createdAt == existing\.createdAt[\s\S]*incoming\.expiresAt == existing\.expiresAt[\s\S]*incoming\.helperId == existing\.helperId[\s\S]*incoming\.tokenUsed == existing\.tokenUsed/
  );
  assert.match(
    rules,
    /function isValidOwnerInviteUpdate\(\)[\s\S]*incoming\.ownerId == existing\.ownerId[\s\S]*incoming\.expiresAt == existing\.expiresAt/
  );
  assert.match(rules, /function isAuthorizedHelper\(ownerId\)[\s\S]*ownerId != request\.auth\.uid[\s\S]*isValidConsumedHelperLink\(/);
});

test('users e subcoleções privadas fecham leitura pública ampla', () => {
  const usersBlock = extractBlock(rules, 'match /users/{userId}');
  assert.match(usersBlock, /allow list: if false;/);
  assert.match(usersBlock, /allow get: if isValidId\(userId\) && \(\s*isOwner\(userId\) \|\|\s*isAuthorizedHelper\(userId\) \|\|\s*isOwnerOfHelper\(userId\)/);

  for (const marker of [
    'match /inventory/{itemId}',
    'match /requests/{requestId}',
    'match /monthly_records/{monthKey}',
    'match /items/{itemId}',
    'match /special_orders/{orderId}',
    'match /order_form/{docId}',
  ]) {
    const block = extractBlock(rules, marker);
    assert.match(block, /allow read: if isValidId\(userId\) && isOwnerOrHelper\(userId\);/, `${marker} deve restringir read a dono/ajudante`);
    assert.doesNotMatch(block, /allow (read|get|list): if true;/, `${marker} não pode ter leitura pública`);
  }
});

test('posters, public_meta e public_posters expõem apenas o mínimo público e bloqueiam enumeração privada', () => {
  const publicPostersCol = extractBlock(rules, 'match /public_posters/{slug}');
  assert.match(publicPostersCol, /allow get: if isValidId\(slug\);/);
  assert.match(publicPostersCol, /allow list: if false;/);

  const metaBlock = extractBlock(rules, 'match /public_meta/posters');
  assert.match(metaBlock, /allow get: if isValidId\(userId\);/);
  assert.match(metaBlock, /allow list: if false;/);
  assert.match(metaBlock, /keys\(\)\.hasOnly\(\['congregation', 'updatedAt', 'slug'\]\)/);

  const postersBlock = extractBlock(rules, 'match /posters/{posterId}');
  assert.match(postersBlock, /allow get, list: if isValidId\(userId\);/);
  assert.match(postersBlock, /allow create: if .*isOwnerOrHelper\(userId\)/);
  assert.match(postersBlock, /allow update: if .*isOwnerOrHelper\(userId\)/);
  assert.match(postersBlock, /allow delete: if .*isOwnerOrHelper\(userId\)/);
});

test('código cliente filtra invites por ownerId, usa token forte e evita leituras públicas de users/invites', () => {
  const helpersSrc = fs.readFileSync(path.join(root, 'src/app/helpers/page.tsx'), 'utf8');
  assert.match(helpersSrc, /where\('ownerId',\s*'==',\s*currentUser\.uid\)/);
  assert.doesNotMatch(helpersSrc, /return collection\(db,\s*'invites'\);/);
  assert.match(helpersSrc, /generateSecureInviteToken/);
  assert.match(helpersSrc, /createInviteExpiryTimestamp/);

  const publicPostersSrc = fs.readFileSync(path.join(root, 'src/app/posters/public/[userId]/page.tsx'), 'utf8');
  assert.match(publicPostersSrc, /doc\(db,\s*'users',\s*userId,\s*'public_meta',\s*'posters'\)/);
  assert.doesNotMatch(publicPostersSrc, /doc\(db,\s*'users',\s*userId\)/);
  assert.match(publicPostersSrc, /isValidInviteIdFormat/);
  assert.match(publicPostersSrc, /canPrintList/);

  const registerSrc = fs.readFileSync(path.join(root, 'src/app/register/page.tsx'), 'utf8');
  assert.match(registerSrc, /if\s*\(\s*token\s*&&\s*isStrongInviteToken\(token\)\s*&&\s*db\s*&&\s*user\s*&&\s*!user\.isAnonymous\s*\)/);
  assert.match(registerSrc, /sanitizeInternalRedirect/);

  const loginSrc = fs.readFileSync(path.join(root, 'src/app/login/page.tsx'), 'utf8');
  assert.match(loginSrc, /sanitizeInternalRedirect/);
  assert.match(loginSrc, /extractGuestTokenFromRedirect/);

  const inviteClaimSrc = fs.readFileSync(path.join(root, 'src/lib/invite-claim.ts'), 'utf8');
  assert.match(inviteClaimSrc, /runTransaction/);

  const pendingSrc = fs.readFileSync(path.join(root, 'src/components/PendingInviteProcessor.tsx'), 'utf8');
  assert.match(pendingSrc, /claimInviteWithTransaction/);

  const guestSrc = fs.readFileSync(path.join(root, 'src/app/guest/[token]/page.tsx'), 'utf8');
  assert.match(guestSrc, /if\s*\(\s*!db\s*\|\|\s*!currentToken\s*\|\|\s*!isValidInviteIdFormat\(currentToken\)\s*\|\|\s*!guestUser\s*\|\|\s*guestUser\.isAnonymous\s*\)\s*return null;/);
  assert.match(guestSrc, /claimInviteWithTransaction/);
});

test('token criptográfico de convite: geração, expiração de 7 dias e rejeição de tokens antigos fracos', () => {
  assert.equal(INVITE_TTL_DAYS, 7);
  const tokens = new Set(Array.from({ length: 20 }, () => generateSecureInviteToken()));
  assert.equal(tokens.size, 20, 'Tokens gerados devem ser únicos');

  for (const tok of tokens) {
    assert.ok(tok.length >= 32, `Token deve ter >= 32 chars (atual: ${tok.length})`);
    assert.equal(isStrongInviteToken(tok), true);
    assert.equal(isValidInviteIdFormat(tok), true);
  }

  // Tokens antigos baseados em Math.random().toString(36) (~20-24 chars) devem ser rejeitados
  assert.equal(isStrongInviteToken('abc123def456ghi789jkl'), false);
  assert.equal(isStrongInviteToken('tok_owner1_valid'), false);
  assert.equal(isStrongInviteToken('../evil'), false);

  const now = Date.UTC(2026, 4, 1, 12, 0, 0);
  const expiresAt = createInviteExpiryTimestamp(now);
  assert.equal(expiresAt.toMillis(), now + INVITE_TTL_MS);
  assert.equal(isInviteExpired({ expiresAt }, now + INVITE_TTL_MS - 1000), false);
  assert.equal(isInviteExpired({ expiresAt }, now + INVITE_TTL_MS), true);
  assert.equal(isInviteExpired({}, now), true); // Convite legado sem expiresAt é tratado como expirado

  assert.equal(isInviteClaimedByOther({ helperId: 'otherUid' }, 'myUid'), true);
  assert.equal(isInviteClaimedByOther({ helperId: 'myUid', usedAt: '2026-01-01T00:00:00Z' }, 'myUid'), false);
  assert.equal(isInviteClaimedByOther({ usedAt: '2026-01-01T00:00:00Z' }, 'myUid'), true);
});

test('sanitizeInternalRedirect permite apenas rotas internas autorizadas e bloqueia open redirect', () => {
  assert.equal(sanitizeInternalRedirect('/'), '/');
  assert.equal(sanitizeInternalRedirect('/helpers'), '/helpers');
  assert.equal(sanitizeInternalRedirect('/guest/AbcDef_1234567890-xyz?print=1'), '/guest/AbcDef_1234567890-xyz?print=1');
  assert.equal(sanitizeInternalRedirect('/posters/public/uid_123'), '/posters/public/uid_123');
  assert.equal(extractGuestTokenFromRedirect('/guest/AbcDef_1234567890-xyz?tab=1'), 'AbcDef_1234567890-xyz');

  const maliciousInputs = [
    'https://evil.com',
    'http://evil.com/guest/abc',
    '//evil.com',
    '///evil.com',
    '/\\evil.com',
    '\\/evil.com',
    '%2f%2fevil.com',
    '/%2f/evil.com',
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    '/login?redirect=/',
    '/rota-inexistente',
    '/guest/../../admin',
    '/\n/evil.com',
  ];

  for (const input of maliciousInputs) {
    assert.equal(sanitizeInternalRedirect(input), null, `Deveria bloquear redirect: ${input}`);
  }
});

test('higiene do repositório: Vite/Vercel/Spark limpos, sem assets WhatsApp/Next/Genkit e TypeScript strict ativo', () => {
  assert.equal(fs.existsSync(path.join(root, 'firebase.json')), true);
  const firebaseJson = JSON.parse(fs.readFileSync(path.join(root, 'firebase.json'), 'utf8'));
  assert.equal(firebaseJson.firestore?.rules, 'firestore.rules');

  assert.equal(fs.existsSync(path.join(root, 'apphosting.yaml')), false);
  assert.equal(fs.existsSync(path.join(root, 'package-lock.json')), true);
  assert.equal(fs.existsSync(path.join(root, 'src/ai')), false);
  assert.equal(fs.existsSync(path.join(root, 'public/assets/aistudio')), false);

  const vercelJson = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  const globalHeaders = vercelJson.headers?.find((entry) => entry.source === '/(.*)')?.headers || [];
  const headerMap = Object.fromEntries(globalHeaders.map((h) => [h.key, h.value]));
  assert.equal(headerMap['X-Content-Type-Options'], 'nosniff');
  assert.equal(headerMap['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.equal(headerMap['X-Frame-Options'], 'SAMEORIGIN');
  assert.ok(headerMap['Permissions-Policy']);
  assert.match(headerMap['Content-Security-Policy'] || '', /frame-ancestors 'self'/);

  const firebaseIdxSrc = fs.readFileSync(path.join(root, 'src/firebase/index.ts'), 'utf8');
  assert.doesNotMatch(firebaseIdxSrc, /NEXT_PUBLIC_FIREBASE_CONFIG/);
  assert.match(firebaseIdxSrc, /VITE_FIREBASE_CONFIG/);

  const tsconfig = JSON.parse(fs.readFileSync(path.join(root, 'tsconfig.json'), 'utf8'));
  assert.equal(tsconfig.compilerOptions?.strict, true);
  assert.equal(tsconfig.compilerOptions?.noImplicitAny, true);
  assert.equal(tsconfig.compilerOptions?.strictNullChecks, true);

  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.ok(pkg.dependencies?.['qrcode.react'], 'qrcode.react deve permanecer nas dependências');
  assert.equal(pkg.dependencies?.vite, undefined, 'vite não deve ficar duplicado em dependencies');
  assert.equal(pkg.devDependencies?.autoprefixer, undefined, 'autoprefixer não utilizado deve permanecer removido');
  for (const deadDep of ['@google/genai', '@hookform/resolvers', 'dotenv', 'express', 'motion', 'zod']) {
    assert.equal(pkg.dependencies?.[deadDep], undefined, `${deadDep} deveria ter sido removido`);
  }
});
