import { Firestore, Timestamp, doc, runTransaction } from 'firebase/firestore';
import {
  isInviteClaimedByOther,
  isInviteExpired,
  isStrongInviteToken,
} from '@/lib/invite-token';

export interface InviteClaimUser {
  uid: string;
  displayName?: string | null;
  email?: string | null;
}

export type InviteClaimResult =
  | { status: 'invalid_token' }
  | { status: 'not_found' }
  | { status: 'self_invite'; ownerId: string }
  | { status: 'claimed_by_other' }
  | { status: 'expired' }
  | { status: 'linked_to_other_owner'; currentOwnerName?: string }
  | { status: 'already_linked_same_owner'; ownerId: string; ownerName: string; ownerCongregation: string }
  | { status: 'claimed'; ownerId: string; ownerName: string; ownerCongregation: string; helperName: string };

/**
 * Reivindica um convite e grava o vínculo do ajudante de forma atômica (runTransaction),
 * garantindo uso único real em `invites/{token}` + `invites/{user.uid}`.
 */
export async function claimInviteWithTransaction(
  db: Firestore,
  token: string,
  user: InviteClaimUser
): Promise<InviteClaimResult> {
  if (!isStrongInviteToken(token)) {
    return { status: 'invalid_token' };
  }

  const inviteRef = doc(db, 'invites', token);
  const helperInviteRef = doc(db, 'invites', user.uid);

  return runTransaction(db, async (transaction) => {
    const [inviteSnap, helperSnap] = await Promise.all([
      transaction.get(inviteRef),
      transaction.get(helperInviteRef),
    ]);

    if (!inviteSnap.exists()) {
      return { status: 'not_found' };
    }

    const inviteData = inviteSnap.data();
    const ownerId = typeof inviteData.ownerId === 'string' ? inviteData.ownerId : '';
    const ownerName = (typeof inviteData.ownerName === 'string' && inviteData.ownerName) || 'Irmão Responsável';
    const ownerCongregation = typeof inviteData.ownerCongregation === 'string' ? inviteData.ownerCongregation : '';

    if (ownerId && user.uid === ownerId) {
      return { status: 'self_invite', ownerId };
    }

    if (isInviteClaimedByOther(inviteData, user.uid)) {
      return { status: 'claimed_by_other' };
    }

    if (isInviteExpired(inviteData)) {
      return { status: 'expired' };
    }

    const helperName = user.displayName || user.email?.split('@')[0] || 'Ajudante Conectado';
    const nowIso = new Date().toISOString();

    if (helperSnap.exists()) {
      const helperData = helperSnap.data();
      if (helperData.ownerId && helperData.ownerId !== ownerId) {
        return {
          status: 'linked_to_other_owner',
          currentOwnerName: typeof helperData.ownerName === 'string' ? helperData.ownerName : undefined,
        };
      }

      if (helperData.tokenUsed && helperData.tokenUsed !== token) {
        return {
          status: 'already_linked_same_owner',
          ownerId,
          ownerName,
          ownerCongregation,
        };
      }

      transaction.update(helperInviteRef, {
        id: user.uid,
        helperId: user.uid,
        ownerName,
        label: helperName,
        ...(helperData.tokenUsed ? {} : { tokenUsed: token }),
        updatedAt: nowIso,
      });
    } else {
      transaction.set(helperInviteRef, {
        id: user.uid,
        ownerId,
        ownerName,
        helperId: user.uid,
        label: helperName,
        tokenUsed: token,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    const needsTokenClaim =
      !inviteData.helperId ||
      !inviteData.usedAt ||
      inviteData.status !== 'accepted' ||
      inviteData.label === 'Aguardando cadastro...';

    if (needsTokenClaim) {
      transaction.update(inviteRef, {
        label: helperName,
        helperId: user.uid,
        status: 'accepted',
        usedAt: Timestamp.now(),
        updatedAt: nowIso,
      });
    }

    return {
      status: 'claimed',
      ownerId,
      ownerName,
      ownerCongregation,
      helperName,
    };
  });
}
