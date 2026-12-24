/**
 * Suíte completa de testes de regras Firestore com Firebase Emulator + @firebase/rules-unit-testing.
 * Execução recomendada em ambiente com Java + Emulator instalado:
 *   npm install -D @firebase/rules-unit-testing
 *   npm run test:rules:emulator
 */
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

let rulesTesting;
try {
  rulesTesting = await import('@firebase/rules-unit-testing');
} catch {
  rulesTesting = null;
}

const hasEmulatorEnv = Boolean(process.env.FIRESTORE_EMULATOR_HOST && rulesTesting);

if (!hasEmulatorEnv) {
  test(
    'emulador Firestore / @firebase/rules-unit-testing ausente neste ambiente',
    { skip: 'Requer Java + FIRESTORE_EMULATOR_HOST + @firebase/rules-unit-testing (execute: npm run test:rules:emulator)' },
    () => {}
  );
} else {
  const { initializeTestEnvironment, assertFails, assertSucceeds } = rulesTesting;
  const { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, runTransaction, Timestamp } = await import('firebase/firestore');

  const rules = fs.readFileSync(path.join(process.cwd(), 'firestore.rules'), 'utf8');
  const STRONG_VALID_TOKEN = `test_strong_valid_${'a'.repeat(32)}`;
  const STRONG_LEGIT_TOKEN = `test_strong_legit_${'b'.repeat(32)}`;
  const STRONG_EXPIRED_TOKEN = `test_strong_expired_${'c'.repeat(32)}`;
  const STRONG_USED_TOKEN = `test_strong_used_${'d'.repeat(32)}`;
  const WEAK_LEGACY_TOKEN = 'tok_legacy_weak_20ch';
  const LEGACY_CONSUMED_TOKEN = 'tok_legacy_ok_20ch';

  let testEnv;

  test.before(async () => {
    const [host, portStr] = process.env.FIRESTORE_EMULATOR_HOST.split(':');
    testEnv = await initializeTestEnvironment({
      projectId: 's28-digital-rules-test',
      firestore: {
        rules,
        host,
        port: Number(portStr),
      },
    });
  });

  test.beforeEach(async () => {
    await testEnv.clearFirestore();
    const futureExpiry = Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const pastExpiry = Timestamp.fromMillis(Date.now() - 60 * 1000);

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const adminDb = ctx.firestore();
      await setDoc(doc(adminDb, 'users', 'owner1'), {
        id: 'owner1',
        name: 'Dono Teste',
        email: 'owner@example.com',
        congregation: 'Central',
      });
      await setDoc(doc(adminDb, 'users', 'owner1', 'public_meta', 'posters'), {
        congregation: 'Central',
        updatedAt: '2026-01-01T00:00:00.000Z',
      });
      await setDoc(doc(adminDb, 'users', 'owner1', 'posters', 'poster_1'), {
        id: 'poster_1',
        name: 'Cartaz 1',
        code: 'Mvpg19.3-T',
      });
      await setDoc(doc(adminDb, 'users', 'owner1', 'inventory', 'g26.1'), {
        id: 'g26.1',
        item: 'Despertai',
      });
      await setDoc(doc(adminDb, 'users', 'owner1', 'inventory', 'g26.1', 'requests', 'req_1'), {
        id: 'req_1',
        quantity: 5,
        status: 'pending',
      });
      await setDoc(doc(adminDb, 'users', 'owner1', 'monthly_records', '2026-04'), {
        monthKey: '2026-04',
        finalized: true,
      });
      await setDoc(doc(adminDb, 'users', 'owner1', 'monthly_records', '2026-04', 'items', 'g26.1'), {
        id: 'g26.1',
        current: 10,
      });

      // Convite pendente forte válido (7 dias)
      await setDoc(doc(adminDb, 'invites', STRONG_VALID_TOKEN), {
        id: STRONG_VALID_TOKEN,
        ownerId: 'owner1',
        ownerName: 'Dono Teste',
        label: 'Aguardando cadastro...',
        status: 'pending',
        createdAt: '2026-01-01T00:00:00.000Z',
        expiresAt: futureExpiry,
      });

      // Convite antigo fraco (deve falhar ao tentar aceitar novo ajudante)
      await setDoc(doc(adminDb, 'invites', WEAK_LEGACY_TOKEN), {
        id: WEAK_LEGACY_TOKEN,
        ownerId: 'owner1',
        ownerName: 'Dono Teste',
        label: 'Aguardando cadastro...',
        createdAt: '2025-01-01T00:00:00.000Z',
      });

      // Convite forte expirado
      await setDoc(doc(adminDb, 'invites', STRONG_EXPIRED_TOKEN), {
        id: STRONG_EXPIRED_TOKEN,
        ownerId: 'owner1',
        ownerName: 'Dono Teste',
        label: 'Aguardando cadastro...',
        status: 'pending',
        createdAt: '2026-01-01T00:00:00.000Z',
        expiresAt: pastExpiry,
      });

      // Convite forte já utilizado (uso único)
      await setDoc(doc(adminDb, 'invites', STRONG_USED_TOKEN), {
        id: STRONG_USED_TOKEN,
        ownerId: 'owner1',
        ownerName: 'Dono Teste',
        helperId: 'helper1',
        label: 'Ajudante Legítimo',
        status: 'accepted',
        usedAt: Timestamp.fromMillis(Date.now() - 10000),
        createdAt: '2026-01-01T00:00:00.000Z',
        expiresAt: futureExpiry,
      });

      // Vínculo legítimo já aceito anteriormente (deve continuar funcionando)
      await setDoc(doc(adminDb, 'invites', STRONG_LEGIT_TOKEN), {
        id: STRONG_LEGIT_TOKEN,
        ownerId: 'owner1',
        ownerName: 'Dono Teste',
        helperId: 'helper1',
        status: 'accepted',
        usedAt: Timestamp.fromMillis(Date.now() - 20000),
        label: 'Ajudante Legítimo',
        createdAt: '2026-01-01T00:00:00.000Z',
        expiresAt: futureExpiry,
      });
      await setDoc(doc(adminDb, 'invites', 'helper1'), {
        id: 'helper1',
        ownerId: 'owner1',
        ownerName: 'Dono Teste',
        helperId: 'helper1',
        label: 'Ajudante Legítimo',
        tokenUsed: STRONG_LEGIT_TOKEN,
        updatedAt: '2026-01-01T00:00:00.000Z',
      });

      // Vínculo legado antigo já consumido com token curto (preserva compatibilidade)
      await setDoc(doc(adminDb, 'invites', LEGACY_CONSUMED_TOKEN), {
        id: LEGACY_CONSUMED_TOKEN,
        ownerId: 'owner1',
        helperId: 'legacyHelper1',
        label: 'Ajudante Legado',
        createdAt: '2025-01-01T00:00:00.000Z',
      });
      await setDoc(doc(adminDb, 'invites', 'legacyHelper1'), {
        id: 'legacyHelper1',
        ownerId: 'owner1',
        helperId: 'legacyHelper1',
        label: 'Ajudante Legado',
        tokenUsed: LEGACY_CONSUMED_TOKEN,
      });

      // Vínculo legado incompleto sem tokenUsed não deve conceder acesso privado
      await setDoc(doc(adminDb, 'invites', 'legacyNoToken'), {
        id: 'legacyNoToken',
        ownerId: 'owner1',
        helperId: 'legacyNoToken',
        label: 'Legado Sem Token',
      });
    });
  });

  test.after(async () => {
    if (testEnv) await testEnv.cleanup();
  });

  test('1. Dono acessa seus próprios dados e lista apenas seus convites', async () => {
    const ownerDb = testEnv.authenticatedContext('owner1').firestore();
    await assertSucceeds(getDoc(doc(ownerDb, 'users', 'owner1')));
    await assertSucceeds(getDocs(query(collection(ownerDb, 'invites'), where('ownerId', '==', 'owner1'))));
    await assertSucceeds(getDoc(doc(ownerDb, 'users', 'owner1', 'inventory', 'g26.1')));
    await assertSucceeds(getDoc(doc(ownerDb, 'users', 'owner1', 'inventory', 'g26.1', 'requests', 'req_1')));
    await assertSucceeds(getDoc(doc(ownerDb, 'users', 'owner1', 'monthly_records', '2026-04')));
    await assertSucceeds(getDoc(doc(ownerDb, 'users', 'owner1', 'monthly_records', '2026-04', 'items', 'g26.1')));
  });

  test('2. Ajudante legítimo e legado consumido acessam; vínculo sem tokenUsed é bloqueado', async () => {
    const helperDb = testEnv.authenticatedContext('helper1').firestore();
    await assertSucceeds(getDoc(doc(helperDb, 'users', 'owner1')));
    await assertSucceeds(getDoc(doc(helperDb, 'users', 'owner1', 'inventory', 'g26.1')));
    await assertSucceeds(getDoc(doc(helperDb, 'users', 'owner1', 'inventory', 'g26.1', 'requests', 'req_1')));
    await assertSucceeds(getDoc(doc(helperDb, 'users', 'owner1', 'monthly_records', '2026-04')));
    await assertSucceeds(getDoc(doc(helperDb, 'users', 'owner1', 'monthly_records', '2026-04', 'items', 'g26.1')));

    const legacyOkDb = testEnv.authenticatedContext('legacyHelper1').firestore();
    await assertSucceeds(getDoc(doc(legacyOkDb, 'users', 'owner1', 'inventory', 'g26.1')));

    const legacyNoTokenDb = testEnv.authenticatedContext('legacyNoToken').firestore();
    await assertFails(getDoc(doc(legacyNoTokenDb, 'users', 'owner1', 'inventory', 'g26.1')));
  });

  test('3. Estranho não lê users, invites, inventory, requests, monthly_records nem items', async () => {
    const strangerDb = testEnv.authenticatedContext('stranger1').firestore();
    await assertFails(getDoc(doc(strangerDb, 'users', 'owner1')));
    await assertFails(getDocs(collection(strangerDb, 'users')));
    await assertFails(getDocs(collection(strangerDb, 'invites')));
    await assertFails(getDoc(doc(strangerDb, 'invites', 'helper1')));
    await assertFails(getDoc(doc(strangerDb, 'users', 'owner1', 'inventory', 'g26.1')));
    await assertFails(getDoc(doc(strangerDb, 'users', 'owner1', 'inventory', 'g26.1', 'requests', 'req_1')));
    await assertFails(getDoc(doc(strangerDb, 'users', 'owner1', 'monthly_records', '2026-04')));
    await assertFails(getDoc(doc(strangerDb, 'users', 'owner1', 'monthly_records', '2026-04', 'items', 'g26.1')));
  });

  test('4. Ajudante não consegue trocar ownerId ou tokenUsed', async () => {
    const helperDb = testEnv.authenticatedContext('helper1').firestore();
    await assertFails(updateDoc(doc(helperDb, 'invites', 'helper1'), { ownerId: 'owner2' }));
    await assertFails(updateDoc(doc(helperDb, 'invites', 'helper1'), { tokenUsed: 'tok_other' }));
  });

  test('5. Usuário não cria convite para si virando ajudante de outro nem cria token fraco', async () => {
    const attackerDb = testEnv.authenticatedContext('attacker1').firestore();
    await assertFails(setDoc(doc(attackerDb, 'invites', 'attacker1'), {
      id: 'attacker1',
      ownerId: 'attacker1',
      label: 'Aguardando cadastro...',
      createdAt: '2026-01-01T00:00:00.000Z',
    }));
    await assertFails(setDoc(doc(attackerDb, 'invites', 'attacker1'), {
      id: 'attacker1',
      ownerId: 'owner1',
      helperId: 'attacker1',
      tokenUsed: 'fake_token',
      label: 'Atacante',
    }));
    // Dono tentando criar convite com token curto (< 32 chars) falha
    const ownerDb = testEnv.authenticatedContext('owner1').firestore();
    await assertFails(setDoc(doc(ownerDb, 'invites', 'curto_demais_123'), {
      id: 'curto_demais_123',
      ownerId: 'owner1',
      label: 'Aguardando cadastro...',
      status: 'pending',
      createdAt: '2026-01-01T00:00:00.000Z',
      expiresAt: Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000),
    }));
  });

  test('6. Convite forte exige transação atômica (getAfter), uso único real e revogação encerra acesso', async () => {
    const newHelperDb = testEnv.authenticatedContext('helper2').firestore();

    // Token fraco, expirado e já usado falham
    await assertFails(updateDoc(doc(newHelperDb, 'invites', WEAK_LEGACY_TOKEN), {
      helperId: 'helper2',
      label: 'Novo Ajudante',
      status: 'accepted',
    }));
    await assertFails(updateDoc(doc(newHelperDb, 'invites', STRONG_EXPIRED_TOKEN), {
      helperId: 'helper2',
      label: 'Novo Ajudante',
      status: 'accepted',
    }));
    await assertFails(updateDoc(doc(newHelperDb, 'invites', STRONG_USED_TOKEN), {
      helperId: 'helper2',
      label: 'Novo Ajudante',
      status: 'accepted',
    }));

    // Escritas isoladas (não atômicas) devem falhar pelas regras getAfter
    await assertFails(updateDoc(doc(newHelperDb, 'invites', STRONG_VALID_TOKEN), {
      helperId: 'helper2',
      label: 'Novo Ajudante',
      status: 'accepted',
      usedAt: Timestamp.now(),
      updatedAt: new Date().toISOString(),
    }));
    await assertFails(setDoc(doc(newHelperDb, 'invites', 'helper2'), {
      id: 'helper2',
      ownerId: 'owner1',
      ownerName: 'Dono Teste',
      helperId: 'helper2',
      label: 'Novo Ajudante',
      tokenUsed: STRONG_VALID_TOKEN,
      updatedAt: new Date().toISOString(),
    }));

    // Transação atômica conjunta (claim do token + criação do vínculo) funciona uma única vez
    await assertSucceeds(runTransaction(newHelperDb, async (tx) => {
      const tokenRef = doc(newHelperDb, 'invites', STRONG_VALID_TOKEN);
      const linkRef = doc(newHelperDb, 'invites', 'helper2');
      await tx.get(tokenRef);
      tx.set(linkRef, {
        id: 'helper2',
        ownerId: 'owner1',
        ownerName: 'Dono Teste',
        helperId: 'helper2',
        label: 'Novo Ajudante',
        tokenUsed: STRONG_VALID_TOKEN,
        updatedAt: new Date().toISOString(),
      });
      tx.update(tokenRef, {
        helperId: 'helper2',
        label: 'Novo Ajudante',
        status: 'accepted',
        usedAt: Timestamp.now(),
        updatedAt: new Date().toISOString(),
      });
    }));

    await assertSucceeds(getDoc(doc(newHelperDb, 'users', 'owner1', 'inventory', 'g26.1')));

    // Segundo usuário não consegue reutilizar o mesmo token nem em transação atômica
    const anotherHelperDb = testEnv.authenticatedContext('helper3').firestore();
    await assertFails(runTransaction(anotherHelperDb, async (tx) => {
      const tokenRef = doc(anotherHelperDb, 'invites', STRONG_VALID_TOKEN);
      const linkRef = doc(anotherHelperDb, 'invites', 'helper3');
      tx.set(linkRef, {
        id: 'helper3',
        ownerId: 'owner1',
        helperId: 'helper3',
        label: 'Outro',
        tokenUsed: STRONG_VALID_TOKEN,
      });
      tx.update(tokenRef, {
        helperId: 'helper3',
        label: 'Outro',
        status: 'accepted',
        usedAt: Timestamp.now(),
      });
    }));

    // Dono revoga o vínculo do helper2 e helper2 perde acesso ao inventário
    const ownerDb = testEnv.authenticatedContext('owner1').firestore();
    await assertSucceeds(deleteDoc(doc(ownerDb, 'invites', 'helper2')));
    await assertFails(getDoc(doc(newHelperDb, 'users', 'owner1', 'inventory', 'g26.1')));
  });

  test('7. Público só acessa cartaz mínimo e não lista privados', async () => {
    const publicDb = testEnv.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(publicDb, 'users', 'owner1', 'public_meta', 'posters')));
    await assertSucceeds(getDocs(collection(publicDb, 'users', 'owner1', 'posters')));
    await assertFails(getDoc(doc(publicDb, 'users', 'owner1')));
    await assertFails(getDocs(collection(publicDb, 'users')));
    await assertFails(getDocs(collection(publicDb, 'invites')));
    await assertFails(getDocs(collection(publicDb, 'users', 'owner1', 'inventory')));
    await assertFails(getDocs(collection(publicDb, 'users', 'owner1', 'monthly_records')));
  });
}
